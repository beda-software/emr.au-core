import { SearchBarColumn, SearchBarColumnType } from '@beda.software/emr/dist/components/SearchBar/types';

import { AvailableResourceTypesStr } from '../types';

// Filters for the AU Core 3.0.0-preview1 requester search combinations; each is sent together with patient=<id>

function choice(id: string, searchParam: string, placeholder: string, codes: string[]): SearchBarColumn {
    return {
        id,
        searchParam,
        type: SearchBarColumnType.CHOICE,
        placeholder,
        options: codes.map((code) => ({ value: { Coding: { code, display: code } } })),
        placement: ['search-bar'],
    };
}

function token(id: string, searchParam: string, placeholder: string): SearchBarColumn {
    return { id, searchParam, type: SearchBarColumnType.STRING, placeholder, placement: ['search-bar'] };
}

function dateRange(id: string, searchParam: string): SearchBarColumn {
    return {
        id,
        searchParam,
        type: SearchBarColumnType.DATE,
        placeholder: ['Start date', 'End date'],
        placement: ['search-bar'],
    };
}

const conditionClinicalStatus = ['active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved'];
const medicationRequestStatus = [
    'active',
    'on-hold',
    'cancelled',
    'completed',
    'entered-in-error',
    'stopped',
    'draft',
    'unknown',
];
const eventStatus = [
    'preparation',
    'in-progress',
    'not-done',
    'on-hold',
    'stopped',
    'completed',
    'entered-in-error',
    'unknown',
];

export const resourceFilters: Partial<Record<AvailableResourceTypesStr, SearchBarColumn[]>> = {
    AllergyIntolerance: [choice('clinical-status', 'clinical-status', 'Clinical status', ['active', 'inactive', 'resolved'])],
    Condition: [
        choice('category', 'category', 'Category', ['problem-list-item', 'encounter-diagnosis']),
        choice('clinical-status', 'clinical-status', 'Clinical status', conditionClinicalStatus),
        token('code', 'code', 'Code (system|code)'),
        dateRange('onset-date', 'onset-date'),
    ],
    Observation: [
        choice('category', 'category', 'Category', [
            'vital-signs',
            'laboratory',
            'social-history',
            'survey',
            'imaging',
            'exam',
            'procedure',
            'therapy',
            'activity',
        ]),
        token('code', 'code', 'Code (system|code)'),
        choice('status', 'status', 'Status', [
            'registered',
            'preliminary',
            'final',
            'amended',
            'corrected',
            'cancelled',
            'entered-in-error',
            'unknown',
        ]),
        dateRange('date', 'date'),
    ],
    Immunization: [
        choice('status', 'status', 'Status', ['completed', 'entered-in-error', 'not-done']),
        dateRange('date', 'date'),
    ],
    MedicationStatement: [
        choice('status', 'status', 'Status', [
            'active',
            'completed',
            'entered-in-error',
            'intended',
            'stopped',
            'on-hold',
            'unknown',
            'not-taken',
        ]),
        dateRange('effective', 'effective'),
    ],
    MedicationRequest: [
        choice('status', 'status', 'Status', medicationRequestStatus),
        choice('intent', 'intent', 'Intent', [
            'proposal',
            'plan',
            'order',
            'original-order',
            'reflex-order',
            'filler-order',
            'instance-order',
            'option',
        ]),
        dateRange('authoredon', 'authoredon'),
    ],
    Procedure: [
        choice('status', 'status', 'Status', eventStatus),
        token('code', 'code', 'Code (system|code)'),
        dateRange('date', 'date'),
    ],
    DiagnosticReport: [
        token('category', 'category', 'Category (system|code)'),
        token('code', 'code', 'Code (system|code)'),
        choice('status', 'status', 'Status', [
            'registered',
            'partial',
            'preliminary',
            'final',
            'amended',
            'corrected',
            'appended',
            'cancelled',
            'entered-in-error',
            'unknown',
        ]),
        dateRange('date', 'date'),
    ],
    MedicationDispense: [
        choice('status', 'status', 'Status', [
            'preparation',
            'in-progress',
            'cancelled',
            'on-hold',
            'completed',
            'entered-in-error',
            'stopped',
            'declined',
            'unknown',
        ]),
    ],
    RelatedPerson: [
        token('name', 'name', 'Name'),
        token('relationship', 'relationship', 'Relationship (system|code)'),
    ],
};
