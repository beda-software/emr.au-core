import { Patient } from 'fhir/r4b';

import { findFHIRResource, service } from '@beda.software/emr/services';
import { failure, isFailure, isSuccess, RemoteDataResult, success } from '@beda.software/remote-data';

import { IHI_IDENTIFIER_SYSTEM } from './constants';

export function getTelstraPatientIhi(patient: Patient) {
    return patient.identifier?.find((identifier) => identifier.system === IHI_IDENTIFIER_SYSTEM)?.value;
}

export interface ImportPatientResult {
    patient: Patient;
    alreadyExisted: boolean;
}

export async function importPatientToAidbox(
    telstraPatient: Patient,
): Promise<RemoteDataResult<ImportPatientResult>> {
    const ihi = getTelstraPatientIhi(telstraPatient);

    if (!ihi) {
        return failure('Patient has no IHI identifier');
    }

    const identifierSearchParam = `${IHI_IDENTIFIER_SYSTEM}|${ihi}`;

    const existingPatientResponse = await findFHIRResource<Patient>('Patient', { identifier: identifierSearchParam });
    if (isSuccess(existingPatientResponse)) {
        return success({ patient: existingPatientResponse.data, alreadyExisted: true });
    }
    if (isFailure(existingPatientResponse) && existingPatientResponse.error?.error !== 'no_resources_found') {
        return existingPatientResponse;
    }

    const newPatient: Patient = { ...telstraPatient, resourceType: 'Patient' };
    delete newPatient.id;
    delete newPatient.meta;

    const createResponse = await service<Patient>({
        method: 'POST',
        url: '/Patient',
        data: newPatient,
        headers: {
            'If-None-Exist': `identifier=${identifierSearchParam}`,
        },
    });
    if (isFailure(createResponse)) {
        return createResponse;
    }

    return success({ patient: createResponse.data, alreadyExisted: false });
}
