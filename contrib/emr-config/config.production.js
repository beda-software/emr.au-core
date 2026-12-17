const aidboxUrl = import.meta.env.VITE_AU_CORE_AIDBOX_URL ?? 'https://aidbox.emr.cloud.beda.software';
const authProvider = localStorage.getItem('auth_provider');
const isLegacyProvider = authProvider && authProvider !== 'au-core-aidbox';

let verifiedScriberToken;

const config = {
    clientId: isLegacyProvider ? localStorage.getItem('ClientId') ?? '' : 'au-core-web',
    authTokenPath: isLegacyProvider ? localStorage.getItem('auth_token_path') ?? '' : 'auth/token',
    authClientRedirectURL: isLegacyProvider
        ? localStorage.getItem('auth_client_redirect_url') ?? ''
        : `${window.location.origin}/auth-aidbox`,
    wearablesAccessConsentCodingSystem: 'https://fhir.emr.beda.software/CodeSystem/consent-subject',
    tier: 'production',
    baseURL: isLegacyProvider ? localStorage.getItem('baseURL') ?? '' : aidboxUrl,
    fhirBaseURL: isLegacyProvider ? localStorage.getItem('fhirBaseURL') ?? '' : `${aidboxUrl}/fhir`,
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
