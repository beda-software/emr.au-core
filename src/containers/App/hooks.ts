import { useEffect, useMemo, useState } from 'react';

import { axiosInstance, getToken } from '@beda.software/emr/services';
import { failure, isSuccess } from '@beda.software/remote-data';

import { clientSharedUserInitService } from 'src/populateUserInfoSharedState';
import {
    AuthProvider,
    authProvidersConfig,
    clearAuthTokens,
    getAuthProviderFromStorage,
    matchesProviderConfig,
} from 'src/services/auth';


export function useApp() {
    const [authProvider] = useState(() => getAuthProviderFromStorage() ?? AuthProvider.AuCoreAidbox);
    const sharedUserInitService = useMemo(() => {
        const initialize = clientSharedUserInitService[authProvider];
        if (authProvider === AuthProvider.AuCoreAidbox) {
            return initialize;
        }

        return async () => {
            const token = getToken();
            if (getAuthProviderFromStorage() === authProvider && matchesProviderConfig(authProvider)) {
                try {
                    const response = await initialize();
                    if (isSuccess(response) && getToken() === token && getAuthProviderFromStorage() === authProvider) {
                        return response;
                    }
                } catch {
                    // Invalid legacy credentials can also fail by throwing during session initialization.
                }
            }

            if (getAuthProviderFromStorage() === authProvider && getToken() === token) {
                clearAuthTokens();
            }
            // The framework already returns to SignIn for a non-network session failure.
            return failure({ error: 'Unable to restore the selected provider session' });
        };
    }, [authProvider]);

    useEffect(() => {
        if (authProvider) {
            const provider = authProvidersConfig[authProvider];
            const { authorization, unsupportedSearchParams } = provider.client;
            if (authorization || unsupportedSearchParams?.length) {
                // an interceptor, not a default header: the anonymous sign-in clears the default Authorization
                axiosInstance.interceptors.request.use((request) => {
                    if (authorization) {
                        request.headers.Authorization = authorization;
                    }
                    for (const name of unsupportedSearchParams ?? []) {
                        if (request.params instanceof URLSearchParams) {
                            request.params.delete(name);
                        } else if (request.params) {
                            delete request.params[name];
                        }
                        if (request.url?.includes('?')) {
                            const [path, query] = request.url.split('?', 2);
                            const params = new URLSearchParams(query);
                            params.delete(name);
                            request.url = params.size ? `${path}?${params}` : path!;
                        }
                    }
                    return request;
                });
            }
            if (provider.client.headers){
                const defaultHeaders = axiosInstance.defaults.headers;
                axiosInstance.defaults.headers = {
                    ...defaultHeaders,
                    ...provider.client.headers,
                }
            }
        }

        const authProviderHeader = document.getElementById('auth-provider-info');
        if (authProviderHeader) {
            const token = getToken();
            if (!token) {
                authProviderHeader.style.display = 'none';
            }
        }
    }, [authProvider]);

    return { sharedUserInitService };
}
