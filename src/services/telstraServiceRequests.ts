import { Bundle, Patient, ServiceRequest } from 'fhir/r4b';

import { serviceFetch } from '@beda.software/remote-data';

const TELSTRA_FHIR_BASE_URL = 'https://hz-demo.au.hz.npd.telstrahealth.com/smile/repository/fhir';
const TELSTRA_FHIR_USERNAME = 'connectathon-api-user';
const TELSTRA_FHIR_PASSWORD = 'iXiqNWG2LPZm4*xV@@GyGcz';

export function getTelstraServiceRequests() {
    const url = new URL(`${TELSTRA_FHIR_BASE_URL}/ServiceRequest`);
    url.searchParams.set('_include', 'ServiceRequest:subject');

    return serviceFetch<Bundle<ServiceRequest | Patient>>(url.toString(), {
        headers: {
            Authorization: `Basic ${btoa(`${TELSTRA_FHIR_USERNAME}:${TELSTRA_FHIR_PASSWORD}`)}`,
            Accept: 'application/fhir+json',
        },
    });
}
