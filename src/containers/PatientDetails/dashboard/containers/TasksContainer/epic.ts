import { DocumentReference, QuestionnaireResponse, Task } from 'fhir/r4b';

import { getFHIRResource, service } from '@beda.software/emr/services';
import { failure, isFailure, RemoteDataResult } from '@beda.software/remote-data';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

const epicConfig = authProvidersConfig[AuthProvider.Epic];
const epicToken = epicConfig.signIn.type === 'mock-token' ? epicConfig.signIn.token : '';

function encodeBase64(value: string) {
    return window.btoa(unescape(encodeURIComponent(value)));
}

export const taskQuestionnaireResponseReference = (task: Task) =>
    task.output?.find((output) => output.valueReference?.reference?.startsWith('QuestionnaireResponse/'))
        ?.valueReference;

export async function submitTaskNoteToEpic(task: Task): Promise<RemoteDataResult<DocumentReference>> {
    const qrReference = taskQuestionnaireResponseReference(task);
    if (!qrReference) {
        return failure('The task has no QuestionnaireResponse in output');
    }
    const qrResponse = await getFHIRResource<QuestionnaireResponse>(qrReference);
    if (isFailure(qrResponse)) {
        return qrResponse;
    }
    const documentReference: DocumentReference = {
        resourceType: 'DocumentReference',
        status: 'current',
        docStatus: 'final',
        type: {
            coding: [
                {
                    system: 'urn:oid:1.2.840.114350.1.13.731.1.7.4.737880.5010',
                    code: '100000000000009',
                    display: 'External Note',
                },
            ],
            text: 'Progress note',
        },
        subject: {
            reference: 'Patient/evaqvKnQr72VaVg.KFqdNjQ3',
            display: 'Thompson, Alex',
        },
        date: '2026-08-26T09:35:52Z',
        author: [
            {
                reference: 'Practitioner/eAYn0L9MH8AhrQlcK6tjP0g3',
            },
        ],
        content: [
            {
                attachment: {
                    contentType: 'text/plain',
                    data: encodeBase64(JSON.stringify(qrResponse.data)),
                },
            },
        ],
        context: {
            encounter: [
                {
                    reference: 'Encounter/eXm-8WhEQFJx3sX-yhsPneQ3',
                },
            ],
        },
    };
    return service<DocumentReference>({
        baseURL: epicConfig.fhirBaseUrl,
        url: '/DocumentReference',
        method: 'POST',
        headers: { Authorization: `Bearer ${epicToken}` },
        data: documentReference,
    });
}
