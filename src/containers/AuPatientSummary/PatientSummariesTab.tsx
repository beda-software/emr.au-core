import { t } from '@lingui/macro';
import { Alert, Button, Input, notification, Table, Tag } from 'antd';
import { Patient } from 'fhir/r4b';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Spinner } from '@beda.software/emr/components';
import { formatError, RenderRemoteData, useService } from '@beda.software/fhir-react';
import { isFailure, isLoading, loading, notAsked, RemoteData } from '@beda.software/remote-data';

import { GenerateSummaryPanel } from './GenerateSummaryPanel';
import { LoadedSummary } from './loader';
import { formatSummaryDate } from './metadata';
import { loadPastSummaries, PastSummaryRow } from './pastSummaries';
import { S } from './styles';
import { SummaryDocumentView } from './SummaryDocumentView';

// Scenario 2 (generate an AU PS in the app) above scenario 3.2 (locate past AU PS documents for a patient), with
// the 3.3 link field next to it.
export function PatientSummariesTab({ patient }: { patient: Patient }) {
    const navigate = useNavigate();
    const [response] = useService(() => loadPastSummaries(patient), [patient.id]);
    const [titleFilter, setTitleFilter] = useState('');
    const [link, setLink] = useState('');
    const [openedKey, setOpenedKey] = useState<string>();
    const [opened, setOpened] = useState<RemoteData<LoadedSummary, string>>(notAsked);

    const open = async (row: PastSummaryRow) => {
        setOpenedKey(row.key);
        setOpened(loading);
        const result = await row.open();
        if (isFailure(result)) {
            console.error(`Could not open ${row.key}`, result.error);
            notification.error({ message: t`Could not open the summary`, description: result.error });
        }
        setOpened(result);
    };

    return (
        <S.Page>
            <GenerateSummaryPanel patient={patient} />
            <S.OpenForm>
                <Input
                    placeholder={t`Open an AU PS by reference: Bundle/123, DocumentReference/abc, Composition/xyz or a full URL`}
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    onPressEnter={() => link.trim() && navigate(`/patient-summary?url=${encodeURIComponent(link.trim())}`)}
                />
                <Button
                    type="primary"
                    disabled={!link.trim()}
                    onClick={() => navigate(`/patient-summary?url=${encodeURIComponent(link.trim())}`)}
                >
                    {t`Open`}
                </Button>
            </S.OpenForm>
            <RenderRemoteData
                remoteData={response}
                renderLoading={Spinner}
                renderFailure={(error) => <Alert type="error" message={formatError(error)} />}
            >
                {({ rows, problems }) => {
                    const filtered = rows.filter((r) => r.title.toLowerCase().includes(titleFilter.toLowerCase()));

                    return (
                        <>
                            {problems.length > 0 && rows.length === 0 ? (
                                <Alert
                                    type="info"
                                    showIcon
                                    message={t`Some lookups are not supported by this server`}
                                    description={problems.map((p) => `${p.kind}: ${p.message}`).join(' · ')}
                                />
                            ) : null}
                            <Input.Search
                                allowClear
                                placeholder={t`Filter by title`}
                                value={titleFilter}
                                onChange={(e) => setTitleFilter(e.target.value)}
                            />
                            <Table<PastSummaryRow>
                                rowKey="key"
                                size="small"
                                dataSource={filtered}
                                pagination={false}
                                locale={{ emptyText: t`No stored AU Patient Summaries found for this patient` }}
                                columns={[
                                    { title: t`Title`, dataIndex: 'title' },
                                    {
                                        title: t`Date`,
                                        dataIndex: 'date',
                                        width: 170,
                                        render: (date: string | undefined) => formatSummaryDate(date),
                                    },
                                    {
                                        title: t`Author`,
                                        dataIndex: 'authors',
                                        render: (authors: string[]) => authors.join('; '),
                                    },
                                    { title: t`Patient`, dataIndex: 'patientLabel' },
                                    {
                                        title: t`Source`,
                                        key: 'source',
                                        render: (_, row) => (
                                            <>
                                                <Tag>{`${row.kind}/${row.id}`}</Tag>
                                                {row.format ? <div>{row.format}</div> : null}
                                            </>
                                        ),
                                    },
                                    {
                                        title: '',
                                        key: 'open',
                                        width: 90,
                                        render: (_, row) => (
                                            <Button
                                                size="small"
                                                loading={openedKey === row.key && isLoading(opened)}
                                                onClick={() => open(row)}
                                            >
                                                {t`Open`}
                                            </Button>
                                        ),
                                    },
                                ]}
                            />
                        </>
                    );
                }}
            </RenderRemoteData>
            <RenderRemoteData
                remoteData={opened}
                renderLoading={Spinner}
                renderFailure={(error) => <Alert type="error" message={error} />}
            >
                {(summary) => <SummaryDocumentView summary={summary} expectedPatient={patient} />}
            </RenderRemoteData>
        </S.Page>
    );
}
