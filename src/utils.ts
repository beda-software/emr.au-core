import { Element, Identifier } from 'fhir/r4b';

const DATA_ABSENT_REASON_URL = 'http://hl7.org/fhir/StructureDefinition/data-absent-reason';

// valueCode is read directly: FHIRPath `.value` needs a model to resolve the choice type and returns nothing here
export function getDataAbsentReason(element: Element | undefined): string | undefined {
    return element?.extension?.find((e) => e.url === DATA_ABSENT_REASON_URL)?.valueCode;
}

export function renderIdentifier(identifier: Identifier | undefined) {
    const absent = getDataAbsentReason(identifier);
    if (absent) {
        return `Absent: ${absent}`;
    }
    const type =
        identifier?.type?.text ??
        identifier?.type?.coding?.[0]?.display ??
        identifier?.type?.coding?.[0]?.code ??
        identifier?.system;

    let result = '';
    if (type) {
        result = `${type}: `;
    }

    result += identifier?.value ?? '';
    return result;
}
