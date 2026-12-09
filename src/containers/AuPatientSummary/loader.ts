import { Attachment, Bundle, Composition, DocumentReference, FhirResource } from 'fhir/r4b';

import { service } from '@beda.software/emr/services';
import config from '@beda.software/emr-config';
import { failure, isFailure, RemoteDataResult, success } from '@beda.software/remote-data';

// A resolved AU PS: the document Bundle plus where it came from, so the viewer can show the provenance.
export interface LoadedSummary {
    bundle: Bundle;
    source: string[];
}

type Result<T> = Promise<RemoteDataResult<T, string>>;
type FhirConverter = new () => { xmlToObj(xml: string): unknown };

const MAX_HOPS = 4;

function normalizedBase() {
    return config.baseURL.replace(/\/+$/, '');
}

// A URL on the signed-in server goes through the app's service (with its auth); anything else is fetched
// without credentials, so the current server's token never leaks to another origin.
function toServerRelative(url: string): string | undefined {
    if (!/^https?:\/\//i.test(url)) {
        return url.replace(/^\/+/, '');
    }
    const base = normalizedBase();
    if (url === base || url.startsWith(`${base}/`)) {
        return url.slice(base.length + 1);
    }

    return undefined;
}

async function parseFhirText(text: string, contentType: string | undefined): Result<FhirResource> {
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<') || contentType?.includes('xml')) {
        // FHIR XML needs the FHIR type model to become JSON (arrays vs single values); load it only when needed
        try {
            const mod = (await import('fhir')) as unknown as { Fhir?: FhirConverter; default?: { Fhir?: FhirConverter } };
            const Converter = mod.Fhir ?? mod.default?.Fhir;
            if (!Converter) {
                return failure('The FHIR XML converter could not be loaded');
            }

            return success(new Converter().xmlToObj(trimmed) as FhirResource);
        } catch (err) {
            console.error('Could not parse FHIR XML', err);
            return failure(`Could not parse FHIR XML: ${(err as Error).message}`);
        }
    }
    try {
        return success(JSON.parse(trimmed) as FhirResource);
    } catch (err) {
        console.error('Could not parse FHIR JSON', err);
        return failure(`The content is not FHIR JSON or XML (${contentType ?? 'unknown content type'})`);
    }
}

async function fetchResource(url: string): Result<FhirResource> {
    const relative = toServerRelative(url);
    if (relative !== undefined) {
        const response = await service<FhirResource | string>({
            url: relative,
            headers: { Accept: 'application/fhir+json, application/json;q=0.9, application/fhir+xml;q=0.8' },
        });
        if (isFailure(response)) {
            console.error(`Could not load ${url}`, response.error);
            const outcome = response.error as { issue?: Array<{ diagnostics?: string; details?: { text?: string } }> };
            const issue = outcome?.issue?.[0];
            return failure(
                `Could not load ${url}: ${issue?.diagnostics ?? issue?.details?.text ?? JSON.stringify(response.error)}`,
            );
        }
        if (typeof response.data === 'string') {
            return parseFhirText(response.data, undefined);
        }

        return success(response.data);
    }

    let response: Response;
    try {
        response = await fetch(url, { headers: { Accept: 'application/fhir+json, application/fhir+xml;q=0.8' } });
    } catch (err) {
        console.error(`Could not reach ${url}`, err);
        return failure(`Could not reach ${url}. The server may be down or may not allow browser (CORS) requests.`);
    }
    const text = await response.text();
    if (!response.ok) {
        console.error(`Could not load ${url}`, response.status, text);
        return failure(`Could not load ${url}: HTTP ${response.status}`);
    }

    return parseFhirText(text, response.headers.get('Content-Type') ?? undefined);
}

function decodeBase64Utf8(data: string): RemoteDataResult<string, string> {
    try {
        const bytes = Uint8Array.from(atob(data.replace(/\s+/g, '')), (c) => c.charCodeAt(0));

        return success(new TextDecoder().decode(bytes));
    } catch (err) {
        console.error('Could not decode base64 attachment data', err);
        return failure('The attachment data is not valid base64');
    }
}

// Resolve a relative attachment URL against the server the referencing resource came from.
function resolveAgainst(url: string, baseOf: string) {
    if (/^https?:\/\//i.test(url)) {
        return url;
    }
    const match = /^(https?:\/\/.+?)\/(?:[A-Z][A-Za-z]+)\/[^/]+(?:\/.*)?$/.exec(baseOf);

    return match ? `${match[1]}/${url.replace(/^\/+/, '')}` : url;
}

export function pickSummaryAttachment(docRef: DocumentReference): Attachment | undefined {
    const attachments = (docRef.content ?? []).map((c) => c.attachment);
    const isFhir = (a: Attachment) => !a.contentType || a.contentType.includes('fhir') || a.contentType.includes('json');

    return attachments.find((a) => isFhir(a) && a.contentType?.includes('json')) ?? attachments.find(isFhir);
}

async function resolveAttachment(attachment: Attachment, from: string, hops: number, source: string[]) {
    if (attachment.data) {
        source.push(`inline ${attachment.contentType ?? ''} attachment`.replace('  ', ' '));
        const decoded = decodeBase64Utf8(attachment.data);
        if (isFailure(decoded)) {
            return decoded;
        }
        const parsed = await parseFhirText(decoded.data, attachment.contentType);
        if (isFailure(parsed)) {
            return parsed;
        }

        return resolveResource(parsed.data, from, hops + 1, source);
    }
    if (attachment.url) {
        return resolveUrl(resolveAgainst(attachment.url, from), hops + 1, source);
    }

    return failure('The DocumentReference attachment has neither data nor url');
}

async function resolveResource(resource: FhirResource, from: string, hops: number, source: string[]): Result<LoadedSummary> {
    if (hops > MAX_HOPS) {
        return failure('Too many references to follow');
    }
    if (resource.resourceType === 'Bundle') {
        if (resource.type === 'document') {
            return success({ bundle: resource, source });
        }
        // a search result or a collection: take the first document in it
        const inner = (resource.entry ?? [])
            .map((e) => e.resource)
            .find((r) => r?.resourceType === 'Bundle' || r?.resourceType === 'DocumentReference');
        if (inner) {
            return resolveResource(inner, from, hops + 1, source);
        }

        return failure(`The Bundle is of type "${resource.type}" and holds no AU PS document`);
    }
    if (resource.resourceType === 'DocumentReference') {
        const attachment = pickSummaryAttachment(resource);
        if (!attachment) {
            return failure('The DocumentReference has no FHIR attachment');
        }

        return resolveAttachment(attachment, from, hops, source);
    }
    if (resource.resourceType === 'Composition') {
        return resolveComposition(resource, from, hops, source);
    }
    if (resource.resourceType === 'Binary') {
        if (!resource.data) {
            return failure('The Binary has no data');
        }
        const decoded = decodeBase64Utf8(resource.data);
        if (isFailure(decoded)) {
            return decoded;
        }
        const parsed = await parseFhirText(decoded.data, resource.contentType);
        if (isFailure(parsed)) {
            return parsed;
        }

        return resolveResource(parsed.data, from, hops + 1, source);
    }
    if (resource.resourceType === 'OperationOutcome') {
        const issue = resource.issue?.[0];

        return failure(issue?.diagnostics ?? issue?.details?.text ?? 'The server returned an OperationOutcome');
    }

    return failure(`A ${resource.resourceType} is not an AU Patient Summary`);
}

// A stored Composition becomes a document through the standard $document operation on its own server.
// Where $document is refused (Sparked denies it to anonymous clients), assemble the document Bundle here
// from the Composition and everything it references (_include=*), Composition first as a document requires.
async function resolveComposition(composition: Composition, from: string, hops: number, source: string[]) {
    const own = /^(https?:\/\/.+?)\/Composition\/[^/]+/.exec(from);
    const documentUrl = own
        ? `${own[1]}/Composition/${composition.id}/$document`
        : `Composition/${composition.id}/$document`;
    const viaOperation = await resolveUrl(documentUrl, hops + 1, [...source]);
    if (!isFailure(viaOperation) || toServerRelative(documentUrl) === undefined) {
        return viaOperation;
    }
    console.error(`$document failed for Composition/${composition.id}, assembling the document`, viaOperation.error);
    const searchUrl = `Composition?_id=${composition.id}&_include=*`;
    const searchset = await fetchResource(searchUrl);
    if (isFailure(searchset)) {
        return failure(`${viaOperation.error}; assembling it from ${searchUrl} also failed: ${searchset.error}`);
    }
    if (searchset.data.resourceType !== 'Bundle') {
        return failure(viaOperation.error);
    }
    const resources = (searchset.data.entry ?? []).map((e) => e.resource).filter((r): r is FhirResource => !!r);
    const main = resources.find((r) => r.resourceType === 'Composition' && r.id === composition.id) ?? composition;
    const others = resources.filter((r) => r !== main);
    const base = normalizedBase();
    const bundle: Bundle = {
        resourceType: 'Bundle',
        type: 'document',
        timestamp: (main as Composition).date,
        entry: [main, ...others].map((resource) => ({
            fullUrl: `${base}/${resource.resourceType}/${resource.id}`,
            resource,
        })),
    };
    source.push(`${documentUrl} refused (${viaOperation.error.replace(/^Could not load \S+: /, '')})`);
    source.push(`assembled by the app from ${searchUrl}`);

    return success({ bundle, source });
}

export async function resolveUrl(url: string, hops = 0, source: string[] = []): Result<LoadedSummary> {
    const trimmed = url.trim();
    source.push(trimmed);
    const resource = await fetchResource(trimmed);
    if (isFailure(resource)) {
        return resource;
    }
    const absolute = toServerRelative(trimmed) !== undefined && !/^https?:/i.test(trimmed)
        ? `${normalizedBase()}/${trimmed.replace(/^\/+/, '')}`
        : trimmed;

    return resolveResource(resource.data, absolute, hops, source);
}

export function resolveLoadedResource(resource: FhirResource, from: string): Result<LoadedSummary> {
    return resolveResource(resource, from, 0, [from]);
}
