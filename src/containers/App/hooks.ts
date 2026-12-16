import { useEffect, useMemo, useState } from 'react';

import { axiosInstance, getToken } from '@beda.software/emr/services';

import { clientSharedUserInitService } from 'src/populateUserInfoSharedState';
import { auCloudBuild } from 'src/services/cloud';
import { AuthProvider, authProvidersConfig, getAuthProviderFromStorage } from 'src/services/auth';


export function useApp() {
    const [authProvider, setAuthProvider] = useState<AuthProvider | null>(
        () => (auCloudBuild ? AuthProvider.AuCoreAidbox : getAuthProviderFromStorage()),
    );
    const sharedUserInitService = useMemo(
        () => (authProvider ? clientSharedUserInitService[authProvider] : undefined),
        [authProvider],
    );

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
    }, []);

    return { sharedUserInitService, setAuthProvider };
}
