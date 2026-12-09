import { Bundle, Encounter, Patient } from 'fhir/r4b';

import { ResourceDetailPage, Tab } from '@beda.software/emr/dist/uberComponents/ResourceDetailPage/index';
import { compileAsFirst, formatPeriodDateTime } from '@beda.software/emr/dist/utils/index';
import config from '@beda.software/emr-config';
import { WithId } from '@beda.software/fhir-react';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

import { Documents } from '.';
import { EncounterDocuments } from './encounterDocuments';
import { EncounterOverview } from './EncounterOverview';
import { PatientApps } from './PatientApps/index';

const getPatientName = compileAsFirst<Patient | undefined, string>(
    "Patient.name.given.first() + ' ' + Patient.name.family",
);
const getPatient = compileAsFirst<Bundle, WithId<Patient>>("Bundle.entry.resource.where(resourceType='Patient')");

const tabs: Array<Tab<Encounter|Patient>> = [
    {
        path: '',
        label: 'Overview',
        component: ({ resource }) => <EncounterOverview encounter={resource as Encounter} />,
    },
    {
        path: 'forms',
        label: 'Forms',
        component: ({ bundle }) => <Documents patient={getPatient(bundle)!} />,
    },
    {
        path: 'documents',
        label: 'Attachments',
        component: ({ resource }) => <EncounterDocuments encounter={resource as Encounter} />,
    },
];

if (
    [
        authProvidersConfig[AuthProvider.SmartOnFhirAidbox].baseUrl,
        authProvidersConfig[AuthProvider.AuCoreAidbox].baseUrl,
        authProvidersConfig[AuthProvider.ErequestingAidbox].baseUrl,
    ].includes(config.baseURL)
) {
    tabs.push({
        path: 'smart',
        label: 'Smart Apps',
        component: ({ resource, bundle }) => <PatientApps patient={getPatient(bundle)!} encounter={resource as Encounter} />,
    });
}

function getName(resource: Encounter, bundle: Bundle) {
    const patient = getPatient(bundle);
    const patientName = getPatientName(patient) ?? 'Unknown';

    const period = formatPeriodDateTime(resource.period);
    return `${patientName} - ${period}`;
}

export function EncounterPage() {
    return (
        <ResourceDetailPage<Encounter>
            resourceType="Encounter"
            getSearchParams={({ encounter, id }) => ({
                _id: encounter,
                patient: id,
                _include: ['Encounter:patient', 'Encounter:practitioner'],
            })}
            getClinicalContext={({ resource, bundle }) => {
                const patient = getPatient(bundle)!;
                return [
                    { name: 'patient', resource: patient },
                    { name: 'Patient', resource: patient },
                    { name: 'encounter', resource: resource },
                    { name: 'Encounter', resource: resource },
                ];
            }}
            getTitle={({ resource, bundle }) => getName(resource, bundle) ?? 'N/A'}
            tabs={tabs}
            maxWidth="100%"
        />
    );
}
