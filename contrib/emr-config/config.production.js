const aidboxUrl = import.meta.env.VITE_AU_CORE_AIDBOX_URL ?? 'https://aidbox.emr.cloud.beda.software';

let verifiedScriberToken;

const config = {
    clientId: 'au-core-web',
    authTokenPath: 'auth/token',
    authClientRedirectURL: `${window.location.origin}/auth-aidbox`,
    wearablesAccessConsentCodingSystem: 'https://fhir.emr.beda.software/CodeSystem/consent-subject',
    tier: 'production',
    baseURL: aidboxUrl,
    fhirBaseURL: `${aidboxUrl}/fhir`,
    sdcIdeUrl: 'https://sdc.beda.software',
    aiQuestionnaireBuilderUrl: null,
    sdcBackendUrl: null,
    webSentryDSN: null,
    mobileSentryDSN: null,
    jitsiMeetServer: null,
    wearablesDataStreamService: null,
    metriportIdentifierSystem: null,
    setVerifiedScriberToken(token) {
        verifiedScriberToken = token;
    },
    get aiAssistantServiceUrl() {
        if (
            !verifiedScriberToken ||
            localStorage.getItem('token') !== verifiedScriberToken ||
            localStorage.getItem('auth_provider') !== 'au-core-aidbox'
        ) {
            return null;
        }
        return import.meta.env.VITE_AU_CORE_SCRIBER_URL ?? 'https://scribe.cloud.beda.software';
    },
};

export default config;
