import { LinkOutlined } from '@ant-design/icons';
import { t } from '@lingui/macro';
import { Button, Card, notification, Popover, Space, Spin, Typography } from 'antd';
import { Encounter, Patient } from 'fhir/r4b';
import { useState } from 'react';

import { RenderRemoteData } from 'aidbox-react/lib/components/RenderRemoteData';

import { Client } from '@beda.software/aidbox-types';
import { selectCurrentUserRoleResource } from '@beda.software/emr/dist/utils/role';
import { formatError } from '@beda.software/fhir-react';
import { isFailure, isSuccess, loading, mapSuccess, notAsked, RemoteData } from '@beda.software/remote-data';

import { getLaunchURI, LaunchProps, useSmartApps } from './hooks';
import { S } from './PatientApps.styles';

const { Text } = Typography;

interface PatientAppsProps {
    patient: Patient;
    encounter?: Encounter;
}
interface SmartAppProps {
    patient: Patient;
    app: Client;
    encounter?: Encounter;
}

const POPUP_APP_IDS = new Set(['coviu-dev', 'coviu-dev-practitioner', 'coviu-dev-patient']);
// SMART defines launch context as bare ids; these apps get references (Patient/<id>, Practitioner/<id>) instead.
const REFERENCE_CONTEXT_APP_IDS = new Set(['healthviewer-beda-emr-419340a7d2dc', 'healthviewer-connectathon-client']);
const POPUP_WIDTH = 480;
const POPUP_HEIGHT = 900;

function popupWindowFeatures() {
    // availLeft/availTop are non-standard and missing from lib.dom, but without them a pop-up from an EMR on a
    // secondary monitor would land on the primary one.
    const { availLeft = 0, availTop = 0, availWidth } = window.screen as Screen & {
        availLeft?: number;
        availTop?: number;
    };
    const left = availLeft + availWidth - POPUP_WIDTH;
    return `popup,width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${availTop}`;
}

const openAppWindows = new Map<string, Window>();

// Aidbox strips query parameters from Client.smart.launch_uri, so apps that need extra ones get them here.
function withAppLaunchParams(clientId: string, launchUri: string) {
    switch (clientId) {
        case 'aus-cvd-risk-i':
            return launchUri + '&access_code=CONNECT2026';
        case 'dd133f3b-4937-4575-b51f-419340a7d2dc':
            return launchUri + '&con=f1c3c1d4-ed0e-4eaf-8929-c8a3a689fe55';
        case 'healthviewer-beda-emr-419340a7d2dc':
        case 'healthviewer-connectathon-client':
            return (
                launchUri +
                '&mrn=000000666&facility_code=SP1&user_id=irvine-ronny-lawrence' +
                '&user_display_name=Ronny%20IRVINE&user_family_name=IRVINE&user_given_names=Ronny'
            );
        default:
            return launchUri;
    }
}

function useRequestLaunchUri({ app, patient, encounter }: SmartAppProps) {
    const currentUser = selectCurrentUserRoleResource();
    return async () => {
        const asReferences = REFERENCE_CONTEXT_APP_IDS.has(app.id!);
        const launchParams: LaunchProps = {
            client: app.id!,
            user: currentUser.id,
            patient: asReferences ? `Patient/${patient.id}` : patient.id!,
            encounter: encounter?.id,
        };
        if (currentUser.resourceType === 'Practitioner') {
            launchParams.practitioner = asReferences ? `Practitioner/${currentUser.id}` : currentUser.id;
        }
        return mapSuccess(await getLaunchURI(launchParams), ({ result }) => withAppLaunchParams(app.id!, result.uri));
    };
}

export function useLaunchApp(props: SmartAppProps) {
    const requestLaunchUri = useRequestLaunchUri(props);
    const launchApp = async () => {
        const clientId = props.app.id!;
        const windowKey = `${clientId}-${props.patient.id}`;
        const isPopupApp = POPUP_APP_IDS.has(clientId);
        if (isPopupApp) {
            const openWindow = openAppWindows.get(windowKey);
            if (openWindow && !openWindow.closed) {
                openWindow.focus();
                return;
            }
        }
        // Open before any await: browsers only allow new windows and tabs opened as part of the click.
        const appWindow = window.open('', '_blank', isPopupApp ? popupWindowFeatures() : undefined);
        if (appWindow && isPopupApp) {
            openAppWindows.set(windowKey, appWindow);
        }

        const response = await requestLaunchUri();
        if (isFailure(response)) {
            appWindow?.close();
            notification.error({ message: t`Failed to launch the app`, description: formatError(response.error) });
            return;
        }

        if (!appWindow) {
            window.location.href = response.data;
            return;
        }
        appWindow.opener = null;
        appWindow.location.href = response.data;
    };
    return launchApp;
}

interface LaunchClaims {
    exp?: number;
    [claim: string]: unknown;
}

function decodeLaunchClaims(launchUri: string): LaunchClaims | undefined {
    try {
        const payload = new URL(launchUri).searchParams.get('launch')?.split('.')[1];
        if (!payload) {
            return undefined;
        }
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    } catch {
        return undefined;
    }
}

function LaunchUriDetails({ launchUri }: { launchUri: string }) {
    const claims = decodeLaunchClaims(launchUri);
    return (
        <>
            <Text copyable>{launchUri}</Text>
            {claims && (
                <S.LaunchClaims>
                    <Text type="secondary">{t`Launch token`}</Text>
                    <pre>{JSON.stringify(claims, null, 2)}</pre>
                    {typeof claims.exp === 'number' && (
                        <Text type="secondary">{t`Expires ${new Date(claims.exp * 1000).toLocaleString()}`}</Text>
                    )}
                </S.LaunchClaims>
            )}
        </>
    );
}

function LaunchUriHint(props: SmartAppProps) {
    const requestLaunchUri = useRequestLaunchUri(props);
    const [launchUri, setLaunchUri] = useState<RemoteData<string>>(notAsked);
    const refreshLaunchUri = async () => {
        setLaunchUri(loading);
        setLaunchUri(await requestLaunchUri());
    };

    return (
        <Popover
            title={t`Launch URL`}
            placement="bottomRight"
            trigger="hover"
            onOpenChange={(open) => open && refreshLaunchUri()}
            content={
                <S.LaunchUri>
                    {isSuccess(launchUri) ? (
                        <LaunchUriDetails launchUri={launchUri.data} />
                    ) : isFailure(launchUri) ? (
                        <Text type="danger">{formatError(launchUri.error)}</Text>
                    ) : (
                        <Spin size="small" />
                    )}
                </S.LaunchUri>
            }
        >
            <Button type="text" size="small" icon={<LinkOutlined />} aria-label={t`Launch URL`} />
        </Popover>
    );
}

function SmartApp(props: SmartAppProps) {
    const launchApp = useLaunchApp(props);
    return (
        <Card
            title={props.app.smart?.name ?? 'UNKNOWN'}
            style={{ width: 300 }}
            extra={
                <Space size={4}>
                    <LaunchUriHint {...props} />
                    <Button type="primary" onClick={launchApp}>
                        Launch
                    </Button>
                </Space>
            }
        >
            <Text>{props.app.smart?.description}</Text>
        </Card>
    );
}

export function PatientApps({ patient, encounter }: PatientAppsProps) {
    const { appsRemoteData } = useSmartApps(encounter);
    return (
        <RenderRemoteData remoteData={appsRemoteData}>
            {(data) => {
                const apps = data ?? [];
                if (apps.length == 0) {
                    return <Text>There are no registered smart apps</Text>;
                } else {
                    return (
                        <S.Container>
                            {apps.map((app) => (
                                <SmartApp key={app.id} app={app} patient={patient} encounter={encounter} />
                            ))}
                        </S.Container>
                    );
                }
            }}
        </RenderRemoteData>
    );
}
