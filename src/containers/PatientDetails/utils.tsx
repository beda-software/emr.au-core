import {
    AlertOutlined,
    CarryOutOutlined,
    CheckOutlined,
    ExceptionOutlined,
    ExperimentOutlined,
    FileSearchOutlined,
    HeartOutlined,
    MedicineBoxOutlined,
    ShoppingOutlined,
    SnippetsOutlined,
    SubnodeOutlined,
    UsergroupAddOutlined,
} from '@ant-design/icons';
import { t } from '@lingui/macro';
import { Button, notification } from 'antd';
import {
    AllergyIntolerance,
    Bundle,
    Composition,
    Condition,
    DiagnosticReport,
    DocumentReference,
    Immunization,
    MedicationDispense,
    MedicationRequest,
    MedicationStatement,
    Observation,
    Patient,
    Practitioner,
    Procedure,
    RelatedPerson,
    Resource,
    Task,
} from 'fhir/r4b';
import { v4 as uuid4 } from 'uuid';

import type { OverviewCard } from '@beda.software/emr/dist/containers/PatientDetails/PatientOverviewDynamic/components/StandardCard/types';
import {generateUploadUrl, uploadFileWithXHR} from '@beda.software/emr/dist/services/file-upload'
import { createFHIRResource } from '@beda.software/emr/services';
import { formatHumanDateTime } from '@beda.software/emr/utils';
import { isSuccess } from '@beda.software/remote-data';

import {
    allergyDate,
    allergyName,
    clinicalStatusSummary,
    conditionDate,
    conditionName,
    drCategory,
    drDate,
    drName,
    drResults,
    drStatus,
    immunizationDate,
    immunizationVaccine,
    makeRenderer,
    mdDate,
    mdName,
    mdQuantity,
    mdStatus,
    mrDosage,
    mrName,
    mrReason,
    mrStatus,
    msDate,
    msDosage,
    msMedication,
    observationDate,
    observationName,
    observationValue,
    procedureDate,
    procedureTitle,
    rpName,
    rpRelationShip,
    taskDate,
    taskQuestionnaire,
    taskStatus,
} from './resourceDataGetters';
import { AvailableResourceTypesStr, DashboardRT, MapResourceConfigType, UberListRT } from './types';


export function getResourceConfigData<T extends Resource, RCM extends 'uberList' | 'dashboard'>(
    key: AvailableResourceTypesStr,
    renderColumnMode: RCM,
): typeof renderColumnMode extends 'uberList' ? UberListRT<T> : DashboardRT<T> {
    const mapResourceConfigs: MapResourceConfigType = {
        AllergyIntolerance: {
            title: 'Allergies',
            icon: <ExperimentOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(allergyName, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(allergyDate, renderColumnMode),
                    width: 120,
                },
                {
                    title: `Status`,
                    key: 'status',
                    render: makeRenderer<AllergyIntolerance, RCM>(clinicalStatusSummary, renderColumnMode),
                    width: 160,
                },
            ],
        },
        Condition: {
            title: 'Conditions',
            icon: <AlertOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(conditionName, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(conditionDate, renderColumnMode),
                    width: 120,
                },
                {
                    title: `Status`,
                    key: 'status',
                    render: makeRenderer<Condition, RCM>(clinicalStatusSummary, renderColumnMode),
                    width: 160,
                },
            ],
        },
        Observation: {
            title: 'Observations',
            icon: <HeartOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(observationName, renderColumnMode),
                    width: 200,
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(observationDate, renderColumnMode),
                },
                {
                    title: `Value`,
                    key: 'value',
                    render: makeRenderer(observationValue, renderColumnMode),
                },
            ],
        },
        Immunization: {
            title: 'Immunizations',
            icon: <MedicineBoxOutlined />,
            columns: [
                {
                    title: `Vaccine`,
                    key: 'vaccine',
                    render: makeRenderer(immunizationVaccine, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(immunizationDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        MedicationStatement: {
            title: 'Medications',
            icon: <CheckOutlined />,
            columns: [
                {
                    title: `Medication`,
                    key: 'medication',
                    render: makeRenderer(msMedication, renderColumnMode),
                },
                {
                    title: 'Dosage',
                    key: 'dosage',
                    render: makeRenderer(msDosage, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(msDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        Procedure: {
            title: 'Procedures',
            icon: <SubnodeOutlined />,
            columns: [
                {
                    title: `Title`,
                    key: 'title',
                    render: makeRenderer(procedureTitle, renderColumnMode),
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(procedureDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        RelatedPerson: {
            title: 'Related Persons',
            icon: <UsergroupAddOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(rpName, renderColumnMode),
                },
                {
                    title: `Relationship`,
                    key: 'relationship',
                    render: makeRenderer(rpRelationShip, renderColumnMode),
                    width: 120,
                },
            ],
        },
        MedicationRequest: {
            title: 'Medication Requests',
            icon: <ExceptionOutlined />,
            columns: [
                {
                    title: 'Name',
                    key: 'name',
                    render: makeRenderer(mrName, renderColumnMode),
                },
                {
                    title: 'Reason',
                    key: 'reason',
                    render: makeRenderer(mrReason, renderColumnMode),
                },
                {
                    title: 'Dosage',
                    key: 'date',
                    render: makeRenderer(mrDosage, renderColumnMode),
                    width: 200,
                },
                {
                    title: 'Status',
                    key: 'status',
                    render: makeRenderer(mrStatus, renderColumnMode),
                },
            ],
        },
        Task: {
            title: 'Tasks',
            icon: <CarryOutOutlined />,
            columns: [
                {
                    title: 'Questionnaire',
                    key: 'questionnaire',
                    render: makeRenderer(taskQuestionnaire, renderColumnMode),
                },
                {
                    title: 'Status',
                    key: 'status',
                    render: makeRenderer(taskStatus, renderColumnMode),
                    width: 120,
                },
                {
                    title: 'Date',
                    key: 'date',
                    render: makeRenderer(taskDate, renderColumnMode),
                    width: 180,
                },
            ],
        },
        DiagnosticReport: {
            title: 'Diagnostic Reports',
            icon: <FileSearchOutlined />,
            columns: [
                {
                    title: `Name`,
                    key: 'name',
                    render: makeRenderer(drName, renderColumnMode),
                },
                {
                    title: `Category`,
                    key: 'category',
                    render: makeRenderer(drCategory, renderColumnMode),
                },
                {
                    title: `Results`,
                    key: 'results',
                    render: makeRenderer(drResults, renderColumnMode),
                },
                {
                    title: `Status`,
                    key: 'status',
                    render: makeRenderer(drStatus, renderColumnMode),
                    width: 100,
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(drDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
        MedicationDispense: {
            title: 'Medication Dispenses',
            icon: <ShoppingOutlined />,
            columns: [
                {
                    title: `Medication`,
                    key: 'medication',
                    render: makeRenderer(mdName, renderColumnMode),
                },
                {
                    title: `Quantity`,
                    key: 'quantity',
                    render: makeRenderer(mdQuantity, renderColumnMode),
                    width: 120,
                },
                {
                    title: `Status`,
                    key: 'status',
                    render: makeRenderer(mdStatus, renderColumnMode),
                    width: 100,
                },
                {
                    title: `Date`,
                    key: 'date',
                    render: makeRenderer(mdDate, renderColumnMode),
                    width: 120,
                },
            ],
        },
    };

    return mapResourceConfigs[key] as any;
}

function prepareResource<T extends Resource>(
    resources: T[],
    bundle: Bundle<T>,
    key: AvailableResourceTypesStr,
): OverviewCard<T> {
    const { title, columns, icon } = getResourceConfigData(key, 'dashboard');

    return {
        title: title,
        key: key,
        icon: icon,
        data: resources,
        total: bundle.total ?? 0,
        getKey: (r) => r.id!,
        // dashboard renderers built by makeRenderer accept the bundle as a second argument
        columns: columns.map((column) => ({
            ...column,
            render: (r: T) => (column.render as (r: T, b: Bundle<T>) => React.ReactNode)(r, bundle),
        })),
    };
}

export const prepareAllergies = (
    r: AllergyIntolerance[],
    bundle: Bundle<AllergyIntolerance>,
): OverviewCard<AllergyIntolerance> => prepareResource<AllergyIntolerance>(r, bundle, 'AllergyIntolerance');
export const prepareConditions = (r: Condition[], bundle: Bundle<Condition>): OverviewCard<Condition> =>
    prepareResource(r, bundle, 'Condition');
export const prepareObservations = (r: Observation[], bundle: Bundle<Observation>): OverviewCard<Observation> =>
    prepareResource(r, bundle, 'Observation');
export const prepareImmunizations = (r: Immunization[], bundle: Bundle<Immunization>): OverviewCard<Immunization> =>
    prepareResource(r, bundle, 'Immunization');
export const prepareMedicationStatements = (
    r: MedicationStatement[],
    bundle: Bundle<MedicationStatement>,
): OverviewCard<MedicationStatement> => prepareResource(r, bundle, 'MedicationStatement');
export const prepareProcedures = (r: Procedure[], bundle: Bundle<Procedure>): OverviewCard<Procedure> =>
    prepareResource(r, bundle, 'Procedure');
export const prepareRelatedPersons = (r: RelatedPerson[], bundle: Bundle<RelatedPerson>): OverviewCard<RelatedPerson> =>
    prepareResource(r, bundle, 'RelatedPerson');
export const prepareDiagnosticReports = (
    r: DiagnosticReport[],
    bundle: Bundle<DiagnosticReport>,
): OverviewCard<DiagnosticReport> => prepareResource(r, bundle, 'DiagnosticReport');
export const prepareMedicationDispenses = (
    r: MedicationDispense[],
    bundle: Bundle<MedicationDispense>,
): OverviewCard<MedicationDispense> => prepareResource(r, bundle, 'MedicationDispense');
export const prepareMedicationRequests = (
    r: MedicationRequest[],
    bundle: Bundle<MedicationRequest>,
): OverviewCard<MedicationRequest> => prepareResource(r, bundle, 'MedicationRequest');
export const prepareTasks = (r: Task[], bundle: Bundle<Task>): OverviewCard<Task> =>
    prepareResource(r, bundle, 'Task');

function getUuid(map: Map<string, string>, key: string) {
    if (!map.has(key)) {
        map.set(key, crypto.randomUUID());
    }
    return map.get(key);
}

const AU_PS_COMPOSITION_PROFILE = 'http://hl7.org.au/fhir/ps/StructureDefinition/au-ps-composition';
const AU_PS_BUNDLE_PROFILE = 'http://hl7.org.au/fhir/ps/StructureDefinition/au-ps-bundle';
const IPS_BUNDLE_PROFILE = 'http://hl7.org/fhir/uv/ips/StructureDefinition/Bundle-uv-ips';

function collectSectionReferences(sections: Composition['section']): string[] {
    return (sections ?? []).flatMap((section) => [
        ...(section.entry ?? []).map((entry) => entry.reference).filter((ref): ref is string => !!ref),
        ...collectSectionReferences(section.section),
    ]);
}

function collectNestedReferences(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.flatMap(collectNestedReferences);
    }
    if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, v]) =>
            key === 'reference' && typeof v === 'string' ? [v] : collectNestedReferences(v),
        );
    }

    return [];
}

// Builds a FHIR document Bundle for one Composition: the Composition first, then its subject,
// authors and section entries, all taken from the card's search bundle (which also holds the
// resources of the patient's other Compositions, so only the referenced ones are kept).
export function prepareIPSBundle(composition: Composition, relatedResourcesBundle: Bundle): Bundle {
    const uuidStorage = new Map<string, string>();
    const resourcesByReference = new Map<string, Resource>();
    for (const entry of relatedResourcesBundle.entry ?? []) {
        if (entry.resource?.id) {
            resourcesByReference.set(`${entry.resource.resourceType}/${entry.resource.id}`, entry.resource);
        }
    }
    const references = [
        composition.subject?.reference,
        ...(composition.author ?? []).map((author) => author.reference),
        ...collectSectionReferences(composition.section),
    ].filter((ref): ref is string => !!ref);
    // follow references from the included resources too (e.g. a MedicationStatement's Medication), as long as
    // the target is in the search bundle
    const included = new Map<string, Resource>();
    const queue = [...references];
    while (queue.length > 0) {
        const reference = queue.shift()!;
        const resource = resourcesByReference.get(reference);
        if (!resource || included.has(reference)) {
            continue;
        }
        included.set(reference, resource);
        queue.push(...collectNestedReferences(resource));
    }
    const referencedResources = [...included.values()];
    const isAuPS = composition.meta?.profile?.includes(AU_PS_COMPOSITION_PROFILE) ?? false;
    for (const resource of [composition, ...referencedResources]) {
        getUuid(uuidStorage, `${resource.resourceType}/${resource.id}`);
    }

    return {
        resourceType: 'Bundle',
        type: 'document',
        meta: {
            profile: [isAuPS ? AU_PS_BUNDLE_PROFILE : IPS_BUNDLE_PROFILE],
        },
        identifier: {
            system: 'urn:ietf:rfc:3986',
            value: `urn:uuid:${uuid4()}`,
        },
        timestamp: new Date().toISOString(),
        entry: [composition, ...referencedResources].map((resource) => ({
            fullUrl: `urn:uuid:${getUuid(uuidStorage, `${resource.resourceType}/${resource.id}`)}`,
            resource: assign_urn_uuid_to_references(uuidStorage, resource),
        })),
    };
}

export function prepareComposition(
    resources: Composition[],
    bundle: Bundle<
        | Composition
        | Patient
        | Condition
        | AllergyIntolerance
        | MedicationStatement
        | Immunization
        | Procedure
        | Practitioner
    >,
): OverviewCard<Composition> {
    return {
        title: 'Composition',
        key: 'composition',
        icon: <SnippetsOutlined />,
        data: resources,
        total: bundle.total ?? 0,
        getKey: (r) => r.id!,
        columns: [
            {
                title: 'Title',
                key: 'title',
                render: (resource) => {
                    return resource.title;
                },
            },
            {
                title: t`Date`,
                key: 'date',
                render: (resource) => formatHumanDateTime(resource.date),
            },
            {
                title: 'Action',
                key: 'share',
                render: (resource) => {
                    return (<>
                        <Button
                            type="link"
                            onClick={() => {
                                const ipsBundle = prepareIPSBundle(resource, bundle);
                                navigator.clipboard.writeText(JSON.stringify(ipsBundle, null, 2));
                                notification.success({
                                    message: t`Bundle is copied to clipboard`,
                                });
                            }}
                        >Copy</Button>
                            <Button
                                type="link"
                                onClick={async () => {
                                    const ipsBundle = prepareIPSBundle(resource, bundle);
                                    await saveBundle(resource, ipsBundle);
                                    notification.success({
                                        message: t`Bundle saved as DocumentReference`,
                                    });
                                }}
                            >Persist</Button>
                    </>);
                },
            },
        ],
    };
}

async function saveBundle(composition: Composition, bundle: Bundle){
    const response = await generateUploadUrl("bundle.json")
    console.log(response)
    if (!isSuccess(response)) {
        return;
    }
    const upload = new Promise<void>((resolve, reject) => {
        uploadFileWithXHR(
            {
                file: new Blob([JSON.stringify(bundle)], { type: 'application/json' }),
                onProgress: () => {},
                onSuccess: () => resolve(),
                onError: (error) => reject(error),
            },
            response.data.uploadUrl,
        );
    });
    await upload;
    const drResp = createFHIRResource<DocumentReference>({
        resourceType: 'DocumentReference',
        docStatus: "final",
        status: "current",
        subject: composition.subject,
        content: [
            {
                attachment: {
                    url: response.data.filename,
                    title: composition.title,
                    contentType: "application/fhir+json"
                }
            }
        ],
        type: composition.type,
        date: composition.date,
    });
    console.log(drResp);
}

export function assign_urn_uuid_to_references(uuidStorage: Map<string, string>, obj: any): any {
    if (obj === null || obj === undefined) {
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.map((item) => assign_urn_uuid_to_references(uuidStorage, item));
    }
    if (typeof obj === 'object') {
        const result: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj)) {
            if (key === 'reference' && typeof value === 'string') {
                // only references to resources in the document become its urn:uuid fullUrls; contained (#id) and
                // other references stay as they are rather than pointing at a fullUrl that isn't in the Bundle
                const uuid = uuidStorage.get(value);
                result[key] = uuid ? `urn:uuid:${uuid}` : value;
            } else {
                result[key] = assign_urn_uuid_to_references(uuidStorage, value);
            }
        }
        return result;
    }
    return obj;
}
