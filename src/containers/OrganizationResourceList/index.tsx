import { t, Trans } from '@lingui/macro';
import { Organization } from 'fhir/r4b';
import _ from 'lodash';

import { SearchBarColumnType } from '@beda.software/emr/dist/components/SearchBar/types';
import { ResourceListPage } from '@beda.software/emr/uberComponents';

export function OrganizationResourceList() {
    return (
        <ResourceListPage<Organization>
            headerTitle={t`Organizations`}
            resourceType="Organization"
            getTableColumns={() => [
                {
                    title: <Trans>Name</Trans>,
                    dataIndex: 'name',
                    key: 'name',
                    render: (_text, { resource }) => resource.name,
                    width: 300,
                },
                {
                    title: <Trans>Active</Trans>,
                    dataIndex: 'active',
                    key: 'active',
                    render: (_text, { resource }) => (resource.active === undefined ? '' : resource.active ? 'Yes' : 'No'),
                    width: 50,
                },
                {
                    title: <Trans>Contacts</Trans>,
                    dataIndex: 'contacts',
                    key: 'contacts',
                    render: (_text, { resource }) =>
                        resource.telecom?.map((contact) => (
                            <div key={contact.id}>{`${contact.system}: ${contact.value}`}</div>
                        )),
                    width: 250,
                },
                {
                    title: <Trans>Addresses</Trans>,
                    dataIndex: 'addresses',
                    key: 'addresses',
                    render: (_text, { resource }) =>
                        resource.address?.map((address) => (
                            <div
                                key={address.id}
                            >{`${address.type ? _.upperFirst(address.type) + ': ' : ''}${(address.line || []).join(', ')}, ${address.city}, ${address.state} ${address.postalCode}`}</div>
                        )),
                    width: 250,
                },
            ]}
            // AU Core Organization searches: name and identifier (SHALL), address
            getFilters={() => [
                {
                    id: 'name',
                    searchParam: 'name',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Name`,
                    placement: ['search-bar'],
                },
                {
                    id: 'identifier',
                    searchParam: 'identifier',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Identifier (system|value)`,
                    placement: ['search-bar'],
                },
                {
                    id: 'address',
                    searchParam: 'address',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Address`,
                    placement: ['search-bar'],
                },
            ]}
        ></ResourceListPage>
    );
}
