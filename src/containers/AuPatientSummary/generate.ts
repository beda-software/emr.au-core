import {
    Bundle,
    CodeableConcept,
    Composition,
    CompositionSection,
    Device,
    FhirResource,
    Patient,
    Reference,
} from 'fhir/r4b';
import moment from 'moment';

import { getFHIRResource, getFHIRResources } from '@beda.software/emr/services';
import {
    extractBundleResources,
    formatError,
    formatFHIRDateTime,
    parseFHIRReference,
    uuid4,
} from '@beda.software/fhir-react';
import { isSuccess, RemoteDataResult, success } from '@beda.software/remote-data';

import { prepareIPSBundle } from 'src/containers/PatientDetails/utils';

import { AU_PS_LOINC } from './metadata';

// AU PS scenario 2: the app (not the server) builds an AU Patient Summary document from the patient's data on
// whichever FHIR server it is signed in to. Each section is one or two searches. A section with nothing found gets
// emptyReason "unavailable", so the mandatory sections are always present; a search the server refuses is also
// reported in `problems`, because then an empty section does not mean "no known data".

const AU_PS_COMPOSITION = 'http://hl7.org.au/fhir/ps/StructureDefinition/au-ps-composition';
const XHTML = 'http://www.w3.org/1999/xhtml';
const EMPTY_REASON: CodeableConcept = {
    coding: [
        {
            system: 'http://terminology.hl7.org/CodeSystem/list-empty-reason',
            code: 'unavailable',
            display: 'Unavailable',
        },
    ],
};

interface SectionSpec {
    title: string;
    loinc: string;
    display: string;
    mandatory: boolean;
    queries: Array<{ resourceType: FhirResource['resourceType']; params: Record<string, string> }>;
}

const SECTIONS: SectionSpec[] = [
    {
        title: 'Problems',
        loinc: '11450-4',
        display: 'Problem list - Reported',
        mandatory: true,
        queries: [{ resourceType: 'Condition', params: {} }],
    },
    {
        title: 'Allergies and Intolerances',
        loinc: '48765-2',
        display: 'Allergies and adverse reactions Document',
        mandatory: true,
        queries: [{ resourceType: 'AllergyIntolerance', params: {} }],
    },
    {
        title: 'Medications',
        loinc: '10160-0',
        display: 'History of Medication use Narrative',
        mandatory: true,
        queries: [
            { resourceType: 'MedicationStatement', params: {} },
            { resourceType: 'MedicationRequest', params: {} },
        ],
    },
    {
        title: 'Immunizations',
        loinc: '11369-6',
        display: 'History of Immunization note',
        mandatory: false,
        queries: [{ resourceType: 'Immunization', params: {} }],
    },
    {
        title: 'Results',
        loinc: '30954-2',
        display: 'Relevant diagnostic tests/laboratory data note',
        mandatory: false,
        queries: [{ resourceType: 'Observation', params: { category: 'laboratory' } }],
    },
    {
        title: 'History of Procedures',
        loinc: '47519-4',
        display: 'History of Procedures Document',
        mandatory: false,
        queries: [{ resourceType: 'Procedure', params: {} }],
    },
    {
        title: 'Medical Devices',
        loinc: '46264-8',
        display: 'History of medical device use',
        mandatory: false,
        queries: [{ resourceType: 'DeviceUseStatement', params: {} }],
    },
];

export interface SummaryProblem {
    section: string;
    resourceType: string;
    mandatory: boolean;
    message: string;
}

export interface GeneratedSummary {
    bundle: Bundle;
    sections: Array<{ title: string; count: number; mandatory: boolean; refused: boolean }>;
    problems: SummaryProblem[];
}

type Res = FhirResource & Record<string, unknown>;

const DATE_FIELDS = [
    'onsetDateTime',
    'recordedDate',
    'effectiveDateTime',
    'occurrenceDateTime',
    'performedDateTime',
    'authoredOn',
    'recordedOn',
    'dateAsserted',
];

function isEnteredInError(r: Res) {
    const verification = r.verificationStatus as CodeableConcept | undefined;

    return r.status === 'entered-in-error' || verification?.coding?.some((c) => c.code === 'entered-in-error');
}

// AU PS requires MedicationStatement.effective[x]; when the source has no date, say it is unknown instead of
// dropping the statement
function withRequiredElements(r: Res): Res {
    if (r.resourceType === 'MedicationStatement' && !r.effectiveDateTime && !r.effectivePeriod) {
        return {
            ...r,
            _effectiveDateTime: {
                extension: [
                    { url: 'http://hl7.org/fhir/StructureDefinition/data-absent-reason', valueCode: 'unknown' },
                ],
            },
        };
    }

    return r;
}

function escapeHtml(text: string) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function conceptText(concept?: CodeableConcept) {
    return concept?.text ?? concept?.coding?.find((c) => c.display)?.display ?? concept?.coding?.[0]?.code;
}

function referenceKey(reference?: Reference) {
    if (!reference?.reference || reference.reference.startsWith('#')) {
        return undefined;
    }
    const { resourceType, id } = parseFHIRReference(reference);

    return resourceType && id ? `${resourceType}/${id}` : undefined;
}

// One narrative line per entry: what it is, its value for a result, and its date when there is one.
function describe(r: Res, byKey: Map<string, Res>): string {
    let what: string | undefined;
    const ref = (field: string) => {
        const reference = (r[field] as Reference | undefined)?.reference;
        if (reference?.startsWith('#')) {
            return (r.contained as Res[] | undefined)?.find((c) => `#${c.id}` === reference);
        }

        return byKey.get(referenceKey(r[field] as Reference | undefined) ?? '');
    };
    switch (r.resourceType) {
        case 'Immunization':
            what = conceptText(r.vaccineCode as CodeableConcept);
            break;
        case 'MedicationStatement':
        case 'MedicationRequest':
            what =
                conceptText(r.medicationCodeableConcept as CodeableConcept | undefined) ??
                conceptText(ref('medicationReference')?.code as CodeableConcept | undefined) ??
                (r.medicationReference as Reference | undefined)?.display;
            break;
        case 'DeviceUseStatement':
            what =
                (r.device as Reference | undefined)?.display ??
                conceptText(ref('device')?.type as CodeableConcept | undefined);
            break;
        default:
            what = conceptText(r.code as CodeableConcept | undefined);
    }
    let value: string | undefined;
    if (r.resourceType === 'Observation') {
        value = r.valueQuantity
            ? `${r.valueQuantity.value ?? ''} ${r.valueQuantity.unit ?? ''}`.trim()
            : (conceptText(r.valueCodeableConcept) ?? r.valueString);
    }
    const date = DATE_FIELDS.map((field) => r[field]).find((v): v is string => typeof v === 'string');

    return [what ?? r.resourceType, value, date ? `(${date.slice(0, 10)})` : undefined].filter(Boolean).join(' ');
}

async function search(resourceType: FhirResource['resourceType'], params: Record<string, string>, patientId: string) {
    const response = await getFHIRResources<FhirResource>(resourceType, { patient: patientId, ...params, _count: 100 });
    if (!isSuccess(response)) {
        return { error: formatError(response.error) };
    }
    const found =
        (extractBundleResources(response.data) as unknown as Record<string, Res[] | undefined>)[resourceType] ?? [];

    // some servers (Oracle HIE) ignore the category filter, so check it here too
    const category = params.category;
    const matching = category
        ? found.filter((r) =>
              (r.category as CodeableConcept[] | undefined)?.some((c) => c.coding?.some((cd) => cd.code === category)),
          )
        : found;

    return { resources: matching };
}

export async function generateAuPatientSummary(patient: Patient): Promise<RemoteDataResult<GeneratedSummary>> {
    const patientId = patient.id!;
    const problems: SummaryProblem[] = [];
    const author: Device = {
        resourceType: 'Device',
        id: 'beda-emr',
        deviceName: [{ name: 'Beda EMR', type: 'user-friendly-name' }],
        manufacturer: 'Beda Software',
    };

    const found: Res[][] = [];
    const refused: boolean[] = [];
    for (const spec of SECTIONS) {
        const resources: Res[] = [];
        let anyRefused = false;
        for (const query of spec.queries) {
            const result = await search(query.resourceType, query.params, patientId);
            if (result.resources === undefined) {
                console.error(`AU PS: ${query.resourceType} search failed`, result.error);
                anyRefused = true;
                problems.push({
                    section: spec.title,
                    resourceType: query.resourceType,
                    mandatory: spec.mandatory,
                    message: result.error,
                });
                continue;
            }
            resources.push(...result.resources.filter((r) => !isEnteredInError(r)).map(withRequiredElements));
        }
        found.push(resources);
        refused.push(anyRefused);
    }

    // Medications and Devices referenced by the entries travel in the document too
    const byKey = new Map<string, Res>(
        [patient as Res, author as Res, ...found.flat()].map((r) => [`${r.resourceType}/${r.id}`, r]),
    );
    const linked = found
        .flat()
        .map((r) =>
            referenceKey((r.resourceType === 'DeviceUseStatement' ? r.device : r.medicationReference) as Reference),
        )
        .filter((key): key is string => !!key && !byKey.has(key));
    for (const key of new Set(linked)) {
        const response = await getFHIRResource<FhirResource>({ reference: key });
        if (isSuccess(response)) {
            byKey.set(key, response.data as Res);
        } else {
            console.error(`AU PS: could not read ${key}`, response.error);
        }
    }

    const section: CompositionSection[] = SECTIONS.map((spec, index) => {
        const resources = found[index]!;
        const base = {
            title: spec.title,
            code: { coding: [{ system: 'http://loinc.org', code: spec.loinc, display: spec.display }] },
        };
        if (resources.length === 0) {
            const what = escapeHtml(spec.title.toLowerCase());

            return {
                ...base,
                text: {
                    status: 'generated',
                    div: `<div xmlns="${XHTML}">No information available about ${what}</div>`,
                },
                emptyReason: EMPTY_REASON,
            };
        }
        const items = resources.map((r) => `<li>${escapeHtml(describe(r, byKey))}</li>`).join('');

        return {
            ...base,
            text: { status: 'generated', div: `<div xmlns="${XHTML}"><ul>${items}</ul></div>` },
            entry: resources.map((r) => ({ reference: `${r.resourceType}/${r.id}` })),
        };
    });

    const name = patient.name?.[0];
    const patientName = [name?.given?.join(' '), name?.family].filter(Boolean).join(' ') || patientId;
    const composition: Composition = {
        resourceType: 'Composition',
        id: uuid4(),
        meta: { profile: [AU_PS_COMPOSITION] },
        text: {
            status: 'generated',
            div: `<div xmlns="${XHTML}">Patient summary for ${escapeHtml(patientName)}, generated by Beda EMR</div>`,
        },
        status: 'final',
        type: { coding: [{ system: 'http://loinc.org', code: AU_PS_LOINC, display: 'Patient summary Document' }] },
        subject: { reference: `Patient/${patientId}` },
        date: formatFHIRDateTime(moment()),
        author: [{ reference: 'Device/beda-emr', display: 'Beda EMR' }],
        title: 'Patient Summary',
        section,
    };

    const related: Bundle = {
        resourceType: 'Bundle',
        type: 'collection',
        entry: [...byKey.values()].map((resource) => ({ resource })),
    };

    return success({
        bundle: prepareIPSBundle(composition, related),
        sections: SECTIONS.map((spec, index) => ({
            title: spec.title,
            count: found[index]!.length,
            mandatory: spec.mandatory,
            refused: refused[index]!,
        })),
        problems,
    });
}
