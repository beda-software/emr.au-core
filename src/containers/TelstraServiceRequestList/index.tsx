import { Trans, t } from '@lingui/macro';
import { Alert, Input, Space, Table } from 'antd';
import { Patient, Practitioner, PractitionerRole, ServiceRequest } from 'fhir/r4b';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { PageContainer, Spinner } from '@beda.software/emr/components';
import { renderHumanName } from '@beda.software/emr/utils';
import { extractBundleResources, formatError, RenderRemoteData, useService } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import { getTelstraServiceRequests, TelstraServiceRequestBundleResource } from 'src/services/telstraServiceRequests';

const IHI_IDENTIFIER_SYSTEM = 'http://ns.electronichealth.net.au/id/hi/ihi/1.0';
const MEDICARE_IDENTIFIER_SYSTEM = 'http://ns.electronichealth.net.au/id/medicare-number';

function renderCodeableConcept(concept?: { text?: string; coding?: Array<{ display?: string; code?: string }> }) {
    return concept?.text ?? concept?.coding?.[0]?.display ?? concept?.coding?.[0]?.code ?? 'N/A';
}

function getPatient(resource: ServiceRequest, patientByReference: Record<string, Patient>) {
    const reference = resource.subject?.reference;

    return reference ? patientByReference[reference] : undefined;
}

function getPatientIdentifierValue(patient: Patient | undefined, system: string) {
    return patient?.identifier?.find((identifier) => identifier.system === system)?.value;
}

function getPatientName(resource: ServiceRequest, patientByReference: Record<string, Patient>) {
    const patient = getPatient(resource, patientByReference);

    if (patient) {
        return renderHumanName(patient.name?.[0]);
    }

    return resource.subject?.display ?? resource.subject?.reference ?? 'N/A';
}

function getPatientListLinkIdentifier(patient: Patient | undefined) {
    return (
        getPatientIdentifierValue(patient, IHI_IDENTIFIER_SYSTEM) ??
        getPatientIdentifierValue(patient, MEDICARE_IDENTIFIER_SYSTEM)
    );
}

function getRequesterName(
    resource: ServiceRequest,
    practitionerRoleByReference: Record<string, PractitionerRole>,
    practitionerByReference: Record<string, Practitioner>,
) {
    const requesterReference = resource.requester?.reference;
    const practitionerRole = requesterReference ? practitionerRoleByReference[requesterReference] : undefined;
    const practitionerReference = practitionerRole?.practitioner?.reference;
    const practitioner = practitionerReference ? practitionerByReference[practitionerReference] : undefined;

    if (practitioner) {
        return renderHumanName(practitioner.name?.[0]);
    }

    return resource.requester?.display ?? resource.requester?.reference ?? 'N/A';
}

export function TelstraServiceRequestList() {
    const [nameSearchText, setNameSearchText] = useState('');
    const [ihiSearchText, setIhiSearchText] = useState('');
    const [medicareSearchText, setMedicareSearchText] = useState('');

    const [response] = useService(async () => {
        const bundleResponse = await getTelstraServiceRequests();

        return bundleResponse;
    }, []);

    const { serviceRequests, patientByReference, practitionerRoleByReference, practitionerByReference } = useMemo(() => {
        if (!isSuccess(response)) {
            return {
                serviceRequests: [] as ServiceRequest[],
                patientByReference: {} as Record<string, Patient>,
                practitionerRoleByReference: {} as Record<string, PractitionerRole>,
                practitionerByReference: {} as Record<string, Practitioner>,
            };
        }

        const resources = extractBundleResources<TelstraServiceRequestBundleResource>(response.data);

        return {
            serviceRequests: resources.ServiceRequest,
            patientByReference: Object.fromEntries(
                resources.Patient.map((patient) => [`Patient/${patient.id}`, patient] as const),
            ),
            practitionerRoleByReference: Object.fromEntries(
                resources.PractitionerRole.map((role) => [`PractitionerRole/${role.id}`, role] as const),
            ),
            practitionerByReference: Object.fromEntries(
                resources.Practitioner.map((practitioner) => [`Practitioner/${practitioner.id}`, practitioner] as const),
            ),
        };
    }, [response]);

    const filteredServiceRequests = useMemo(() => {
        const normalizedName = nameSearchText.trim().toLowerCase();
        const normalizedIhi = ihiSearchText.trim().toLowerCase();
        const normalizedMedicare = medicareSearchText.trim().toLowerCase();

        if (!normalizedName && !normalizedIhi && !normalizedMedicare) {
            return serviceRequests;
        }

        return serviceRequests.filter((resource) => {
            const patient = getPatient(resource, patientByReference);

            if (normalizedName && !getPatientName(resource, patientByReference).toLowerCase().includes(normalizedName)) {
                return false;
            }

            if (
                normalizedIhi &&
                !(getPatientIdentifierValue(patient, IHI_IDENTIFIER_SYSTEM) ?? '').toLowerCase().includes(normalizedIhi)
            ) {
                return false;
            }

            if (
                normalizedMedicare &&
                !(getPatientIdentifierValue(patient, MEDICARE_IDENTIFIER_SYSTEM) ?? '')
                    .toLowerCase()
                    .includes(normalizedMedicare)
            ) {
                return false;
            }

            return true;
        });
    }, [serviceRequests, patientByReference, nameSearchText, ihiSearchText, medicareSearchText]);

    return (
        <PageContainer layoutVariant="with-table" title={<Trans>Telstra Health Service Requests</Trans>}>
            <Space wrap style={{ marginBottom: 16 }}>
                <Input.Search
                    allowClear
                    placeholder={t`Search by patient name`}
                    style={{ maxWidth: 260 }}
                    onChange={(event) => setNameSearchText(event.target.value)}
                />
                <Input.Search
                    allowClear
                    placeholder={t`Search by patient IHI`}
                    style={{ maxWidth: 260 }}
                    onChange={(event) => setIhiSearchText(event.target.value)}
                />
                <Input.Search
                    allowClear
                    placeholder={t`Search by patient Medicare number`}
                    style={{ maxWidth: 260 }}
                    onChange={(event) => setMedicareSearchText(event.target.value)}
                />
            </Space>
            <RenderRemoteData
                remoteData={response}
                renderLoading={Spinner}
                renderFailure={(error) => <Alert type="error" message={formatError(error)} />}
            >
                {() => (
                    <Table<ServiceRequest>
                        rowKey={(resource) => resource.id!}
                        dataSource={filteredServiceRequests}
                        pagination={{ pageSize: 20 }}
                        columns={[
                            {
                                title: t`Status`,
                                key: 'status',
                                dataIndex: 'status',
                                width: 120,
                            },
                            {
                                title: t`Intent`,
                                key: 'intent',
                                dataIndex: 'intent',
                                width: 120,
                            },
                            {
                                title: t`Category`,
                                key: 'category',
                                render: (_value, resource) => renderCodeableConcept(resource.category?.[0]),
                            },
                            {
                                title: t`Code`,
                                key: 'code',
                                render: (_value, resource) => renderCodeableConcept(resource.code),
                            },
                            {
                                title: t`Patient`,
                                key: 'subject',
                                render: (_value, resource) => {
                                    const patientName = getPatientName(resource, patientByReference);
                                    const linkIdentifier = getPatientListLinkIdentifier(
                                        getPatient(resource, patientByReference),
                                    );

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
                                render: (_value, resource) =>
                                    getRequesterName(resource, practitionerRoleByReference, practitionerByReference),
                            },
                            {
                                title: t`Authored On`,
                                key: 'authoredOn',
                                defaultSortOrder: 'descend',
                                sorter: (a, b) =>
                                    (a.authoredOn ? new Date(a.authoredOn).getTime() : 0) -
                                    (b.authoredOn ? new Date(b.authoredOn).getTime() : 0),
                                render: (_value, resource) =>
                                    resource.authoredOn ? new Date(resource.authoredOn).toLocaleString() : 'N/A',
                            },
                        ]}
                    />
                )}
            </RenderRemoteData>
        </PageContainer>
    );
}
