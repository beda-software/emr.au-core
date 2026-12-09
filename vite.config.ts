import { createRequire } from 'module';
import * as path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url);

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
    server: {
        host: '0.0.0.0',
        port: command === 'build' ? 5000 : 3000,
        proxy: {
            // Epic's connectathon server sends no CORS headers; the Bearer token pasted at sign-in passes through
            '/epic': {
                target: 'https://connectathon-au.epic.com/Interconnect-connectathon-au/api/FHIR/R4',
                changeOrigin: true,
                // Epic rejects status:not, which fhir-react's inactiveMapping adds to every Observation search
                rewrite: (path) =>
                    path
                        .replace(/^\/epic/, '')
                        .replace(/([?&])status(%3A|:)not=[^&]*&?/, '$1')
                        .replace(/[?&]$/, ''),
            },
            // Oracle OCI DDFS (Connectathon 28) sends no CORS headers and needs Basic auth, so the dev server
            // forwards /ddfs to it and adds the credentials. Start with DDFS_PASSWORD=<password from Confluence>.
            '/ddfs': {
                target: 'https://mal24xi5qa245qztmtjqx24kpy.apigateway.ap-sydney-1.oci.customer-oci.com/ips',
                changeOrigin: true,
                // DDFS rejects _sort, which the framework's patient list always sends
                rewrite: (path) =>
                    path
                        .replace(/^\/ddfs/, '')
                        .replace(/([?&])_sort=[^&]*&?/, '$1')
                        .replace(/[?&]$/, ''),
                headers: {
                    'X-Connectathon-Client': 'Beda EMR',
                    ...(process.env.DDFS_PASSWORD
                        ? {
                              Authorization: `Basic ${Buffer.from(`connectathon:${process.env.DDFS_PASSWORD}`).toString('base64')}`,
                          }
                        : {}),
                },
            },
        },
    },
    plugins: [
        react({
            babel: {
                plugins: [
                    'macros',
                    [
                        'babel-plugin-styled-components',
                        {
                            displayName: true,
                            fileName: false,
                        },
                    ],
                ],
            },
        }),
    ],
    resolve: {
        alias: [
            { find: 'src', replacement: path.resolve(__dirname, './src/') },
        ],
    },
    define: {
        'process.env': {},
        __APP_VERSION__: JSON.stringify(require('./package.json').version),
    },
    build: {
        outDir: path.resolve(__dirname, 'build'),
        commonjsOptions: {
            defaultIsModuleExports(id) {
                try {
                    const module = require(id);
                    if (module?.default) {
                        return false;
                    }
                    return 'auto';
                } catch (error) {
                    return 'auto';
                }
            },
            transformMixedEsModules: true,
        },
    },
}));
