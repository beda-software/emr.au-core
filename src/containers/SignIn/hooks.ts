import { useCallback, useEffect, useMemo, useState } from 'react';

import {
    getAuthorizeUrl,
    OAuthState,
    setAuthClientRedirectURL,
    setAuthTokenURLpath,
    removeToken,
    resetInstanceToken,
} from '@beda.software/emr/services';
import { authProvidersConfig } from './authProvidersConfig';
import { AuthProvider, getAuthProviderFromStorage, saveAuthProviderToStorage } from 'src/services/auth';
import { setBaseUrl, setClientId, setFhirBaseUrl } from 'src/services/storage';

export interface SignInProps {
    originPathName?: string;
    onSwitchService?: (authProvider: AuthProvider) => void;
}

export function useSignIn(props: SignInProps) {
    const [activeAuthProvider, setAuthProvider] = useState<AuthProvider>(AuthProvider.AuCoreAidbox);
    const providerConfig = useMemo(() => authProvidersConfig[activeAuthProvider], [activeAuthProvider]);
    const authClientConfig = providerConfig.client;

    useEffect(() => {
        if (getAuthProviderFromStorage() !== activeAuthProvider) {
            removeToken();
            resetInstanceToken();
        }
        setBaseUrl(providerConfig.baseUrl);
        setFhirBaseUrl(providerConfig.fhirBaseUrl);
        setClientId(authClientConfig.clientId);
        setAuthClientRedirectURL(authClientConfig.redirectURL);
        setAuthTokenURLpath(authClientConfig.tokenPath);
        saveAuthProviderToStorage(activeAuthProvider);
        if (props.onSwitchService) {
            props.onSwitchService(activeAuthProvider);
        }
    }, [props, authClientConfig, providerConfig, activeAuthProvider]);

    const authorize = useCallback(() => {
        const { signIn } = providerConfig;

        if (signIn.type === 'mock-token') {
            window.localStorage.setItem('token', signIn.token);
            window.location.href = signIn.redirectPath ?? '/patients';
            return;
        }

        if (signIn.type === 'presaved-token') {
            window.localStorage.setItem('token', localStorage['presavedToken']);
            window.location.href = signIn.redirectPath ?? '/patients';
            return;
        }

        const authState: OAuthState | undefined = props.originPathName ? { nextUrl: props.originPathName } : undefined;

        window.location.href = getAuthorizeUrl({
            baseUrl: providerConfig.baseUrl,
            authPath: authClientConfig.authPath,
            params: new URLSearchParams({
                client_id: authClientConfig.clientId,
                response_type: authClientConfig.responseType,
                redirect_uri: authClientConfig.redirectURL,
                ...(authClientConfig.scope ? { scope: authClientConfig.scope.join(' ') } : {}),
            }),
            state: authState,
        });
    }, [props.originPathName, authClientConfig, providerConfig]);

    return { activeAuthProvider, authorize, setAuthProvider, authClientConfig };
}
