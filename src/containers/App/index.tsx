import { Outlet, Route } from 'react-router-dom';

import {
    Auth as ImplicitGrantAuth,
    CodeGrantAuth,
    EMR,
    GPQI,
    HealthcareServiceList,
    PractitionerDetails,
    PractitionerList,
} from '@beda.software/emr/containers';
import { ClinicalContext } from '@beda.software/fhir-questionnaire';
import { sharedAuthorizedPractitionerRoles } from '@beda.software/emr/sharedState';

import { auCloudBuild } from 'src/services/cloud';

import { AppFooter } from './Footer';
import { useApp } from './hooks';
import { menuLayout } from './layout';
import { OpenSummaryPage } from '../AuPatientSummary/OpenSummaryPage';
import { LocationResourceList } from '../LocationResourceList';
import { OrganizationResourceList } from '../OrganizationResourceList';
import { PatientDetails } from '../PatientDetails';
import { EncounterPage } from '../PatientDetails/encounter';
import { PatientResourceList } from '../PatientResourceList';
import { SignIn } from '../SignIn';
import { TelstraServiceRequestList } from '../TelstraServiceRequestList';

function AuthenticatedClinicalContext() {
    const [practitionerRoles] = sharedAuthorizedPractitionerRoles.useSharedState();
    const practitionerRole = practitionerRoles?.find((role) => role.active !== false);
    const context = [
        {
            name: 'gpccmppractitionerrole',
            resource: (auCloudBuild && practitionerRole) || { resourceType: 'PractitionerRole' as const },
        },
    ];

    return (
        <ClinicalContext context={context}>
            <Outlet />
        </ClinicalContext>
    );
}

export function App() {
    const { sharedUserInitService, setAuthProvider } = useApp();

    return (
        <EMR
            authenticatedRoutes={
                <Route element={<AuthenticatedClinicalContext />}>
                    <Route path="/practitioners" element={<PractitionerList />} />
                    <Route path="/practitioners/:id/*" element={<PractitionerDetails />} />
                    <Route path="/healthcare-services" element={<HealthcareServiceList />} />
                    <Route path="/organizations" element={<OrganizationResourceList />} />
                    <Route path="/locations" element={<LocationResourceList />} />
                    <Route path="/patients" element={<PatientResourceList />} />
                    <Route path="/patients/:id/encounter/:encounter/*" element={<EncounterPage />} />
                    <Route path="/patients/:id/*" element={<PatientDetails />} />
                    <Route path="/gp-qi" element={<GPQI />} />
                    <Route path="/telstra-service-requests" element={<TelstraServiceRequestList />} />
                    <Route path="/patient-summary" element={<OpenSummaryPage />} />
                </Route>
            }
            anonymousRoutes={
                <>
                    <Route path="/signin" element={<SignIn onSwitchService={setAuthProvider} />} />
                    {!auCloudBuild && <Route path="/auth" element={<CodeGrantAuth />} />}
                    <Route path="/auth-aidbox" element={<ImplicitGrantAuth />} />
                </>
            }
            populateUserInfoSharedState={sharedUserInitService}
            menuLayout={menuLayout}
            footer={<AppFooter />}
        />
    );
}
