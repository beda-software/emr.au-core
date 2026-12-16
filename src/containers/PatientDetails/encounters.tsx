import { PlusOutlined } from '@ant-design/icons';
import { t, Trans } from '@lingui/macro';
import { Encounter, Patient } from 'fhir/r4b';

import { SearchBarColumnType } from '@beda.software/emr/dist/components/SearchBar/types';
import { ResourceListPageContent } from '@beda.software/emr/dist/uberComponents/ResourceListPageContent/index';
import { formatPeriodDateTime } from '@beda.software/emr/dist/utils/index';
import { navigationAction, questionnaireAction } from '@beda.software/emr/uberComponents';
import config from '@beda.software/emr-config';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

import { auQuestionnaireId } from 'src/services/cloud';

export function PatientEncounter({ patient }: { patient: Patient }) {
    const isSparked = config.baseURL === authProvidersConfig[AuthProvider.Sparked].baseUrl;
    return (
        <ResourceListPageContent<Encounter>
            resourceType="Encounter"
            searchParams={{ patient: patient.id! }}
            getTableColumns={() => [
                {
                    title: 'Class',
                    dataIndex: 'class',
                    key: 'class',
                    render: (_text: any, { resource }) => resource.class.display ?? resource.class.code ?? 'N/A',
                },
                {
                    title: 'Provider',
                    dataIndex: 'provider',
                    key: 'provider',
                    render: (_text: any, { resource }) => resource.serviceProvider?.display ?? 'N/A',
                },
                {
                    title: 'Period',
                    dataIndex: 'period',
                    key: 'period',
                    width: 250,
                    render: (_text: any, { resource }) => formatPeriodDateTime(resource.period),
                },
                {
                    title: 'Status',
                    dataIndex: 'status',
                    key: 'status',
                    render: (_text: any, { resource }) => {
                        return resource.status;
                    },
                },
            ]}
            getFilters={() => [
                // _ilike is Aidbox-only full-text search
                ...(isSparked
                    ? []
                    : [
                          {
                              id: 'name',
                              searchParam: '_ilike',
                              type: SearchBarColumnType.STRING as const,
                              placeholder: t`Find encounter`,
                              placement: ['search-bar' as const, 'table' as const],
                          },
                      ]),
                // AU Core Encounter searches: patient+date (SHALL), patient+class, patient+status, patient+location
                {
                    id: 'date',
                    searchParam: 'date',
                    type: SearchBarColumnType.DATE,
                    placeholder: [t`Start date`, t`End date`],
                    placement: ['search-bar'],
                },
                {
                    id: 'class',
                    searchParam: 'class',
                    type: SearchBarColumnType.CHOICE,
                    placeholder: t`Choose class`,
                    options: ['AMB', 'EMER', 'IMP', 'ACUTE', 'NONAC', 'OBSENC', 'PRENC', 'SS', 'VR', 'HH', 'FLD'].map(
                        (code) => ({ value: { Coding: { code, display: code } } }),
                    ),
                    placement: ['table', 'search-bar'],
                },
                {
                    id: 'status',
                    searchParam: 'status',
                    type: SearchBarColumnType.CHOICE,
                    placeholder: t`Choose status`,
                    options: [
                        'planned',
                        'arrived',
                        'triaged',
                        'in-progress',
                        'onleave',
                        'finished',
                        'cancelled',
                        'entered-in-error',
                        'unknown',
                    ].map((code) => ({ value: { Coding: { code, display: code } } })),
                    placement: ['table', 'search-bar'],
                },
            ]}
            getRecordActions={(record) => [navigationAction('Open', `${record.resource.id}`)]}
            getHeaderActions={() => [
                questionnaireAction(<Trans>Create encounter</Trans>, auQuestionnaireId('encounter-create'), { icon: <PlusOutlined /> }),
            ]}
            getReportColumns={(bundle) => [
                {
                    title: t`Number of Encounters`,
                    value: bundle.total,
                },
            ]}
            defaultLaunchContext={[{"name": "Patient", resource: patient}]}
        />
    );
}
