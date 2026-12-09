import { FileOutlined } from '@ant-design/icons';
import { t } from '@lingui/macro';
import { Collapse, Typography } from 'antd';
import { Bundle } from 'fhir/r4b';

import { DashboardCard, Spinner } from '@beda.software/emr/components';
import type { ContainerProps } from '@beda.software/emr/dist/components/Dashboard/types';
import { S } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/PatientOverview.styles';
import { service } from '@beda.software/emr/services';
import config from '@beda.software/emr-config';
import { RenderRemoteData, useService } from '@beda.software/fhir-react';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

import { S as DocRefStyles } from '../DocRefContainer/DocRefContainer.styles';
import { parsePatientSummary, ResourcFetchInfo, sanitizeNarrative } from '../DocRefContainer/utils';

function RelatedResourceInfoContainer({ resourceInfo }: { resourceInfo: ResourcFetchInfo }) {
    return (
        <DocRefStyles.PatientSummaryItemContainer>
            <DocRefStyles.PatientSummaryItemText>
                {`Resource: ${resourceInfo.resourceType}`}
            </DocRefStyles.PatientSummaryItemText>
            {/* <DocRefStyles.PatientSummaryItemText>
                {`ID: ${resourceInfo.resourceId}`}
            </DocRefStyles.PatientSummaryItemText> */}
            {resourceInfo.main ? (
                <DocRefStyles.PatientSummaryItemText>
                    {`Main info: ${resourceInfo.main}`}
                </DocRefStyles.PatientSummaryItemText>
            ) : null}
            {resourceInfo.additional ? (
                <DocRefStyles.PatientSummaryItemText>
                    {`Additional info: ${resourceInfo.additional}`}
                </DocRefStyles.PatientSummaryItemText>
            ) : null}
        </DocRefStyles.PatientSummaryItemContainer>
    );
}

export function SummaryContainer(props: ContainerProps) {
    const { patient } = props;
    let url = `Patient/${patient.id!}/$summary`;

    if (config.baseURL === authProvidersConfig[AuthProvider.HaloConnect].baseUrl) {
        const identifiers = patient.identifier ?? [];
        const identifierValue =
            identifiers.find((i) => i.system === 'http://ns.electronichealth.net.au/id/medicare-number')?.value ??
            identifiers[0]?.value;

        url = `Patient/$summary?identifier=${identifierValue}`;
    }

    const [response] = useService<Bundle>(() =>
        service({
            url,
            ...(config.baseURL === authProvidersConfig[AuthProvider.OrionHealth].baseUrl
                ? { headers: { 'Cache-Control': null } }
                : {}),
        }),
    );

    return (
        <DashboardCard title={t`Patient Summary`} icon={<FileOutlined />}>
            <S.DetailsRow>
                <RenderRemoteData
                    remoteData={response}
                    renderLoading={Spinner}
                    renderFailure={(failure) => <pre>{failure.message ?? JSON.stringify(failure, undefined, 4)}</pre>}
                >
                    {(bundle) => {
                        return (
                            <DocRefStyles.Container>
                                {parsePatientSummary(bundle).map((item, index) => {
                                    return (
                                        <Collapse
                                            key={`${item.title}-${index}`}
                                            items={[
                                                {
                                                    key: item.title,
                                                    label: (
                                                        <DocRefStyles.PatientSummaryItemContainer>
                                                            <Typography.Text strong>{item.title}</Typography.Text>
                                                            <DocRefStyles.Narrative
                                                                dangerouslySetInnerHTML={{
                                                                    __html: sanitizeNarrative(item.text),
                                                                }}
                                                            />
                                                        </DocRefStyles.PatientSummaryItemContainer>
                                                    ),
                                                    children: (
                                                        <DocRefStyles.ResourceFetchInfoContainer>
                                                            {item.relatedResources.map((resourceInfo) => (
                                                                <RelatedResourceInfoContainer
                                                                    key={resourceInfo.resourceId}
                                                                    resourceInfo={resourceInfo}
                                                                />
                                                            ))}
                                                        </DocRefStyles.ResourceFetchInfoContainer>
                                                    ),
                                                },
                                            ]}
                                        />
                                    );
                                })}
                            </DocRefStyles.Container>
                        );
                    }}
                </RenderRemoteData>
            </S.DetailsRow>
        </DashboardCard>
    );
}
