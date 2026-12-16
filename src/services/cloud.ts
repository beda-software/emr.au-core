export const auCloudBuild = import.meta.env.MODE === 'au-cloud';
export const sharedAidboxUrl = import.meta.env.VITE_AU_CORE_AIDBOX_URL ?? 'https://aidbox.emr.cloud.beda.software';

export function auQuestionnaireId(id: string) {
    return auCloudBuild ? `au-core-${id}` : id;
}
