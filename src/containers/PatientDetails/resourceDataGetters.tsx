import { Tag } from 'antd';
import { ColumnType } from 'antd/lib/table';
import {
    AllergyIntolerance,
    Condition,
    Extension,
    Immunization,
    MedicationStatement,
    Observation,
    ObservationComponent,
    Procedure,
    RelatedPerson,
    MedicationRequest,
    MedicationDispense,
    Medication,
    DiagnosticReport,
    CodeableConcept,
    Resource,
    Bundle,
    Task
} from 'fhir/r4b';
import { extractCreatedAtFromMeta } from 'sdc-qrf';

import {
    formatHumanDate,
    formatHumanDateTime,
    formatPeriodDateTime,
    renderHumanName,
} from '@beda.software/emr/dist/utils/index';


type RecordType<R extends Resource> = { resource: R; bundle: Bundle };


// The bundle carries _include'd resources (e.g. Medication) that some renderers resolve references against
export function makeRenderer<T extends Resource, RCM extends 'uberList' | 'dashboard'>(
    fn: (r: T, bundle?: Bundle) => React.ReactNode,
    renderColumnMode: RCM,
): typeof renderColumnMode extends 'uberList' ? ColumnType<RecordType<T>>['render'] : (resource: T) => React.ReactNode {
    return (
        renderColumnMode === 'uberList'
            ? (_text: any, { resource, bundle }: RecordType<T>) => fn(resource, bundle)
            : (resource: T, bundle?: Bundle) => fn(resource, bundle)
    ) as any;
}

function getComponentValue(c: ObservationComponent) {
    if (c.dataAbsentReason) {
        return [c.dataAbsentReason.text];
    }
    return [`${c.valueQuantity?.value} ${c.valueQuantity?.unit}`];
}

function getAbsentReason(extension?: Array<Extension>) {
    return extension?.find((e) => e.url === 'http://hl7.org/fhir/StructureDefinition/data-absent-reason');
}

export const isUberList = (renderType: 'uberList' | 'dashboard') => renderType == 'uberList';
export const allergyName = (r: AllergyIntolerance): string => r.code?.text ?? r.code?.coding?.[0]?.display ?? 'Unknown';
export const allergyDate = (r: AllergyIntolerance): string => {
    const createdAt = extractCreatedAtFromMeta(r.meta);
    const date = r.recordedDate || createdAt || r.meta?.lastUpdated;

    return date ? formatHumanDate(date) : 'Unknown';
};
// Shows clinical and verification status together so entered-in-error / unconfirmed records stand out
export const clinicalStatusSummary = (r: AllergyIntolerance | Condition): string =>
    [r.clinicalStatus?.coding?.[0]?.code, r.verificationStatus?.coding?.[0]?.code].filter(Boolean).join(' / ') ||
    'Unknown';
export const conditionName = (r: Condition): string =>
    r.code?.text ?? r.code?.coding?.[0]?.display ?? r.code?.coding?.[0]?.code ?? 'unknown';
export const conditionDate = (r: Condition): string => {
    const date = r.recordedDate || r.onsetDateTime;
    return date ? formatHumanDate(date) : 'Unknown';
};
export const observationName = (r: Observation): string => r.code.text ?? r.code.coding?.[0]?.display ?? r.code.coding?.[0].code ?? 'Unknown';
export const observationDate = (r: Observation): string => {
    const createdAt = extractCreatedAtFromMeta(r.meta);
    const date = r.effectiveDateTime || r.issued || createdAt;
    if (date) {
        return formatHumanDate(date);
    }

    const masked = getAbsentReason(r._effectiveDateTime?.extension);
    return masked?.valueCode ?? 'Unknown';
};
export const observationValue = (r: Observation): string | React.ReactElement => {
    if (r.dataAbsentReason) {
        return r.dataAbsentReason.text ?? r.dataAbsentReason.coding?.[0]?.display ?? 'unknown';
    } else if (r.valueQuantity) {
        const masked = getAbsentReason(r.valueQuantity.extension);
        if (masked) {
            return masked.valueCode ?? 'Unknown';
        }
        return `${r.valueQuantity.value} ${r.valueQuantity.unit}`;
    } else if (r.valueCodeableConcept) {
        return r.valueCodeableConcept.text ?? r.valueCodeableConcept.coding?.[0]?.display ??
               r.valueCodeableConcept.coding?.[0]?.code ??
               'Unknown';
    } else if (r.component) {
        return (
            <>
                {r.component
                    .map((c) => [...[c.code.coding?.[0]?.display], ...getComponentValue(c)].join(': '))
                    .map((v) => (
                        <div key={v}>{v}</div>
                    ))}
            </>
        );
    }
    return 'Unknown';
};
export const immunizationVaccine = (r: Immunization) => r.vaccineCode.text ?? r.vaccineCode.coding?.[0].display ?? r.vaccineCode.coding?.[0].code ?? 'Unknown';
export const immunizationDate = (r: Immunization) =>
    r.occurrenceDateTime ? formatHumanDate(r.occurrenceDateTime) : 'Unknown';
type MedicationUsage = MedicationStatement | MedicationRequest | MedicationDispense;

// AU Core allows medication[x] as a code, a contained Medication, or a reference to a Medication (_include'd)
function resolveMedication(r: MedicationUsage, bundle?: Bundle): Medication | undefined {
    const reference = r.medicationReference?.reference;
    if (!reference) {
        return undefined;
    }
    if (reference.startsWith('#')) {
        return r.contained?.find(
            (c): c is Medication => c.resourceType === 'Medication' && c.id === reference.slice(1),
        );
    }
    const id = reference.split('/').pop();
    return bundle?.entry?.find(
        (e) =>
            e.resource?.resourceType === 'Medication' &&
            (e.resource.id === id || e.fullUrl === reference || e.fullUrl?.endsWith(`/${reference}`)),
    )?.resource as Medication | undefined;
}

function codeableConceptName(cc: CodeableConcept | undefined): string | undefined {
    return cc?.text ?? cc?.coding?.[0]?.display ?? cc?.coding?.[0]?.code;
}

export const medicationName = (r: MedicationUsage, bundle?: Bundle): string =>
    codeableConceptName(r.medicationCodeableConcept) ??
    codeableConceptName(resolveMedication(r, bundle)?.code) ??
    r.medicationReference?.display ??
    'Unknown';

export const msMedication = (r: MedicationStatement, bundle?: Bundle) => medicationName(r, bundle);
export const msDosage = (r: MedicationStatement) => {
    const dosageItem = r.dosage?.find((item) => item.text !== undefined);

    return dosageItem?.text ?? 'Unknown';
};
export const msDate = (r: MedicationStatement) => (r.dateAsserted ? formatHumanDate(r.dateAsserted) : 'Unknown');
export const procedureTitle = (r: Procedure) => r.code?.coding?.[0].display ?? r.code?.text ?? 'Unknown';
export const procedureDate = (r: Procedure) => {
    if (r.performedPeriod) {
        return formatPeriodDateTime(r.performedPeriod) ?? 'Unknown';
    } else if (r.performedDateTime) {
        return formatHumanDateTime(r.performedDateTime) ?? 'Unknown';
    } else {
        return 'Unknown';
    }
};
export const rpName = (r: RelatedPerson) => renderHumanName(r.name?.[0]);
export const rpRelationShip = (r: RelatedPerson) => r.relationship?.[0].coding?.[0].display ?? 'Unknown';
export const mrName = (r: MedicationRequest, bundle?: Bundle) => medicationName(r, bundle);
export const mrReason = (r: MedicationRequest) => r.reasonCode?.[0]?.coding?.[0]?.display ?? 'Unknown';
export const mrDosage = (r: MedicationRequest) =>
    r.dosageInstruction?.[0]?.text ? r.dosageInstruction?.[0]?.text : '';
export const mrStatus = (r: MedicationRequest) => r.status;
const taskQuestionnaireInput = (r: Task) =>
    r.input?.find((i) => i.type.coding?.some((c) => c.code === 'questionnaire'));
// canonical, e.g. https://.../fhir/Questionnaire/<id> or <url>|<version> — no library helper parses canonicals
export const taskQuestionnaireCanonical = (r: Task) => taskQuestionnaireInput(r)?.valueCanonical?.split('|')[0];
export const taskQuestionnaire = (r: Task) => {
    const input = taskQuestionnaireInput(r);
    return (
        taskQuestionnaireCanonical(r)?.split('/').pop() ??
        input?.valueReference?.display ??
        input?.valueReference?.reference ??
        ''
    );
};
const taskStatusColors: Partial<Record<Task['status'], string>> = {
    requested: 'processing',
    'in-progress': 'processing',
    completed: 'success',
    'on-hold': 'warning',
    cancelled: 'error',
    rejected: 'error',
    failed: 'error',
    'entered-in-error': 'error',
};
export const taskStatus = (r: Task) => <Tag color={taskStatusColors[r.status] ?? 'default'}>{r.status}</Tag>;
export const taskDate = (r: Task) => (r.authoredOn ? formatHumanDateTime(r.authoredOn) : 'Unknown');

export const drName = (r: DiagnosticReport) => codeableConceptName(r.code) ?? 'Unknown';
export const drCategory = (r: DiagnosticReport) =>
    r.category?.map((c) => codeableConceptName(c)).filter(Boolean).join(', ') || 'Unknown';
export const drDate = (r: DiagnosticReport) => {
    const date = r.effectiveDateTime ?? r.effectivePeriod?.start ?? r.issued;
    return date ? formatHumanDate(date) : 'Unknown';
};
export const drResults = (r: DiagnosticReport) =>
    r.result?.map((ref) => ref.display ?? ref.reference).join(', ') || r.conclusion || '';
export const drStatus = (r: DiagnosticReport) => r.status;

export const mdName = (r: MedicationDispense, bundle?: Bundle) => medicationName(r, bundle);
export const mdQuantity = (r: MedicationDispense) =>
    r.quantity ? `${r.quantity.value ?? ''} ${r.quantity.unit ?? r.quantity.code ?? ''}`.trim() : '';
export const mdDate = (r: MedicationDispense) => {
    const date = r.whenHandedOver ?? r.whenPrepared;
    return date ? formatHumanDate(date) : 'Unknown';
};
export const mdStatus = (r: MedicationDispense) => r.status;
