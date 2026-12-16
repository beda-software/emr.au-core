import config from '@beda.software/emr-config';

export const auCloudBuild = config.tier === 'production';

export function auQuestionnaireId(id: string) {
    return auCloudBuild ? `au-core-${id}` : id;
}
