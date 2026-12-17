import { t } from '@lingui/macro';
import { useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { Spinner } from '@beda.software/emr/components';
import {
    exchangeAuthorizationCodeForToken,
    parseOAuthState,
    setIdToken,
    setRefreshToken,
    setToken,
} from '@beda.software/emr/services';
import { RenderRemoteData, useService } from '@beda.software/fhir-react';
import { failure, isFailure, success } from '@beda.software/remote-data';

import {
    authProvidersConfig,
    getAuthProviderFromStorage,
    matchesProviderConfig,
    type ProviderOAuthState,
} from 'src/services/auth';

async function completeAuthCallback(responseType: 'code' | 'token', params: URLSearchParams) {
    const state = parseOAuthState(params.get('state') ?? undefined) as Partial<ProviderOAuthState>;
    const authProvider = getAuthProviderFromStorage();
    if (!authProvider || state?.authProvider !== authProvider || !matchesProviderConfig(authProvider)) {
        return failure({ message: 'The sign-in attempt does not match the selected provider.' });
    }

    const provider = authProvidersConfig[authProvider];
    if (provider.signIn.type !== 'oauth' || provider.client.responseType !== responseType) {
        return failure({ message: 'The sign-in callback does not match the selected provider.' });
    }

    if (responseType === 'code') {
        const code = params.get('code');
        if (!code) {
            return failure({ message: 'Authorization code is not provided.' });
        }

        const response = await exchangeAuthorizationCodeForToken(code);
        if (isFailure(response)) {
            return response;
        }

        // A different sign-in may have started while the token exchange was in progress.
        if (getAuthProviderFromStorage() !== authProvider) {
            return failure({ message: 'The selected provider has changed.' });
        }

        const { access_token, id_token, refresh_token } = response.data;
        if (id_token) {
            setIdToken(id_token);
        }
        if (refresh_token) {
            setRefreshToken(refresh_token);
        }
        setToken(access_token);
    } else {
        const token = params.get('access_token');
        if (!token) {
            return failure({ message: 'Access token is not provided.' });
        }
        setToken(token);
    }

    window.location.href = state.nextUrl ?? '/';
    return success(null);
}

export function AuthCallback({ responseType }: { responseType: 'code' | 'token' }) {
    const location = useLocation();
    const attempt = useRef<ReturnType<typeof completeAuthCallback>>();
    const [response] = useService(() => {
        const params = new URLSearchParams(responseType === 'code' ? location.search : location.hash.slice(1));
        // Code grants are single-use, including when StrictMode runs the effect twice.
        return (attempt.current ??= completeAuthCallback(responseType, params));
    });

    return (
        <>
            <RenderRemoteData remoteData={response} renderLoading={Spinner}>
                {() => <></>}
            </RenderRemoteData>
            {isFailure(response) ? <Link to="/signin">{t`Back to SignIn`}</Link> : null}
        </>
    );
}
