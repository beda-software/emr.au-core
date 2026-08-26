import { t, Trans } from '@lingui/macro';
import { notification } from 'antd';
import { Bundle, Patient, Practitioner, PractitionerRole, ServiceRequest } from 'fhir/r4b';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { FhirServiceProvider } from '@beda.software/emr/contexts';
import { SearchBarColumnType } from '@beda.software/emr/dist/components/SearchBar/types';
import { S } from '@beda.software/emr/dist/uberComponents/ResourceListPage/styles';
import { compileAsFirst, renderHumanName } from '@beda.software/emr/dist/utils/index';
import { customAction, ResourceListPage } from '@beda.software/emr/uberComponents';
import { formatError } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import { telstraRequestService } from 'src/services/telstraServiceRequests';

import { IHI_IDENTIFIER_SYSTEM, MEDICARE_IDENTIFIER_SYSTEM } from './constants';
import { getTelstraPatientIhi, importPatientToAidbox } from './importPatient';

const getCategoryText = compileAsFirst<ServiceRequest, string>(`
    ServiceRequest.category.select(text | coding.display).join(', ')
`);
const getCodeText = compileAsFirst<ServiceRequest, string>(`
    ServiceRequest.code.select(text | coding.display).join(', ')
`);
const getPatient = compileAsFirst<ServiceRequest, Patient>(`
    %Bundle.entry.resource.where(resourceType = 'Patient' and ('Patient/' + id) = %ServiceRequest.subject.reference)
`);
const getPatientIhi = compileAsFirst<ServiceRequest, string>(`
    %Bundle.entry.resource.where(resourceType = 'Patient' and ('Patient/' + id) = %ServiceRequest.subject.reference)
        .identifier.where(system = '${IHI_IDENTIFIER_SYSTEM}').value
`);
const getPatientMedicareNumber = compileAsFirst<ServiceRequest, string>(`
    %Bundle.entry.resource.where(resourceType = 'Patient' and ('Patient/' + id) = %ServiceRequest.subject.reference)
        .identifier.where(system = '${MEDICARE_IDENTIFIER_SYSTEM}').value
`);
const getRequesterPractitionerRole = compileAsFirst<ServiceRequest, PractitionerRole>(`
    %Bundle.entry.resource.where(
        resourceType = 'PractitionerRole' and ('PractitionerRole/' + id) = %ServiceRequest.requester.reference
    )
`);
const getPractitioner = compileAsFirst<PractitionerRole, Practitioner>(`
    %Bundle.entry.resource.where(resourceType = 'Practitioner' and ('Practitioner/' + id) = %PractitionerRole.practitioner.reference)
`);

function getPatientName(resource: ServiceRequest, bundle: Bundle) {
    const patient = getPatient(resource, { ServiceRequest: resource, Bundle: bundle });

    if (patient) {
        return renderHumanName(patient.name?.[0]);
    }

    return resource.subject?.display ?? resource.subject?.reference ?? 'N/A';
}

function getPatientListLinkIdentifier(resource: ServiceRequest, bundle: Bundle) {
    const context = { ServiceRequest: resource, Bundle: bundle };

    return getPatientIhi(resource, context) ?? getPatientMedicareNumber(resource, context);
}

function getRequesterName(resource: ServiceRequest, bundle: Bundle) {
    const practitionerRole = getRequesterPractitionerRole(resource, { ServiceRequest: resource, Bundle: bundle });
    const practitioner = practitionerRole
        ? getPractitioner(practitionerRole, { PractitionerRole: practitionerRole, Bundle: bundle })
        : undefined;

    if (practitioner) {
        return renderHumanName(practitioner.name?.[0]);
    }

    return resource.requester?.display ?? resource.requester?.reference ?? 'N/A';
}

function TelstraServiceRequestListPage() {
    const [importingPatientId, setImportingPatientId] = useState<string>();

    const onImportPatient = async (resource: ServiceRequest, bundle: Bundle) => {
        const patient = getPatient(resource, { ServiceRequest: resource, Bundle: bundle });
        if (!patient) {
            return;
        }

        setImportingPatientId(resource.id);
        const importResponse = await importPatientToAidbox(patient);
        setImportingPatientId(undefined);

        if (isSuccess(importResponse)) {
            notification.success({
                message: importResponse.data.alreadyExisted ? t`The patient already exists` : t`The patient was imported`,
            });
        } else {
            notification.error({ message: formatError(importResponse.error) });
            console.error('Failed to import the patient', importResponse.error);
        }
    };

    return (
        <ResourceListPage<ServiceRequest>
            headerTitle={t`Telstra Health Service Requests`}
            resourceType="ServiceRequest"
            searchParams={{
                _include: ['ServiceRequest:subject', 'ServiceRequest:requester'],
                '_include:iterate': 'PractitionerRole:practitioner',
                _sort: '-authored',
                _total: 'accurate',
            }}
            getFilters={() => [
                {
                    id: 'patientName',
                    searchParam: 'subject:Patient.name',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Search by patient name`,
                    placement: ['search-bar'],
                },
                {
                    id: 'patientIdentifier',
                    searchParam: 'subject:Patient.identifier',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Search by patient IHI or Medicare number`,
                    placement: ['search-bar'],
                },
            ]}
            getSorters={() => [{ id: 'authoredOn', searchParam: 'authored', label: t`Authored On` }]}
            getTableColumns={() => [
                {
                    title: t`Status`,
                    key: 'status',
                    render: (_value, { resource }) => resource.status,
                    width: 120,
                },
                {
                    title: t`Intent`,
                    key: 'intent',
                    render: (_value, { resource }) => resource.intent,
                    width: 120,
                },
                {
                    title: t`Category`,
                    key: 'category',
                    render: (_value, { resource }) => getCategoryText(resource) ?? 'N/A',
                },
                {
                    title: t`Code`,
                    key: 'code',
                    render: (_value, { resource }) => getCodeText(resource) ?? 'N/A',
                },
                {
                    title: t`Patient`,
                    key: 'subject',
                    render: (_value, { resource, bundle }) => {
                        const patientName = getPatientName(resource, bundle);
                        const linkIdentifier = getPatientListLinkIdentifier(resource, bundle);

                        if (!linkIdentifier) {
                            return patientName;
                        }

                        return (
                            <Link to={`/patients?identifier=${encodeURIComponent(linkIdentifier)}`}>
                                {patientName}
                            </Link>
                        );
                    },
                },
                {
                    title: t`Requester`,
                    key: 'requester',
                    render: (_value, { resource, bundle }) => getRequesterName(resource, bundle),
                },
                {
                    title: t`Authored On`,
                    key: 'authoredOn',
                    render: (_value, { resource }) =>
                        resource.authoredOn ? new Date(resource.authoredOn).toLocaleString() : 'N/A',
                },
            ]}
            getRecordActions={({ resource, bundle }) => {
                const patient = getPatient(resource, { ServiceRequest: resource, Bundle: bundle });
                if (!patient || !getTelstraPatientIhi(patient)) {
                    return [];
                }

                return [
                    customAction(
                        <S.LinkButton
                            type="link"
                            size="small"
                            loading={importingPatientId === resource.id}
                            onClick={() => onImportPatient(resource, bundle)}
                        >
                            <Trans>Import patient</Trans>
                        </S.LinkButton>,
                    ),
                ];
            }}
        />
    );
}

export function TelstraServiceRequestList() {
    return (
        <FhirServiceProvider requestService={telstraRequestService}>
            <TelstraServiceRequestListPage />
        </FhirServiceProvider>
    );
}
