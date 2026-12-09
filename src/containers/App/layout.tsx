import { t } from '@lingui/macro';

import { MenuLayoutValue } from '@beda.software/emr/dist/components/BaseLayout/Sidebar/SidebarTop/context';
import {
    DashboardIcon,
    OrganizationsIcon,
    PatientsIcon,
    PractitionersIcon,
    QuestionnairesIcon,
    ServicesIcon,
} from '@beda.software/emr/icons';
import { matchCurrentUserRole, Role } from '@beda.software/emr/utils';
import config from '@beda.software/emr-config';

import { AuthProvider, authProvidersConfig } from 'src/services/auth.ts';

export const EPIC_PATIENT_ID = 'evaqvKnQr72VaVg.KFqdNjQ3';
const ORION_HEALTH_PATIENT_ID = 'GE3DQMRZHE4UAU2ZKNPUC';
// Oracle HIE patient search needs both given and family names, so the menu opens a test patient (Toni Baratz)
const ORACLE_HIE_PATIENT_ID = '0013403010';

// a function, not a constant: t`` must run after the catalog is activated, or the menu shows raw message ids
const getDigitalHealthMenuItems = () => [
    { label: t`Services`, path: '/healthcare-services', icon: <ServicesIcon /> },
    { label: t`Practitioners`, path: '/practitioners', icon: <PractitionersIcon /> },
    { label: t`Organizations`, path: '/organizations', icon: <OrganizationsIcon /> },
    { label: t`Locations`, path: '/locations', icon: <OrganizationsIcon /> },
];

function getPatientsPath() {
    if (config.baseURL === authProvidersConfig[AuthProvider.Epic].baseUrl) {
        return `/patients/${EPIC_PATIENT_ID}`;
    }

    if (config.baseURL === authProvidersConfig[AuthProvider.OrionHealth].baseUrl) {
        return `/patients/${ORION_HEALTH_PATIENT_ID}`;
    }

    if (config.baseURL === authProvidersConfig[AuthProvider.OracleHIE].baseUrl) {
        return `/patients/${ORACLE_HIE_PATIENT_ID}`;
    }

    return '/patients';
}

function isDigitalHealth() {
    return config.baseURL === authProvidersConfig[AuthProvider.DigitalHealth].baseUrl;
}

function isSparked() {
    return config.baseURL === authProvidersConfig[AuthProvider.Sparked].baseUrl;
}

function isAuCoreAidbox() {
    return config.baseURL === authProvidersConfig[AuthProvider.AuCoreAidbox].baseUrl;
}

export const menuLayout: MenuLayoutValue = () => {
    if (isDigitalHealth()) {
        return matchCurrentUserRole({
            [Role.Admin]: () => getDigitalHealthMenuItems(),
            [Role.Practitioner]: () => getDigitalHealthMenuItems(),
            [Role.Patient]: () => [],
            [Role.Receptionist]: () => [],
        });
    }

    const patientsPath = getPatientsPath();
    const auCoreAidboxMenuItems = isAuCoreAidbox()
        ? [
              { label: t`Telstra Requests`, path: '/telstra-service-requests', icon: <ServicesIcon /> },
              { label: t`GP QI`, path: '/gp-qi', icon: <DashboardIcon /> },
          ]
        : [];
    // AU PS scenario 3.3: open a Patient Summary from an absolute or relative reference, on any server
    const patientSummaryMenuItem = { label: t`Open summary`, path: '/patient-summary', icon: <QuestionnairesIcon /> };
    // Sparked AU Core: the AU Core directory resources next to patients
    const sparkedMenuItems = isSparked() ? getDigitalHealthMenuItems() : [];

    return matchCurrentUserRole({
        [Role.Admin]: () => [
            { label: t`Patients`, path: patientsPath, icon: <PatientsIcon /> },
            ...auCoreAidboxMenuItems,
            ...sparkedMenuItems,
            patientSummaryMenuItem,
        ],
        [Role.Practitioner]: () => [
            { label: t`Patients`, path: patientsPath, icon: <PatientsIcon /> },
            ...auCoreAidboxMenuItems,
            ...sparkedMenuItems,
            patientSummaryMenuItem,
        ],
        [Role.Patient]: (patient) => [{ label: 'Me', path: `/patients/${patient.id}`, icon: <PatientsIcon /> }],
        [Role.Receptionist]: () => [],
    });
};
