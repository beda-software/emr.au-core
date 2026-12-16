import { t, Trans } from '@lingui/macro';
import { Alert, notification, Space } from 'antd';
import { Task } from 'fhir/r4b';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Spinner } from '@beda.software/emr/components';
import type { ContainerProps } from '@beda.software/emr/dist/components/Dashboard/types';
import { StandardCard } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/components/StandardCard/index';
import { RecordQuestionnaireAction } from '@beda.software/emr/dist/uberComponents/ResourceListPage/actions';
import { S } from '@beda.software/emr/dist/uberComponents/ResourceListPage/styles';
import { questionnaireAction } from '@beda.software/emr/uberComponents';
import { sharedAuthorizedPractitionerRoles } from '@beda.software/emr/sharedState';

import { auCloudBuild, auQuestionnaireId } from 'src/services/cloud';
import { formatError, getReference, parseFHIRReference, RenderRemoteData } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import { taskQuestionnaire, taskQuestionnaireCanonical } from 'src/containers/PatientDetails/resourceDataGetters';
import { prepareTasks } from 'src/containers/PatientDetails/utils';

import { submitTaskNoteToEpic, taskQuestionnaireResponseReference } from './epic';
import { useTasksCard } from './hook';

const questionnaireModalExtra = { modalProps: { width: 'min(880px, calc(100vw - 32px))' } };

export function TasksContainer(props: ContainerProps) {
    const { patient } = props;
    const { response, manager } = useTasksCard(patient);
    const [submittingTaskId, setSubmittingTaskId] = useState<string>();
    const navigate = useNavigate();
    const [practitionerRoles] = sharedAuthorizedPractitionerRoles.useSharedState();
    const organizationReferences = new Set(
        practitionerRoles
            ?.filter((role) => role.active !== false)
            .map((role) => role.organization?.reference)
            .filter((reference): reference is string => !!reference && /^Organization\/[A-Za-z0-9.-]+$/.test(reference)),
    );
    const requesterId = organizationReferences.size === 1 ? [...organizationReferences][0]?.split('/')[1] : undefined;

    const initialQrfProps = {
        initialQuestionnaireResponse: {
            resourceType: 'QuestionnaireResponse' as const,
            subject: getReference(patient),
            source: getReference(patient),
        },
    };

    const onSubmitToEpic = async (task: Task) => {
        setSubmittingTaskId(task.id);
        const submitResponse = await submitTaskNoteToEpic(task);
        setSubmittingTaskId(undefined);
        if (isSuccess(submitResponse)) {
            notification.success({ message: t`The note was sent to Epic` });
        } else {
            notification.error({ message: formatError(submitResponse.error) });
            console.error('Failed to send the note to Epic', submitResponse.error);
        }
    };

    return (
        <RenderRemoteData
            remoteData={response}
            renderLoading={Spinner}
            renderFailure={(error) => <Alert type="error" message={formatError(error)} />}
        >
            {({ tasks, taskBundle, titleByUrl }) => {
                const card = prepareTasks(tasks, taskBundle);
                const columns = [
                    ...card.columns.map((column) =>
                        column.key === 'questionnaire'
                            ? {
                                  ...column,
                                  render: (task: Task) => {
                                      const canonical = taskQuestionnaireCanonical(task);
                                      return (canonical ? titleByUrl[canonical] : undefined) ?? taskQuestionnaire(task);
                                  },
                              }
                            : column,
                    ),
                    {
                        title: 'Action',
                        key: 'action',
                        render: (task: Task) => {
                            if (task.status === 'completed') {
                                const qrReference = taskQuestionnaireResponseReference(task);
                                const qrId = qrReference ? parseFHIRReference(qrReference).id : undefined;
                                return (
                                    <Space size={16}>
                                        {qrId ? (
                                            <S.LinkButton
                                                type="link"
                                                size="small"
                                                onClick={() =>
                                                    navigate(`/patients/${patient.id}/documents/${qrId}`)
                                                }
                                            >
                                                <Trans>View</Trans>
                                            </S.LinkButton>
                                        ) : null}
                                        <S.LinkButton
                                            type="link"
                                            size="small"
                                            loading={submittingTaskId === task.id}
                                            onClick={() => onSubmitToEpic(task)}
                                        >
                                            <Trans>Submit</Trans>
                                        </S.LinkButton>
                                    </Space>
                                );
                            }
                            const questionnaireId = taskQuestionnaireCanonical(task)?.split('/').pop();
                            if (task.status !== 'requested' || !questionnaireId) {
                                return null;
                            }
                            return (
                                <RecordQuestionnaireAction
                                    action={questionnaireAction(<Trans>Fill</Trans>, questionnaireId, {
                                        extra: { ...questionnaireModalExtra, qrfProps: initialQrfProps },
                                    })}
                                    resource={task}
                                    reload={manager.reload}
                                    defaultLaunchContext={[
                                        { name: 'Patient', resource: patient },
                                        { name: 'patient', resource: patient },
                                    ]}
                                />
                            );
                        },
                        width: 160,
                    },
                ];
                return (
                    <StandardCard
                        card={{ ...card, columns }}
                        patient={patient}
                        reload={manager.reload}
                        seeAllThreshold={7}
                        getLaunchContext={() =>
                            auCloudBuild && requesterId
                                ? [{ name: 'requester', resource: { resourceType: 'Organization', id: requesterId } }]
                                : []
                        }
                        action={
                            !auCloudBuild || requesterId
                                ? questionnaireAction(<Trans>Create task</Trans>, auQuestionnaireId('create-task'), {
                                      extra: { qrfProps: initialQrfProps },
                                  })
                                : undefined
                        }
                    />
                );
            }}
        </RenderRemoteData>
    );
}
