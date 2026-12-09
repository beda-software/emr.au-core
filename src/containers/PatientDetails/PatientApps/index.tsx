import { t } from '@lingui/macro';
import { Button, Card, notification, Typography } from 'antd';
import { Encounter, Patient } from 'fhir/r4b';

import { RenderRemoteData } from 'aidbox-react/lib/components/RenderRemoteData';

import { Client } from '@beda.software/aidbox-types';
import { selectCurrentUserRoleResource } from '@beda.software/emr/dist/utils/role';
import { formatError } from '@beda.software/fhir-react';
import { isFailure } from '@beda.software/remote-data';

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
const POPUP_WINDOW_FEATURES = 'popup,width=1100,height=800';

const openAppWindows = new Map<string, Window>();

// Aidbox strips query parameters from Client.smart.launch_uri, so apps that need extra ones get them here.
function withAppLaunchParams(clientId: string, launchUri: string) {
    switch (clientId) {
        case 'aus-cvd-risk-i':
            return launchUri + '&access_code=CONNECT2026';
        case 'dd133f3b-4937-4575-b51f-419340a7d2dc':
            return launchUri + '&con=f1c3c1d4-ed0e-4eaf-8929-c8a3a689fe55';
        case 'healthviewer-beda-emr-419340a7d2dc':
            return (
                launchUri +
                '&mrn=000000666&facility_code=SP1&user_id=belger-remedios' +
                '&user_display_name=Remedios%20BELGER&user_family_name=BELGER&user_given_names=Remedios'
            );
        default:
            return launchUri;
    }
}

export function useLaunchApp({ app, patient, encounter }: SmartAppProps) {
    const currentUser = selectCurrentUserRoleResource();
    const launchApp = async () => {
        const clientId = app.id!;
        const windowKey = `${clientId}-${patient.id}`;
        let appWindow: Window | null = null;
        if (POPUP_APP_IDS.has(clientId)) {
            const openWindow = openAppWindows.get(windowKey);
            if (openWindow && !openWindow.closed) {
                openWindow.focus();
                return;
            }
            // Open before any await: browsers only allow pop-ups opened as part of the click.
            appWindow = window.open('', '_blank', POPUP_WINDOW_FEATURES);
            if (appWindow) {
                openAppWindows.set(windowKey, appWindow);
            }
        }

        const launchParams: LaunchProps = {
            client: clientId,
            user: currentUser.id,
            patient: patient.id!,
            encounter: encounter?.id,
        };
        if (currentUser.resourceType === 'Practitioner') {
            launchParams.practitioner = currentUser.id;
        }
        const response = await getLaunchURI(launchParams);
        if (isFailure(response)) {
            appWindow?.close();
            notification.error({ message: t`Failed to launch the app`, description: formatError(response.error) });
            return;
        }

        const launchUri = withAppLaunchParams(clientId, response.data.result.uri);
        if (!appWindow) {
            window.location.href = launchUri;
            return;
        }
        appWindow.opener = null;
        appWindow.location.href = launchUri;
    };
    return launchApp;
}

function SmartApp(props: SmartAppProps) {
    const launchApp = useLaunchApp(props);
    return (
        <Card
            title={props.app.smart?.name ?? 'UNKNOWN'}
            style={{ width: 300 }}
            extra={
                <Button type="primary" onClick={launchApp}>
                    Launch
                </Button>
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
