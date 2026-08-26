import { init, RequestService } from '@beda.software/remote-data';

const TELSTRA_FHIR_BASE_URL = 'https://hz-demo.au.hz.npd.telstrahealth.com/smile/repository/fhir';
const TELSTRA_FHIR_USERNAME = 'connectathon-api-user';
const TELSTRA_FHIR_PASSWORD = 'iXiqNWG2LPZm4*xV@@GyGcz';

const { axiosInstance: telstraAxiosInstance, service: telstraService } = init(TELSTRA_FHIR_BASE_URL);

telstraAxiosInstance.defaults.headers.Authorization = `Basic ${btoa(
    `${TELSTRA_FHIR_USERNAME}:${TELSTRA_FHIR_PASSWORD}`,
)}`;
telstraAxiosInstance.defaults.headers.Accept = 'application/fhir+json';

export const telstraRequestService: RequestService = telstraService;
