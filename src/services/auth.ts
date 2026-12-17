import { type OAuthState, removeToken } from '@beda.software/emr/services';
import config from '@beda.software/emr-config';

import { AuthProvider, authProvidersConfig } from 'src/containers/SignIn/authProvidersConfig';

export {
    AuthProvider,
    authProvidersConfig,
    type AuthClientConfigParams,
    type AuthProviderConfig,
    type SharedAccountDetails,
    type SharedCredentials,
    type SignInStrategy,
    type UserInitStrategy,
} from 'src/containers/SignIn/authProvidersConfig';

export function saveAuthProviderToStorage(value: AuthProvider) {
    window.localStorage.setItem('auth_provider', value);
}

export function getAuthProviderFromStorage() {
    const authProvider = window.localStorage.getItem('auth_provider');

    if (authProvider && Object.values(AuthProvider).includes(authProvider as AuthProvider)) {
        return authProvider as AuthProvider;
    }

    return null;
}

export interface ProviderOAuthState extends OAuthState {
    authProvider: AuthProvider;
}

export function clearAuthTokens() {
    removeToken();
    localStorage.removeItem('id_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('presavedToken');
}

export function matchesProviderConfig(authProvider: AuthProvider) {
    const { baseUrl, fhirBaseUrl, client, signIn } = authProvidersConfig[authProvider];
    return (
        config.baseURL === baseUrl &&
        config.fhirBaseURL === fhirBaseUrl &&
        config.clientId === client.clientId &&
        (signIn.type !== 'oauth' ||
            (config.authTokenPath === client.tokenPath && config.authClientRedirectURL === client.redirectURL))
    );
}
