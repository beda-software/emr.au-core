import { Bundle, CodeableConcept, Composition, FhirResource, Identifier, Patient, Reference } from 'fhir/r4b';

import { formatHumanDate, formatHumanDateTime, renderHumanName } from '@beda.software/emr/utils';

export const AU_PS_LOINC = '60591-5';
export const AU_PS_TYPE = `http://loinc.org|${AU_PS_LOINC}`;

export function isPatientSummaryType(type: CodeableConcept | undefined) {
    return !!type?.coding?.some((c) => c.code === AU_PS_LOINC && (!c.system || c.system === 'http://loinc.org'));
}

export interface SummaryMetadata {
    title?: string;
    date?: string;
    authors: string[];
    patient?: Patient;
    patientLabel: string;
    custodian?: string;
    isPatientSummary: boolean;
}

// Find a referenced resource inside a document Bundle: by the entry's fullUrl first (urn:uuid references),
// then by Type/id at the end of the reference.
export function resolveInBundle<T extends FhirResource = FhirResource>(
    bundle: Bundle,
    reference: Reference | undefined,
): T | undefined {
    const ref = reference?.reference;
    if (!ref) {
        return undefined;
    }
    const entries = bundle.entry ?? [];
    const byFullUrl = entries.find((e) => e.fullUrl === ref);
    if (byFullUrl?.resource) {
        return byFullUrl.resource as T;
    }

    return entries.find(
        (e) => e.resource && e.resource.id && ref.endsWith(`${e.resource.resourceType}/${e.resource.id}`),
    )?.resource as T | undefined;
}

export function getDocumentComposition(bundle: Bundle): Composition | undefined {
    const first = bundle.entry?.[0]?.resource;
    if (first?.resourceType === 'Composition') {
        return first;
    }

    return bundle.entry?.find((e) => e.resource?.resourceType === 'Composition')?.resource as Composition | undefined;
}

function referenceLabel(bundle: Bundle, reference: Reference): string {
    const resource = resolveInBundle(bundle, reference);
    if (
        (resource?.resourceType === 'Practitioner' ||
            resource?.resourceType === 'Patient' ||
            resource?.resourceType === 'RelatedPerson') &&
        resource.name?.length
    ) {
        return renderHumanName(resource.name[0]);
    }
    if (resource?.resourceType === 'Organization' && resource.name) {
        return resource.name;
    }
    if (resource?.resourceType === 'PractitionerRole') {
        const practitioner = resolveInBundle(bundle, resource.practitioner);
        const organization = resolveInBundle(bundle, resource.organization);
        const parts = [
            practitioner?.resourceType === 'Practitioner' ? renderHumanName(practitioner.name?.[0]) : undefined,
            organization?.resourceType === 'Organization' ? organization.name : undefined,
        ].filter(Boolean);
        if (parts.length > 0) {
            return parts.join(', ');
        }
    }

    return reference.display ?? reference.reference ?? resource?.resourceType ?? '';
}

export function patientLabel(patient: Patient | undefined, fallback?: Reference) {
    if (!patient) {
        return fallback?.display ?? fallback?.reference ?? '';
    }
    const name = renderHumanName(patient.name?.[0]);
    const born = patient.birthDate ? ` (born ${formatHumanDate(patient.birthDate)})` : '';

    return `${name}${born}`;
}

export function summaryMetadata(bundle: Bundle): SummaryMetadata {
    const composition = getDocumentComposition(bundle);
    const patient = resolveInBundle<Patient>(bundle, composition?.subject);

    return {
        title: composition?.title,
        date: composition?.date ?? bundle.timestamp,
        authors: (composition?.author ?? []).map((a) => referenceLabel(bundle, a)).filter(Boolean),
        patient: patient?.resourceType === 'Patient' ? patient : undefined,
        patientLabel: patientLabel(patient?.resourceType === 'Patient' ? patient : undefined, composition?.subject),
        custodian: composition?.custodian ? referenceLabel(bundle, composition.custodian) : undefined,
        isPatientSummary: isPatientSummaryType(composition?.type),
    };
}

export function formatSummaryDate(date?: string) {
    if (!date) {
        return '';
    }

    return date.length <= 10 ? formatHumanDate(date) : formatHumanDateTime(date);
}

function sameIdentifier(a: Identifier, b: Identifier) {
    return !!a.value && a.value === b.value && (!a.system || !b.system || a.system === b.system);
}

// Document Bundles usually carry their own copy of the Patient (often under a urn:uuid), so a stored
// document is matched to the current patient by id, then by any shared identifier, then by name and birth date.
export function isSamePatient(current: Patient, inDocument: Patient | undefined) {
    if (!inDocument) {
        return false;
    }
    if (current.id && inDocument.id && current.id === inDocument.id) {
        return true;
    }
    const currentIds = current.identifier ?? [];
    if ((inDocument.identifier ?? []).some((i) => currentIds.some((c) => sameIdentifier(c, i)))) {
        return true;
    }
    const family = (p: Patient) => p.name?.[0]?.family?.toLowerCase();
    const given = (p: Patient) => p.name?.[0]?.given?.[0]?.toLowerCase();

    return (
        !!current.birthDate &&
        current.birthDate === inDocument.birthDate &&
        !!family(current) &&
        family(current) === family(inDocument) &&
        given(current) === given(inDocument)
    );
}
