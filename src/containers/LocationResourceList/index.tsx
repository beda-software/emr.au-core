import { t, Trans } from '@lingui/macro';
import { Location } from 'fhir/r4b';
import _ from 'lodash';

import { SearchBarColumnType } from '@beda.software/emr/dist/components/SearchBar/types';
import { ResourceListPage } from '@beda.software/emr/uberComponents';

export function LocationResourceList() {
    return (
        <ResourceListPage<Location>
            headerTitle={t`Locations`}
            resourceType="Location"
            getTableColumns={() => [
                {
                    title: <Trans>Name</Trans>,
                    dataIndex: 'name',
                    key: 'name',
                    render: (_text, { resource }) => {
                        return resource.name;
                    },
                    width: 300,
                },
                {
                    title: <Trans>Type</Trans>,
                    dataIndex: 'type',
                    key: 'type',
                    render: (_text, { resource }) => {
                        return (resource.type || []).map((type) => type.text ?? type.coding?.[0]?.display).join(', ');
                    },
                    width: 100,
                },
                {
                    title: <Trans>Contacts</Trans>,
                    dataIndex: 'contacts',
                    key: 'contacts',
                    render: (_text, { resource }) =>
                        resource.telecom?.map((contact) => {
                            if (!contact.value) {
                                return null;
                            }

                            return <div key={contact.id}>{`${contact.system}: ${contact.value}`}</div>;
                        }),
                    width: 250,
                },
                {
                    title: <Trans>Address</Trans>,
                    dataIndex: 'address',
                    key: 'address',
                    render: (_text, { resource }) => {
                        const address = resource.address;
                        if (!address) {
                            return null;
                        }

                        return (
                            <div
                                key={address?.id}
                            >{`${address?.type ? _.upperFirst(address.type) + ': ' : ''}${(address?.line || []).join(', ')}, ${address?.city}, ${address?.state} ${address?.postalCode}`}</div>
                        );
                    },
                    width: 250,
                },
            ]}
            // AU Core Location searches: name (SHALL), address, address-city, address-state, address-postalcode
            getFilters={() => [
                {
                    id: 'name',
                    searchParam: 'name',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Name`,
                    placement: ['search-bar'],
                },
                {
                    id: 'address',
                    searchParam: 'address',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Address`,
                    placement: ['search-bar'],
                },
                {
                    id: 'address-city',
                    searchParam: 'address-city',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`City`,
                    placement: ['search-bar'],
                },
                {
                    id: 'address-state',
                    searchParam: 'address-state',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`State`,
                    placement: ['search-bar'],
                },
                {
                    id: 'address-postalcode',
                    searchParam: 'address-postalcode',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Postcode`,
                    placement: ['search-bar'],
                },
            ]}
        ></ResourceListPage>
    );
}
