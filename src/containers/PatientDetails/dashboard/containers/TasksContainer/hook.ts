import { Bundle, Patient, Questionnaire, Task } from 'fhir/r4b';

import { getFHIRResources } from '@beda.software/emr/services';
import { extractBundleResources, useService } from '@beda.software/fhir-react';
import { isFailure, mapSuccess, success } from '@beda.software/remote-data';

import { taskQuestionnaireCanonical } from 'src/containers/PatientDetails/resourceDataGetters';

export function useTasksCard(patient: Patient) {
    const [response, manager] = useService(async () => {
        const tasksResponse = await getFHIRResources<Task>('Task', {
            patient: patient.id!,
            code: 'http://hl7.org/fhir/uv/sdc/CodeSystem/temp|complete-questionnaire',
            _sort: '-authored-on',
            _count: 7,
        });
        if (isFailure(tasksResponse)) {
            return tasksResponse;
        }
        const taskBundle = tasksResponse.data;
        const tasks = extractBundleResources(taskBundle).Task;
        const canonicals = Array.from(
            new Set(tasks.map(taskQuestionnaireCanonical).filter((c): c is string => !!c)),
        );
        const questionnairesResponse = canonicals.length
            ? await getFHIRResources<Questionnaire>('Questionnaire', { url: canonicals.join(',') })
            : success<Bundle<Questionnaire>>({ resourceType: 'Bundle', type: 'searchset' });
        return mapSuccess(questionnairesResponse, (questionnaireBundle) => {
            const titleByUrl: Record<string, string> = {};
            for (const questionnaire of extractBundleResources(questionnaireBundle).Questionnaire) {
                if (questionnaire.url) {
                    titleByUrl[questionnaire.url] = questionnaire.title ?? questionnaire.name ?? questionnaire.url;
                }
            }
            return { tasks, taskBundle, titleByUrl };
        });
    }, [patient.id]);

    return { response, manager };
}
