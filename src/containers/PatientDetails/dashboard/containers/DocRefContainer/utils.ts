import { Bundle, CompositionSection, BundleEntry, CodeableConcept, Reference, FhirResource } from 'fhir/r4b';

import { formatHumanDate, formatHumanDateTime } from '@beda.software/emr/utils';
import { extractBundleResources } from '@beda.software/fhir-react';

function getResourceId(fhirReference: Reference) {
    const reference = fhirReference.reference;
    if (reference === undefined) {
        return undefined;
    }

    if (reference.startsWith('urn:uuid')) {
        return reference.split(':').pop();
    }

    return reference.split('/').pop();
}

export interface ResourcFetchInfo {
    resourceType: string;
    resourceId: string;
    main?: string;
    additional?: string;
}

// many servers send only coding.display (no text), so fall back to the first coding's display, then its code
function codeLabel(concept: CodeableConcept | undefined) {
    const coding = concept?.coding?.find((c) => c.display) ?? concept?.coding?.[0];
    return concept?.text ?? coding?.display ?? coding?.code ?? 'No info';
}

function getResourceMainInfo(resource: FhirResource): ResourcFetchInfo {
    if (resource.resourceType === 'Condition') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main: codeLabel(resource.code),
        };
    }
    if (resource.resourceType === 'AllergyIntolerance') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main: codeLabel(resource.code),
        };
    }

    if (resource.resourceType === 'Immunization') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main: codeLabel(resource.vaccineCode),
            additional: resource.occurrenceDateTime
                ? `Date: ${formatHumanDate(resource.occurrenceDateTime)}`
                : undefined,
        };
    }

    if (resource.resourceType === 'MedicationStatement') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main: codeLabel(resource.medicationCodeableConcept),
            additional: resource.dosage ? `Dosage: ${resource.dosage[0].text}` : undefined,
        };
    }

    if (resource.resourceType === 'MedicationRequest') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main: codeLabel(resource.medicationCodeableConcept),
            additional: resource.dosageInstruction ? `Dosage: ${resource.dosageInstruction[0].text}` : undefined,
        };
    }

    if (resource.resourceType === 'Observation') {
        return {
            resourceType: resource.resourceType,
            resourceId: resource.id!,
            main:
                `Observation: ${codeLabel(resource.code)}. ` +
                `Value: ${resource.valueQuantity ? `${resource.valueQuantity.value} ${resource.valueQuantity.unit ?? resource.valueQuantity.code ?? ''}`.trim() : ''}`,
            additional: resource.effectiveDateTime
                ? `Date: ${formatHumanDateTime(resource.effectiveDateTime)}`
                : undefined,
        };
    }

    return { resourceId: resource.id!, resourceType: resource.resourceType };
}

function getSectionRelatedResources(entries: BundleEntry[], sectionRelatedResourceRefs: Reference[]) {
    const relatedResources: ResourcFetchInfo[] = [];
    for (const relatedResourceRef of sectionRelatedResourceRefs) {
        const resourceId = getResourceId(relatedResourceRef);
        if (resourceId === undefined) {
            continue;
        }

        // match the entry's fullUrl first: a urn:uuid reference need not equal the resource's own id
        const relatedEntry =
            entries.find((entry) => entry.fullUrl === relatedResourceRef.reference) ??
            entries.find((entry) => entry.resource?.id === resourceId);
        if (relatedEntry === undefined) {
            continue;
        }
        relatedResources.push(getResourceMainInfo(relatedEntry.resource!));
    }

    return relatedResources;
}

export function parsePatientSummary(bundle: Bundle) {
    const resourcesMap = extractBundleResources(bundle);
    const composition = resourcesMap.Composition[0];
    const sections = composition.section ?? [];

    const resourceEntries = (bundle.entry ?? []).slice(1);

    return sections.map((section) => {
        return {
            title: section.title,
            text: parseSectionText(section),
            relatedResources: getSectionRelatedResources(resourceEntries, section.entry ?? []),
        };
    });
}

export function parseSectionText(section: CompositionSection) {
    return section?.text?.div ?? '';
}

const NARRATIVE_ALLOWED_TAGS = new Set([
    'div',
    'span',
    'p',
    'br',
    'b',
    'i',
    'strong',
    'em',
    'u',
    'small',
    'sub',
    'sup',
    'pre',
    'code',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'ul',
    'ol',
    'li',
    'dl',
    'dt',
    'dd',
    'table',
    'caption',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'th',
    'td',
    'colgroup',
    'col',
]);

// Narrative XHTML comes from other systems' servers: keep only formatting tags and drop every attribute,
// so nothing in it can run script, load a resource, or link out.
export function sanitizeNarrative(xhtml: string): string {
    const doc = new DOMParser().parseFromString(`<div>${xhtml}</div>`, 'text/html');
    const clean = (node: Node, target: Node) => {
        node.childNodes.forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
                target.appendChild(document.createTextNode(child.textContent ?? ''));
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                const tag = (child as Element).tagName.toLowerCase();
                if (NARRATIVE_ALLOWED_TAGS.has(tag)) {
                    const copy = document.createElement(tag);
                    target.appendChild(copy);
                    clean(child, copy);
                } else if (tag !== 'script' && tag !== 'style') {
                    clean(child, target);
                }
            }
        });
    };
    const container = document.createElement('div');
    clean(doc.body, container);

    return container.innerHTML;
}
