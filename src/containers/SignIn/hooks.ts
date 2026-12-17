import { useCallback, useState } from 'react';

import {
    getAuthorizeUrl,
    setAuthClientRedirectURL,
    setAuthTokenURLpath,
    setToken,
} from '@beda.software/emr/services';

import {
    AuthProvider,
    authProvidersConfig,
    clearAuthTokens,
    type ProviderOAuthState,
    saveAuthProviderToStorage,
} from 'src/services/auth';
import { setBaseUrl, setClientId, setFhirBaseUrl } from 'src/services/storage';

export interface SignInProps {
    originPathName?: string;
}

export function useSignIn(props: SignInProps) {
    const [activeAuthProvider, setActiveAuthProvider] = useState(AuthProvider.AuCoreAidbox);
    const [presavedToken, setPresavedToken] = useState('');
    const providerConfig = authProvidersConfig[activeAuthProvider];
    const authClientConfig = providerConfig.client;

    const setAuthProvider = useCallback((provider: AuthProvider) => {
        setActiveAuthProvider(provider);
        setPresavedToken('');
    }, []);

    const authorize = useCallback(() => {
        const { signIn } = providerConfig;
        if (signIn.type === 'presaved-token' && !presavedToken.trim()) {
            return;
        }

        clearAuthTokens();
        setBaseUrl(providerConfig.baseUrl);
        setFhirBaseUrl(providerConfig.fhirBaseUrl);
        setClientId(authClientConfig.clientId);
        setAuthClientRedirectURL(authClientConfig.redirectURL);
        setAuthTokenURLpath(authClientConfig.tokenPath);
        saveAuthProviderToStorage(activeAuthProvider);

        if (signIn.type === 'mock-token' || signIn.type === 'presaved-token') {
            setToken(signIn.type === 'mock-token' ? signIn.token : presavedToken.trim());
            window.location.href = signIn.redirectPath ?? '/patients';
            return;
        }

        const authState: ProviderOAuthState = {
            authProvider: activeAuthProvider,
            nextUrl: props.originPathName,
        };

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
    }, [activeAuthProvider, props.originPathName, authClientConfig, providerConfig, presavedToken]);

    return { activeAuthProvider, authorize, setAuthProvider, authClientConfig, presavedToken, setPresavedToken };
}
