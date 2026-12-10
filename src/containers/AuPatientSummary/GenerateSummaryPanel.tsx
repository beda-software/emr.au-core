import { t } from '@lingui/macro';
import { Alert, Button, notification, Space, Tag, Typography } from 'antd';
import { Bundle, Patient } from 'fhir/r4b';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Spinner } from '@beda.software/emr/components';
import config from '@beda.software/emr-config';
import { RenderRemoteData } from '@beda.software/fhir-react';
import {
    failure,
    isLoading,
    isSuccess,
    loading,
    notAsked,
    RemoteData,
    RemoteDataResult,
    success,
} from '@beda.software/remote-data';

import { AuthProvider, authProvidersConfig } from 'src/containers/SignIn/authProvidersConfig';

import { GeneratedSummary, generateAuPatientSummary } from './generate';
import { S } from './styles';
import { SummaryDocumentView } from './SummaryDocumentView';

// The IPS Project Server (Health Intersections) accepts document Bundles from any participant for the track
const IPS_PROJECT_SERVER = authProvidersConfig[AuthProvider.HealthIntersectionsIPS].fhirBaseUrl.replace(/\/+$/, '');

// Plain fetch on purpose: the signed-in server's token must not be sent to another participant's server
async function sendToIpsProjectServer(bundle: Bundle): Promise<RemoteDataResult<string, string>> {
    try {
        const response = await fetch(`${IPS_PROJECT_SERVER}/Bundle`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/fhir+json', Accept: 'application/fhir+json' },
            body: JSON.stringify(bundle),
        });
        const text = await response.text();
        if (!response.ok) {
            console.error('The IPS Project Server refused the Bundle', response.status, text);
            return failure(`HTTP ${response.status}: ${text.slice(0, 300)}`);
        }
        // the server accepted it either way, so a missing id is reported as success without a link (no re-send)
        let id: string | undefined;
        try {
            id = (JSON.parse(text) as Bundle).id;
        } catch {
            id = /Bundle\/([^/]+)/.exec(response.headers.get('Location') ?? '')?.[1];
        }

        return success(id ? `${IPS_PROJECT_SERVER}/Bundle/${id}` : `${IPS_PROJECT_SERVER}/Bundle`);
    } catch (err) {
        console.error('Could not reach the IPS Project Server', err);
        return failure((err as Error).message);
    }
}

function downloadJson(bundle: Bundle, patient: Patient) {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/fhir+json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `au-ps-${patient.id}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
}

// AU PS scenario 2: generate an AU Patient Summary in the app from this patient's data on the signed-in server,
// view it, and share it (copy, download, or send to the IPS Project Server).
export function GenerateSummaryPanel({ patient }: { patient: Patient }) {
    const navigate = useNavigate();
    const [generated, setGenerated] = useState<RemoteData<GeneratedSummary, string>>(notAsked);
    const [sent, setSent] = useState<RemoteData<string, string>>(notAsked);

    const generate = async () => {
        setSent(notAsked);
        setGenerated(loading);
        setGenerated(await generateAuPatientSummary(patient));
    };

    const send = async (bundle: Bundle) => {
        setSent(loading);
        const result = await sendToIpsProjectServer(bundle);
        setSent(result);
        if (isSuccess(result)) {
            notification.success({ message: t`Sent to the IPS Project Server`, description: result.data });
        } else {
            notification.error({ message: t`Could not send to the IPS Project Server`, description: result.error });
        }
    };

    return (
        <S.Container>
            <Space wrap>
                <Button type="primary" loading={isLoading(generated)} onClick={generate}>
                    {t`Generate AU Patient Summary`}
                </Button>
                <S.Source>{`${t`From`} ${config.baseURL}`}</S.Source>
            </Space>
            <RenderRemoteData
                remoteData={generated}
                renderLoading={Spinner}
                renderFailure={(error) => <Alert type="error" message={error} />}
            >
                {({ bundle, sections, problems }) => (
                    <>
                        <Space wrap>
                            {sections.map((section) => (
                                <Tag
                                    key={section.title}
                                    color={section.refused ? 'error' : section.count > 0 ? 'success' : 'default'}
                                >
                                    {`${section.title}${section.mandatory ? ' *' : ''}: ${
                                        section.refused ? t`not available` : section.count
                                    }`}
                                </Tag>
                            ))}
                        </Space>
                        {problems.length > 0 ? (
                            <Alert
                                type={problems.some((p) => p.mandatory) ? 'error' : 'warning'}
                                showIcon
                                message={
                                    problems.some((p) => p.mandatory)
                                        ? t`The server refused a search for a mandatory section, so its "no information" entry may be wrong`
                                        : t`The server refused some searches; those sections are marked as unavailable`
                                }
                                description={problems
                                    .map((p) => `${p.resourceType}: ${p.message.slice(0, 160)}`)
                                    .join(' · ')}
                            />
                        ) : null}
                        <Space wrap>
                            <Button
                                onClick={() => {
                                    navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
                                    notification.success({ message: t`Bundle is copied to clipboard` });
                                }}
                            >
                                {t`Copy`}
                            </Button>
                            <Button onClick={() => downloadJson(bundle, patient)}>{t`Download`}</Button>
                            <Button loading={isLoading(sent)} onClick={() => send(bundle)}>
                                {t`Send to IPS Project Server`}
                            </Button>
                        </Space>
                        {isSuccess(sent) ? (
                            <Alert
                                type="success"
                                showIcon
                                message={t`Stored on the IPS Project Server as ${sent.data.replace(`${IPS_PROJECT_SERVER}/`, '')}`}
                                description={
                                    <Space direction="vertical">
                                        <Typography.Text code copyable={{ text: sent.data }}>
                                            {sent.data}
                                        </Typography.Text>
                                        <Space wrap>
                                            <Button
                                                type="primary"
                                                size="small"
                                                onClick={() =>
                                                    navigate(`/patient-summary?url=${encodeURIComponent(sent.data)}`)
                                                }
                                            >
                                                {t`Open in viewer`}
                                            </Button>
                                            <Button size="small" href={sent.data} target="_blank" rel="noreferrer">
                                                {t`Open JSON`}
                                            </Button>
                                            <Button
                                                size="small"
                                                onClick={() => {
                                                    navigator.clipboard.writeText(sent.data);
                                                    notification.success({ message: t`Link copied` });
                                                }}
                                            >
                                                {t`Copy link`}
                                            </Button>
                                        </Space>
                                    </Space>
                                }
                            />
                        ) : null}
                        <SummaryDocumentView
                            summary={{ bundle, source: [t`Generated by Beda EMR from ${config.baseURL}`] }}
                            expectedPatient={patient}
                        />
                    </>
                )}
            </RenderRemoteData>
        </S.Container>
    );
}
