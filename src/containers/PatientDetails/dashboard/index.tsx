import { Patient } from 'fhir/r4b';

import type { Dashboard, DashboardInstance, WidgetInfo } from '@beda.software/emr/dist/components/Dashboard/types';
import { StandardCardContainerFabric } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/containers/StandardCardContainerFabric/index';
import config from '@beda.software/emr-config';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

import { DocRrefContainer } from './containers/DocRefContainer';
import { SummaryContainer } from './containers/SummaryContainer';
import { TasksContainer } from './containers/TasksContainer';
import {
    prepareAllergies,
    prepareComposition,
    prepareConditions,
    prepareDiagnosticReports,
    prepareMedicationDispenses,
    prepareImmunizations,
    prepareMedicationRequests,
    prepareMedicationStatements,
    prepareObservations,
    prepareProcedures,
    prepareRelatedPersons,
} from '../utils';

// Patient Summary-only servers: they don't support the per-resource AU Core searches the standard cards use
const summaryOnlyProviders = [
    AuthProvider.OrionHealth,
    AuthProvider.OracleHIE,
    AuthProvider.HealthIntersectionsIPS,
    AuthProvider.OracleDDFS,
    AuthProvider.PatientPortalHAPI, // its token only allows Patient reads and $summary; resource searches get 403
];
const summaryProviders = [
    AuthProvider.BP,
    AuthProvider.HaloConnect,
    AuthProvider.MedtechGlobal,
    AuthProvider.MediRecords,
    AuthProvider.Sparked,
    AuthProvider.DigitalHealth,
    AuthProvider.Epic,
];
const isProvider = (providers: AuthProvider[]) =>
    providers.some((provider) => config.baseURL === authProvidersConfig[provider].baseUrl);

const patientDashboardConfig: DashboardInstance = {
    top:
        isProvider(summaryOnlyProviders)
            ? [
                  {
                      widget: SummaryContainer,
                  },
              ]
            : [
                  ...(config.baseURL === authProvidersConfig[AuthProvider.AuCoreAidbox].baseUrl
                      ? [
                            {
                                widget: DocRrefContainer,
                            },
                            {
                                widget: TasksContainer,
                            },
                        ]
                      : []),
                  ...(isProvider(summaryProviders)
                      ? [
                            {
                                widget: SummaryContainer,
                            },
                        ]
                      : []),
                  ...(config.baseURL === authProvidersConfig[AuthProvider.AuCoreAidbox].baseUrl
                      ? Array.of<WidgetInfo>({
                            widget: StandardCardContainerFabric(prepareComposition),
                            query: {
                                resourceType: 'Composition',
                                search: (patient: Patient) => ({
                                    subject: patient.id,
                                    _sort: '-date',
                                    _count: 10,
                                    _include: [
                                        'Composition:subject:Patient',
                                        'Composition:entry',
                                        'Composition:author:Practitioner',
                                    ],
                                }),
                            },
                        })
                      : []),
                  {
                      query: {
                          resourceType: 'AllergyIntolerance',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareAllergies),
                  },
                  {
                      query: {
                          resourceType: 'Condition',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareConditions),
                  },
                  {
                      query: {
                          resourceType: 'Observation',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                              // Epic requires a category on Observation searches
                              ...(isProvider([AuthProvider.Epic]) ? { category: 'vital-signs,laboratory' } : {}),
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareObservations),
                  },
                  {
                      query: {
                          resourceType: 'Immunization',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareImmunizations),
                  },
                  {
                      query: {
                          resourceType: 'MedicationStatement',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                              _include: 'MedicationStatement:medication',
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareMedicationStatements),
                  },
                  {
                      query: {
                          resourceType: 'MedicationRequest',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                              _include: 'MedicationRequest:medication',
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareMedicationRequests),
                  },
                  {
                      query: {
                          resourceType: 'Procedure',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareProcedures),
                  },
                  // AU Core DiagnosticReport and MedicationDispense cards, Sparked only for now
                  ...(config.baseURL === authProvidersConfig[AuthProvider.Sparked].baseUrl
                      ? Array.of<WidgetInfo>(
                            {
                                query: {
                                    resourceType: 'DiagnosticReport',
                                    search: (patient: Patient) => ({
                                        patient: patient.id,
                                        _count: 7,
                                    }),
                                },
                                widget: StandardCardContainerFabric(prepareDiagnosticReports),
                            },
                            {
                                query: {
                                    resourceType: 'MedicationDispense',
                                    search: (patient: Patient) => ({
                                        patient: patient.id,
                                        _count: 7,
                                        _include: 'MedicationDispense:medication',
                                    }),
                                },
                                widget: StandardCardContainerFabric(prepareMedicationDispenses),
                            },
                        )
                      : []),
                  {
                      query: {
                          resourceType: 'RelatedPerson',
                          search: (patient: Patient) => ({
                              patient: patient.id,
                              _count: 7,
                          }),
                      },
                      widget: StandardCardContainerFabric(prepareRelatedPersons),
                  },
              ],
    left: [],
    right: [],
    bottom: [],
};

export const dashboard: Dashboard = {
    default: patientDashboardConfig,
};
