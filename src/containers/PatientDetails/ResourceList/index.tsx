import { Resource } from "fhir/r4b";
import { useParams } from 'react-router-dom';

import { ResourceListPageContent } from '@beda.software/emr/dist/uberComponents/ResourceListPageContent/index';

import { resourceFilters } from './filters';
import { AvailableResourceTypesStr } from '../types';
import { getResourceConfigData } from '../utils';


// AU Core lists _include=<Type>:medication for these searches; renderers resolve the Medication from the bundle
const includeMedication: Partial<Record<AvailableResourceTypesStr, string>> = {
    MedicationStatement: 'MedicationStatement:medication',
    MedicationRequest: 'MedicationRequest:medication',
    MedicationDispense: 'MedicationDispense:medication',
};

export function ResourceList() {
    const params = useParams();
    const resourceType = params?.resourceType as AvailableResourceTypesStr
    const patientId = params?.id || ''
    const { columns } = getResourceConfigData(resourceType, 'uberList')

    return (
        <ResourceListPageContent<Resource>
            // remount per type so filter state from another resource type is not carried over
            key={resourceType}
            resourceType={resourceType}
            getFilters={() => resourceFilters[resourceType] ?? []}
            searchParams={{ patient: patientId, ...(includeMedication[resourceType] ? { _include: includeMedication[resourceType] } : {}) }}
            getTableColumns={() => columns}
        />
    );
};
