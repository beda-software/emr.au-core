import { decodeJwt, JWTPayload } from 'jose';

import { InternalReference, Patient, Practitioner, User } from '@beda.software/aidbox-types';
import { aidboxPopulateUserInfoSharedState, fetchUserRoleDetails } from '@beda.software/emr/dist/containers/App/utils';
import { getIdToken, getToken, getUserInfo, resetInstanceToken } from '@beda.software/emr/services';
import {
    sharedAuthorizedPractitioner,
    sharedAuthorizedPractitionerRoles,
    sharedAuthorizedUser,
} from '@beda.software/emr/sharedState';
import config from '@beda.software/emr-config';
import { failure, isFailure, RemoteDataResult, success } from '@beda.software/remote-data';

import { AuthProvider, authProvidersConfig, getAuthProviderFromStorage } from 'src/services/auth';

async function populateAuClinician(): Promise<RemoteDataResult<User>> {
    config.setVerifiedScriberToken?.(undefined);
    const token = getToken();
    if (!token || getAuthProviderFromStorage() !== AuthProvider.AuCoreAidbox) {
        return failure({ error: 'Sign in through the AU Core Aidbox' });
    }

    const response = await getUserInfo();
    if (isFailure(response)) {
        return response;
    }

    const role = response.data.role?.find(
        (candidate) =>
            candidate.name === 'au-core-clinician' ||
            (response.data.id === 'alderson-helene' && candidate.name === 'practitioner'),
    );
    if (!role?.links?.practitioner?.id) {
        return failure({ error: 'This account does not have the AU Core clinician role' });
    }

    const user = { ...response.data, role: [{ ...role, name: 'practitioner' }] };
    await fetchUserRoleDetails(user);
    if (getToken() !== token) {
        return failure({ error: 'The AU Core session ended' });
    }

    sharedAuthorizedUser.setSharedState(user);
    config.setVerifiedScriberToken?.(token);
    return success(user);
}

export interface SmileIdTokenData extends JWTPayload {
    fhirUser: string; //e.g "null/Practitioner/<practitioner-id>"
}

const mockUserInfoSharedState =
    (practitionerId: string, anonymous = false, skipRoleDetails = false) =>
    async (): Promise<RemoteDataResult<User>> => {
        if (anonymous) {
            resetInstanceToken();
        }
        const user: User = {
            resourceType: 'User',
            id: 'user',
            fhirUser: {
                resourceType: 'Practitioner',
                id: practitionerId,
            },
            role: [
                {
                    resourceType: 'Role',
                    name: 'practitioner',
                    user: { resourceType: 'User', id: 'user' },
                    links: { practitioner: { resourceType: 'Practitioner', id: practitionerId } },
                },
            ],
        };
        sharedAuthorizedUser.setSharedState(user);

        if (skipRoleDetails) {
            sharedAuthorizedPractitioner.setSharedState({ resourceType: 'Practitioner', id: practitionerId });
            sharedAuthorizedPractitionerRoles.setSharedState([]);
        } else {
            await fetchUserRoleDetails(user);
        }

        return success(user);
    };

export async function smileUserInfoSharedState(): Promise<RemoteDataResult<User>> {
    const idToken = getIdToken();

    if (!idToken) {
        return failure({ error: 'id_token is not provided' });
    }

    const { fhirUser } = decodeJwt(idToken) as SmileIdTokenData;

    const fhirUserData = fhirUser.split('/').slice(-2);
    const fhirUserRef: InternalReference<Patient | Practitioner> = {
        resourceType: fhirUserData[0] as 'Practitioner' | 'Patient',
        id: fhirUserData[1],
    };

    const user: User = {
        resourceType: 'User',
        id: fhirUserRef.id,
        fhirUser: fhirUserRef,
        role: [
            {
                resourceType: 'Role',
                name: fhirUserRef.resourceType === 'Practitioner' ? 'practitioner' : 'patient',
                user: { resourceType: 'User', id: fhirUserRef.id },
                links: {
                    ...(fhirUserRef.resourceType === 'Practitioner'
                        ? { practitioner: { resourceType: fhirUserRef.resourceType, id: fhirUserRef.id } }
                        : { patient: { resourceType: fhirUserRef.resourceType, id: fhirUserRef.id } }),
                },
            },
        ],
    };
    sharedAuthorizedUser.setSharedState(user);
    await fetchUserRoleDetails(user);

    return success(user);
}

export type SharedUserInitCallback = () => Promise<RemoteDataResult<User>>;

function resolveUserInitService(providerConfig: (typeof authProvidersConfig)[AuthProvider]): SharedUserInitCallback {
    const { userInit, signIn } = providerConfig;
    switch (userInit.type) {
        case 'aidbox':
            return aidboxPopulateUserInfoSharedState;
        case 'smile':
            return smileUserInfoSharedState;
        case 'mock':
            return mockUserInfoSharedState(
                userInit.practitionerId,
                signIn.type === 'mock-token' && signIn.anonymous === true,
                userInit.skipRoleDetails === true,
            );
    }
}

export const clientSharedUserInitService: { [key in AuthProvider]: SharedUserInitCallback } = Object.fromEntries(
    Object.entries(authProvidersConfig).map(([provider, providerConfig]) => [
        provider,
        provider === AuthProvider.AuCoreAidbox ? populateAuClinician : resolveUserInitService(providerConfig),
    ]),
) as { [key in AuthProvider]: SharedUserInitCallback };
