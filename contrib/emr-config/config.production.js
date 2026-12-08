import { resourceIdAliases } from './resource-aliases.js';

const config = {
    clientId: window.localStorage.getItem('ClientId') || 'au-core-web',
    authTokenPath: window.localStorage.getItem('auth_token_path') || 'auth/token',
    authClientRedirectURL: window.localStorage.getItem('auth_client_redirect_url') || 'https://emr.au-core.cloud.beda.software/auth-aidbox',

    wearablesAccessConsentCodingSystem: 'https://fhir.emr.beda.software/CodeSystem/consent-subject',

    tier: 'production',
    baseURL: window.localStorage.getItem('baseURL') || 'https://aidbox.emr.cloud.beda.software',
    fhirBaseURL: window.localStorage.getItem('fhirBaseURL') || 'https://aidbox.emr.cloud.beda.software/fhir',
    sdcIdeUrl: 'https://sdc.beda.software',
    aiQuestionnaireBuilderUrl: 'https://builder.emr.beda.software',

    sdcBackendUrl: null,
    webSentryDSN: null,
    mobileSentryDSN: null,
    jitsiMeetServer: null,
    wearablesDataStreamService: null,
    metriportIdentifierSystem: null,
    get resourceIdAliases() {
        return window.localStorage.getItem('auth_provider') === 'au-core-aidbox' ? resourceIdAliases : undefined;
    },
    get aiAssistantServiceUrl() {
        const sharedProvider = window.localStorage.getItem('auth_provider') === 'au-core-aidbox';
        const sharedBackend = window.localStorage.getItem('baseURL') === 'https://aidbox.emr.cloud.beda.software';
        return sharedProvider && sharedBackend && window.localStorage.getItem('token')
            ? 'https://scribe.cloud.beda.software'
            : null;
    },
};

export { config as default };
