import config from '@beda.software/emr-config/config';

import { auCloudBuild, sharedAidboxUrl } from 'src/services/cloud';

export enum AuthProvider {
    AuCoreAidbox = 'au-core-aidbox',
    ErequestingAidbox = 'e-requesting-aidbox',
    ErequestingSparked = 'e-requesting-sparked',
    ErequestingCallistemon = 'e-requesting-callistemon',
    SmartOnFhirAidbox = 'smart-on-fhir-aidbox',
    SparkedHAPI = 'sparked-hapi',
    BP = 'best-practice',
    IRIS = 'isris',
    MediRecords = 'medirecords',
    HaloConnect = 'halo-connect',
    MedtechGlobal = 'medtech-global',
    Sparked = 'sparked',
    DigitalHealth = 'digital-health',
    Epic = 'epic',
    OrionHealth = 'orion-health',
    EpicEU = 'epic-eu',
    MeditechEU = 'meditech-eu',
    Nuvyta = 'Nuvyta',
    fhirworks = 'fhirworks',
    elitemx = 'elitemx',
    HL7AUReference = 'hl7-au-reference',
    OracleHIE = 'oracle-hie',
    HealthIntersectionsIPS = 'health-intersections-ips',
    PatientPortalHAPI = 'patient-portal-hapi',
    OracleDDFS = 'oracle-ddfs',
}

export interface SharedCredentials {
    accountDetails: SharedAccountDetails[];
    commonPassword?: string;
}

export interface SharedAccountDetails {
    login: string;
    accountDescription: string;
    password?: string;
}

export interface AuthClientConfigParams {
    clientId: string;
    authPath: string;
    tokenPath: string;
    responseType: 'code' | 'token';
    redirectURL: string;
    grantType: 'implicit' | 'authorization_code' | 'client_credentials';
    scope?: string[];
    tabTitle: string;
    message: string;
    sharedCredentials?: SharedCredentials;
    // a null value drops a default header (e.g. Cache-Control when the server's CORS preflight doesn't allow it)
    headers?: { [key in string]: string | null };
    // a fixed Authorization header (e.g. Basic auth) sent on every request to this server, in place of a token
    authorization?: string;
    // search parameters this server rejects; they are removed from every request to it
    unsupportedSearchParams?: string[];
}

export type SignInStrategy =
    | { type: 'oauth' }
    // anonymous: the server is open and rejects the placeholder token, so no Authorization header is sent
    | { type: 'mock-token'; token: string; redirectPath?: string; anonymous?: boolean }
    | { type: 'presaved-token'; redirectPath?: string };

export type UserInitStrategy =
    | { type: 'aidbox' }
    | { type: 'smile' }
    // skipRoleDetails: the server has no Practitioner/PractitionerRole endpoints (Patient Summary-only servers)
    | { type: 'mock'; practitionerId: string; skipRoleDetails?: boolean };

export interface AuthProviderConfig {
    baseUrl: string;
    fhirBaseUrl: string;
    client: AuthClientConfigParams;
    signIn: SignInStrategy;
    userInit: UserInitStrategy;
}

const aidboxSharedCredentials: SharedCredentials = {
    accountDetails: [
        {
            login: 'alderson-helene',
            accountDescription: 'Practitioner has access to related patients',
        },
    ],
    commonPassword: 'password',
};

const aidboxClientConfig = (tabTitle: string): AuthClientConfigParams => ({
    clientId: config.tier === 'production' ? 'web' : 'web-local',
    authPath: 'auth/authorize',
    tokenPath: 'auth/token',
    responseType: 'token',
    redirectURL: `${window.location.origin}/auth-aidbox`,
    grantType: 'implicit',
    tabTitle,
    message: 'On the next page, please, use one of the following credentials',
    sharedCredentials: aidboxSharedCredentials,
});

const smartOAuthClientConfig = (
    tabTitle: string,
    options: {
        clientId: string;
        redirectURL: string;
        message?: string;
        headers?: { [key in string]: string | null };
        tokenPath?: string;
        authorization?: string;
        unsupportedSearchParams?: string[];
    },
): AuthClientConfigParams => ({
    clientId: options.clientId,
    authPath: 'smart/oauth/authorize',
    tokenPath: options.tokenPath ?? 'smart/oauth/token',
    responseType: 'code',
    redirectURL: options.redirectURL,
    grantType: 'authorization_code',
    scope: ['openid', 'fhirUser'],
    tabTitle,
    message: options.message ?? 'No authorization required',
    ...(options.headers ? { headers: options.headers } : {}),
    ...(options.authorization ? { authorization: options.authorization } : {}),
    ...(options.unsupportedSearchParams ? { unsupportedSearchParams: options.unsupportedSearchParams } : {}),
});

// Oracle OCI DDFS (Connectathon 28): Basic auth with the shared connectathon login from the participant page
const ORACLE_DDFS_BASE_URL = 'https://mal24xi5qa245qztmtjqx24kpy.apigateway.ap-sydney-1.oci.customer-oci.com/ips';
const ORACLE_DDFS_AUTHORIZATION = `Basic ${btoa('connectathon:Llb6CAAq6Fb9zMo0')}`;

const MEDTECH_GLOBAL_MOCK_TOKEN =
    'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsIng1dCI6IjVPZjlQNUY5Z0NDd0NtRjJCT0hIeEREUS1EayIsImtpZCI6IjVPZjlQNUY5Z0NDd0NtRjJCT0hIeEREUS1EayJ9';

export const authProvidersConfig: { [key in AuthProvider]: AuthProviderConfig } = {
    [AuthProvider.AuCoreAidbox]: {
        baseUrl: auCloudBuild ? sharedAidboxUrl : 'https://aucore.aidbox.beda.software',
        fhirBaseUrl: auCloudBuild ? `${sharedAidboxUrl}/fhir` : 'https://aucore.aidbox.beda.software/fhir',
        client: auCloudBuild
            ? {
                  ...aidboxClientConfig(new URL(sharedAidboxUrl).hostname),
                  clientId: 'au-core-web',
                  message: 'Sign in with your AU Core account',
                  sharedCredentials: undefined,
              }
            : aidboxClientConfig('aucore.aidbox.beda.software'),
        signIn: { type: 'oauth' },
        userInit: { type: 'aidbox' },
    },
    [AuthProvider.ErequestingAidbox]: {
        baseUrl: 'https://erequesting.aidbox.beda.software',
        fhirBaseUrl: 'https://erequesting.aidbox.beda.software/fhir',
        client: aidboxClientConfig('erequesting.aidbox.beda.software'),
        signIn: { type: 'oauth' },
        userInit: { type: 'aidbox' },
    },
    [AuthProvider.ErequestingSparked]: {
        baseUrl: 'https://smile.sparked-fhir.com/ereq',
        fhirBaseUrl: 'https://smile.sparked-fhir.com/ereq/fhir/DEFAULT',
        client: {
            clientId: 'beda-emr',
            authPath: 'smartauth/oauth/authorize',
            tokenPath: 'smartauth/oauth/token',
            responseType: 'code',
            redirectURL: `${window.location.origin}/auth`,
            grantType: 'authorization_code',
            tabTitle: 'smile.sparked-fhir.com/ereq',
            message: 'Please contact https://github.com/aehrc/sparked-fhir-server-configuration for credentials',
        },
        signIn: { type: 'oauth' },
        userInit: { type: 'smile' },
    },
    [AuthProvider.ErequestingCallistemon]: {
        baseUrl: 'https://server.callistemon.site/fhir',
        fhirBaseUrl: 'https://server.callistemon.site/fhir',
        client: {
            clientId: 'callistemon',
            authPath: 'smart/oauth/authorize',
            tokenPath: 'smart/oauth/token',
            responseType: 'code',
            redirectURL: `${window.location.origin}/callistemon-auth`,
            grantType: 'authorization_code',
            scope: ['openid', 'fhirUser'],
            tabTitle: 'eRequesting Callistemon (HAPI server)',
            message: 'No authorization required',
        },
        signIn: { type: 'mock-token', token: 'token' },
        userInit: { type: 'mock', practitionerId: '1153' },
    },
    [AuthProvider.SmartOnFhirAidbox]: {
        baseUrl: 'https://smartonfhir.aidbox.beda.software',
        fhirBaseUrl: 'https://smartonfhir.aidbox.beda.software/fhir',
        client: aidboxClientConfig('smartonfhir.aidbox.beda.software'),
        signIn: { type: 'oauth' },
        userInit: { type: 'aidbox' },
    },
    [AuthProvider.SparkedHAPI]: {
        baseUrl: 'https://fhir.hl7.org.au/aucore',
        fhirBaseUrl: 'https://fhir.hl7.org.au/aucore/fhir/DEFAULT',
        client: {
            clientId: 'beda-emr',
            authPath: 'smart/oauth/authorize',
            tokenPath: 'smart/oauth/token',
            responseType: 'code',
            redirectURL: `${window.location.origin}/auth`,
            grantType: 'authorization_code',
            scope: ['openid', 'fhirUser'],
            tabTitle: 'fhir.hl7.org.au/aucore',
            message: 'Please contact Heath Frankel for credentials',
        },
        signIn: { type: 'oauth' },
        userInit: { type: 'smile' },
    },
    // Connectathon 28 (Dec 2026): open endpoint, AU Core + AU PS, Patient/[id]/$summary
    [AuthProvider.BP]: {
        baseUrl: 'https://smart.ddnsking.com/api/local/r4/fhir',
        fhirBaseUrl: 'https://smart.ddnsking.com/api/local/r4/fhir',
        client: smartOAuthClientConfig('Bp Software', {
            clientId: 'bp',
            redirectURL: `${window.location.origin}/bp-auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true },
        userInit: { type: 'mock', practitionerId: '15000000-0020-0000-0000-98a3489d6ffc' },
    },
    [AuthProvider.IRIS]: {
        baseUrl: 'https://fhirserver.intersystems.com.au/csp/fhir/r4',
        fhirBaseUrl: 'https://fhirserver.intersystems.com.au/csp/fhir/r4',
        client: smartOAuthClientConfig('Intersystems', {
            clientId: 'iris',
            redirectURL: `${window.location.origin}/isir-auth`,
        }),
        signIn: { type: 'mock-token', token: 'september_connectathon_2025' },
        userInit: { type: 'mock', practitionerId: 'cardy-igist' },
    },
    [AuthProvider.MediRecords]: {
        baseUrl: 'https://api-v1.test.medirecords.com/fhir/v1',
        fhirBaseUrl: 'https://api-v1.test.medirecords.com/fhir/v1',
        client: smartOAuthClientConfig('Medirecords', {
            clientId: 'mr',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'JOsWSrXQauWP6rC7dnexWfNtGH0' },
        userInit: { type: 'mock', practitionerId: 'b82b3842-ba16-4b01-8c24-7b0deee9b660' },
    },
    [AuthProvider.HaloConnect]: {
        baseUrl: 'https://api.stage.haloconnect.io/integrator/sites/63255e8a-d04a-42a6-8c75-90aa880ad94e/fhir/R4/',
        fhirBaseUrl: 'https://api.stage.haloconnect.io/integrator/sites/63255e8a-d04a-42a6-8c75-90aa880ad94e/fhir/R4/',
        client: smartOAuthClientConfig('Halo Connect', {
            clientId: 'halo-connect',
            redirectURL: `${window.location.origin}`,
            headers: {
                'Ocp-Apim-Subscription-Key': '923b7ac4add44b02be0e93d3303e55e1',
            },
        }),
        signIn: { type: 'mock-token', token: 'token' },
        userInit: { type: 'mock', practitionerId: 'pr-1' },
    },
    [AuthProvider.MedtechGlobal]: {
        baseUrl: 'https://alexapiuat.medtechglobal.com/FHIR',
        fhirBaseUrl: 'https://alexapiuat.medtechglobal.com/FHIR',
        client: smartOAuthClientConfig('Medtech Global', {
            clientId: 'meditech-global',
            redirectURL: `${window.location.origin}/auth`,
            tokenPath: 'https://login.microsoftonline.com/8a024e99-aba3-4b25-b875-28b0c0ca6096/oauth2/v2.0/token',
        }),
        signIn: { type: 'mock-token', token: MEDTECH_GLOBAL_MOCK_TOKEN },
        userInit: { type: 'mock', practitionerId: 'pr-1' },
    },
    [AuthProvider.Sparked]: {
        baseUrl: 'https://smile.sparked-fhir.com/aucore/fhir/DEFAULT/',
        fhirBaseUrl: 'https://smile.sparked-fhir.com/aucore/fhir/DEFAULT/',
        client: smartOAuthClientConfig('Sparked', {
            clientId: 'sparked',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true },
        userInit: { type: 'mock', practitionerId: 'leishman-leesa' },
    },
    [AuthProvider.DigitalHealth]: {
        baseUrl: 'https://sit.healthconnect.digitalhealth.gov.au/adha/hcd-api-router/api/v1/fhir/',
        fhirBaseUrl: 'https://sit.healthconnect.digitalhealth.gov.au/adha/hcd-api-router/api/v1/fhir/',
        client: smartOAuthClientConfig('Health Connect', {
            clientId: 'digital-health',
            redirectURL: `${window.location.origin}/auth`,
            headers: {
                'X-Request-ID': '75d4eef6-060a-4385-8ebf-c9e27b08db3c',
            },
        }),
        signIn: { type: 'mock-token', token: 'token', redirectPath: '/practitioners' },
        userInit: { type: 'mock', practitionerId: 'example-healthconnect-practitioner-1' },
    },
    [AuthProvider.Epic]: {
        // Reached through the dev server's /epic proxy (vite.config.ts): the server has no CORS; works with `yarn start` only
        baseUrl: `${window.location.origin}/epic/`,
        fhirBaseUrl: `${window.location.origin}/epic/`,
        client: smartOAuthClientConfig('Epic', {
            clientId: 'epic',
            redirectURL: `${window.location.origin}/auth`,
            message: 'Paste the Bearer token from the Epic row of the participant list',
        }),
        // the pasted token passes through the /epic proxy.
        // /patients/epic opens Freddie FHIR: Epic ids have dots, which the dev server 404s on a full page load, so the
        // other test patients are opened from his page
        signIn: { type: 'presaved-token', redirectPath: '/patients/epic' },
        userInit: { type: 'mock', practitionerId: 'e-.Lo31-.yLLfMmz0ylcV7A3', skipRoleDetails: true },
    },
    [AuthProvider.OrionHealth]: {
        baseUrl: 'https://interop-gateway.odl.io/fhir/4.0/',
        fhirBaseUrl: 'https://interop-gateway.odl.io/fhir/4.0/',
        client: smartOAuthClientConfig('Orion Health', {
            clientId: 'orion-health',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', redirectPath: '/patients/GE3DQMRZHE4UAU2ZKNPUC' },
        userInit: { type: 'mock', practitionerId: 'orion-health', skipRoleDetails: true },
    },
    [AuthProvider.EpicEU]: {
        baseUrl: 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
        fhirBaseUrl: 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
        client: {
            clientId: 'EPIC-EU',
            authPath: '',
            tokenPath: '',
            responseType: 'code',
            redirectURL: '',
            grantType: 'authorization_code',
            message: 'Provide your token here',
            tabTitle: 'EPIC EU',
        },
        signIn: { type: 'presaved-token' },
        userInit: { type: 'mock', practitionerId: 'epic-eu' },
    },
    [AuthProvider.MeditechEU]: {
        baseUrl: 'https://dev-mtx-interop.meditech.com/',
        fhirBaseUrl: 'https://dev-mtx-interop.meditech.com/v2/uscore/STU6',
        client: {
            clientId: 'ips-testing@d390d8d8fcea406798ca241c6ffaf79e',
            authPath: '',
            tokenPath: '/oauth/token',
            responseType: 'code',
            redirectURL: '',
            grantType: 'client_credentials',
            message: 'Provide your token here',
            tabTitle: 'Meditech EU',
        },
        signIn: { type: 'presaved-token' },
        userInit: { type: 'mock', practitionerId: 'meditech-eu' },
    },
    [AuthProvider.Nuvyta]: {
        baseUrl: 'https://identity.global.nuvyta.cloud/',
        fhirBaseUrl: 'https://test.demo.global.nuvyta.cloud/fhir/fhir',
        client: {
            clientId: 'fhir-api.client',
            authPath: '',
            tokenPath: '/realms/demo/protocol/openid-connect/token',
            responseType: 'code',
            redirectURL: '',
            grantType: 'authorization_code',
            message: 'Provide your token here',
            tabTitle: 'Nuvyta',
        },
        signIn: { type: 'presaved-token' },
        userInit: { type: 'mock', practitionerId: 'nuvyta' },
    },
    [AuthProvider.fhirworks]: {
        baseUrl: 'https://api.fhirworks.com.au/',
        fhirBaseUrl: 'https://api.fhirworks.com.au/fhir',
        client: smartOAuthClientConfig('Fhir works', {
            clientId: 'fhirworks',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', redirectPath: '/patients' },
        userInit: { type: 'mock', practitionerId: '1465' },
    },
    [AuthProvider.elitemx]: {
        baseUrl: 'https://happy-holmes-senior-intent.trycloudflare.com',
        fhirBaseUrl: 'https://happy-holmes-senior-intent.trycloudflare.com/fhir/R4',
        client: smartOAuthClientConfig('Elite Mx', {
            clientId: 'fhirworks',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', redirectPath: '/patients' },
        userInit: { type: 'mock', practitionerId: 'f398d65d-2123-4485-b88f-1219eab596a4' },
    },
    // Connectathon 28 (Dec 2026) participant servers, all open (no auth)
    [AuthProvider.HL7AUReference]: {
        baseUrl: 'https://fhir.hl7.org.au/aucore/fhir/DEFAULT',
        fhirBaseUrl: 'https://fhir.hl7.org.au/aucore/fhir/DEFAULT',
        client: smartOAuthClientConfig('HL7 AU reference (AU Core 2.0.0, open)', {
            clientId: 'hl7-au-reference',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true },
        userInit: { type: 'mock', practitionerId: 'leishman-leesa' },
    },
    [AuthProvider.OracleHIE]: {
        baseUrl: 'https://sparked.hie.au.orademos.com',
        fhirBaseUrl: 'https://sparked.hie.au.orademos.com',
        client: smartOAuthClientConfig('Oracle HIE (AU PS)', {
            clientId: 'oracle-hie',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true, redirectPath: '/patients/0013403010' },
        userInit: { type: 'mock', practitionerId: 'oracle-hie', skipRoleDetails: true },
    },
    [AuthProvider.HealthIntersectionsIPS]: {
        baseUrl: 'https://www.healthintersections.com.au/ips/au-december',
        fhirBaseUrl: 'https://www.healthintersections.com.au/ips/au-december',
        client: smartOAuthClientConfig('Health Intersections IPS (AU PS)', {
            clientId: 'health-intersections',
            redirectURL: `${window.location.origin}/auth`,
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true },
        userInit: { type: 'mock', practitionerId: 'health-intersections', skipRoleDetails: true },
    },
    [AuthProvider.PatientPortalHAPI]: {
        baseUrl: 'https://fhir.panohonetech.duckdns.org/fhir',
        fhirBaseUrl: 'https://fhir.panohonetech.duckdns.org/fhir',
        client: smartOAuthClientConfig('Patient Portal HAPI (AU Core 2.0.0 + AU PS)', {
            clientId: 'patient-portal',
            redirectURL: `${window.location.origin}/auth`,
            message: 'Paste the Bearer token from the Patient Portal row of the participant list',
            headers: { 'Cache-Control': null },
        }),
        // requires a Bearer token (on the participant list), pasted at sign-in
        signIn: { type: 'presaved-token', redirectPath: '/patients/baratz-toni' },
        userInit: { type: 'mock', practitionerId: 'patient-portal', skipRoleDetails: true },
    },
    [AuthProvider.OracleDDFS]: {
        baseUrl: ORACLE_DDFS_BASE_URL,
        fhirBaseUrl: ORACLE_DDFS_BASE_URL,
        client: smartOAuthClientConfig('Oracle OCI DDFS (AU PS)', {
            clientId: 'oracle-ddfs',
            redirectURL: `${window.location.origin}/auth`,
            headers: { 'X-Connectathon-Client': 'Beda EMR' },
            authorization: ORACLE_DDFS_AUTHORIZATION,
            // DDFS rejects _sort, which the framework's patient list always sends
            unsupportedSearchParams: ['_sort'],
        }),
        signIn: { type: 'mock-token', token: 'token', anonymous: true },
        userInit: { type: 'mock', practitionerId: 'oracle-ddfs', skipRoleDetails: true },
    },
};
