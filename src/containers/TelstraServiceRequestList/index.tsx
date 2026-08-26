import { Trans, t } from '@lingui/macro';
import { Alert, Input, Space, Table } from 'antd';
import { Patient, ServiceRequest } from 'fhir/r4b';
import { useMemo, useState } from 'react';

import { PageContainer, Spinner } from '@beda.software/emr/components';
import { renderHumanName } from '@beda.software/emr/utils';
import { extractBundleResources, formatError, RenderRemoteData, useService } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import { getTelstraServiceRequests } from 'src/services/telstraServiceRequests';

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

export function TelstraServiceRequestList() {
    const [nameSearchText, setNameSearchText] = useState('');
    const [ihiSearchText, setIhiSearchText] = useState('');
    const [medicareSearchText, setMedicareSearchText] = useState('');

    const [response] = useService(async () => {
        const bundleResponse = await getTelstraServiceRequests();

        return bundleResponse;
    }, []);

    const { serviceRequests, patientByReference } = useMemo(() => {
        if (!isSuccess(response)) {
            return { serviceRequests: [] as ServiceRequest[], patientByReference: {} as Record<string, Patient> };
        }

        const resources = extractBundleResources<ServiceRequest | Patient>(response.data);

        return {
            serviceRequests: resources.ServiceRequest,
            patientByReference: Object.fromEntries(
                resources.Patient.map((patient) => [`Patient/${patient.id}`, patient] as const),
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
                                render: (_value, resource) => getPatientName(resource, patientByReference),
                            },
                            {
                                title: t`IHI`,
                                key: 'ihi',
                                render: (_value, resource) =>
                                    getPatientIdentifierValue(
                                        getPatient(resource, patientByReference),
                                        IHI_IDENTIFIER_SYSTEM,
                                    ) ?? 'N/A',
                            },
                            {
                                title: t`Medicare Number`,
                                key: 'medicare',
                                render: (_value, resource) =>
                                    getPatientIdentifierValue(
                                        getPatient(resource, patientByReference),
                                        MEDICARE_IDENTIFIER_SYSTEM,
                                    ) ?? 'N/A',
                            },
                            {
                                title: t`Requester`,
                                key: 'requester',
                                render: (_value, resource) =>
                                    resource.requester?.display ?? resource.requester?.reference ?? 'N/A',
                            },
                            {
                                title: t`Authored On`,
                                key: 'authoredOn',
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
