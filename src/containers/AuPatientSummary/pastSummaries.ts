import { Bundle, Composition, DocumentReference, Patient } from 'fhir/r4b';

import { getFHIRResources } from '@beda.software/emr/services';
import config from '@beda.software/emr-config';
import { extractBundleResources, formatError } from '@beda.software/fhir-react';
import { isFailure, isSuccess, RemoteDataResult, success } from '@beda.software/remote-data';

import { LoadedSummary, pickSummaryAttachment, resolveLoadedResource } from './loader';
import { AU_PS_TYPE, isPatientSummaryType, isSamePatient, patientLabel, summaryMetadata } from './metadata';

export type SummarySourceKind = 'DocumentReference' | 'Composition' | 'Bundle';

export interface PastSummaryRow {
    key: string;
    kind: SummarySourceKind;
    id: string;
    title: string;
    date?: string;
    authors: string[];
    patientLabel: string;
    status?: string;
    format?: string;
    open: () => Promise<RemoteDataResult<LoadedSummary, string>>;
}

export interface PastSummaries {
    rows: PastSummaryRow[];
    // a server may not support one of the three lookups; the others still list what they found
    problems: Array<{ kind: SummarySourceKind; message: string }>;
}

function serverUrl(path: string) {
    return `${config.baseURL.replace(/\/+$/, '')}/${path}`;
}

function docRefRow(docRef: DocumentReference, patient: Patient): PastSummaryRow {
    const attachment = pickSummaryAttachment(docRef);

    return {
        key: `DocumentReference/${docRef.id}`,
        kind: 'DocumentReference',
        id: docRef.id!,
        title:
            docRef.description ??
            attachment?.title ??
            docRef.type?.text ??
            docRef.type?.coding?.find((c) => c.display)?.display ??
            'Patient Summary',
        date: docRef.date ?? docRef.content?.[0]?.attachment.creation,
        authors: (docRef.author ?? []).map((a) => a.display ?? a.reference ?? '').filter(Boolean),
        patientLabel: docRef.subject?.display ?? patientLabel(patient),
        status: docRef.docStatus ? `${docRef.status} / ${docRef.docStatus}` : docRef.status,
        format: attachment ? `${attachment.contentType ?? '?'} ${attachment.data ? '(inline)' : '(link)'}` : undefined,
        open: () => resolveLoadedResource(docRef, serverUrl(`DocumentReference/${docRef.id}`)),
    };
}

function compositionRow(composition: Composition, patient: Patient): PastSummaryRow {
    return {
        key: `Composition/${composition.id}`,
        kind: 'Composition',
        id: composition.id!,
        title: composition.title ?? 'Patient Summary',
        date: composition.date,
        authors: (composition.author ?? []).map((a) => a.display ?? a.reference ?? '').filter(Boolean),
        patientLabel: composition.subject?.display ?? patientLabel(patient),
        status: composition.status,
        format: '$document',
        open: () => resolveLoadedResource(composition, serverUrl(`Composition/${composition.id}`)),
    };
}

function bundleRow(bundle: Bundle): PastSummaryRow {
    const meta = summaryMetadata(bundle);

    return {
        key: `Bundle/${bundle.id}`,
        kind: 'Bundle',
        id: bundle.id!,
        title: meta.title ?? 'Patient Summary',
        date: meta.date,
        authors: meta.authors,
        patientLabel: meta.patientLabel,
        format: 'document Bundle',
        open: () => resolveLoadedResource(bundle, serverUrl(`Bundle/${bundle.id}`)),
    };
}

// Scenario 3.2: locate previously generated AU PS documents for a patient. Servers expose them in different
// ways, so ask for all three: DocumentReference by patient and type, Composition by patient and type, and
// stored document Bundles (which can't be searched by patient, so they are matched here).
export async function loadPastSummaries(patient: Patient): Promise<RemoteDataResult<PastSummaries>> {
    const docRefsRequest = getFHIRResources<DocumentReference>('DocumentReference', {
        patient: patient.id,
        type: AU_PS_TYPE,
        _count: 100,
    });
    const compositionsRequest = getFHIRResources<Composition>('Composition', {
        patient: patient.id,
        type: AU_PS_TYPE,
        _count: 100,
    });
    const bundlesRequest = getFHIRResources<Bundle>('Bundle', { type: 'document', _count: 100 });

    const docRefs = await docRefsRequest;
    const compositions = await compositionsRequest;
    const bundles = await bundlesRequest;

    const rows: PastSummaryRow[] = [];
    const problems: PastSummaries['problems'] = [];
    const linkedBundleIds = new Set<string>();

    if (isSuccess(docRefs)) {
        // some servers ignore the type parameter (Bp returns every letter and image), so check the type here too
        for (const docRef of extractBundleResources(docRefs.data).DocumentReference ?? []) {
            if (!isPatientSummaryType(docRef.type)) {
                continue;
            }
            rows.push(docRefRow(docRef, patient));
            const url = pickSummaryAttachment(docRef)?.url;
            const bundleId = url ? /Bundle\/([^/?#]+)$/.exec(url)?.[1] : undefined;
            if (bundleId) {
                linkedBundleIds.add(bundleId);
            }
        }
    } else {
        console.error('Could not search DocumentReference', docRefs.error);
        problems.push({ kind: 'DocumentReference', message: formatError(docRefs.error) });
    }

    if (isSuccess(compositions)) {
        for (const composition of extractBundleResources(compositions.data).Composition ?? []) {
            if (!isPatientSummaryType(composition.type)) {
                continue;
            }
            rows.push(compositionRow(composition, patient));
        }
    } else {
        console.error('Could not search Composition', compositions.error);
        problems.push({ kind: 'Composition', message: formatError(compositions.error) });
    }

    if (isSuccess(bundles)) {
        for (const bundle of extractBundleResources(bundles.data).Bundle ?? []) {
            if (bundle.type !== 'document' || (bundle.id && linkedBundleIds.has(bundle.id))) {
                continue;
            }
            const meta = summaryMetadata(bundle);
            if (meta.isPatientSummary && isSamePatient(patient, meta.patient)) {
                rows.push(bundleRow(bundle));
            }
        }
    } else if (isFailure(bundles)) {
        console.error('Could not search document Bundles', bundles.error);
        problems.push({ kind: 'Bundle', message: formatError(bundles.error) });
    }

    const time = (date?: string) => (date ? Date.parse(date) || 0 : 0);
    rows.sort((a, b) => time(b.date) - time(a.date));

    return success({ rows, problems });
}
