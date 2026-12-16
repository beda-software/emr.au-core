import { Navigate, Route } from 'react-router-dom';

import {
    Auth as ImplicitGrantAuth,
    EMR,
    GPQI,
    HealthcareServiceList,
    PractitionerDetails,
    PractitionerList,
} from '@beda.software/emr/containers';
import { ClinicalContext } from '@beda.software/fhir-questionnaire';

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

export function App() {
    const { sharedUserInitService, setAuthProvider } = useApp();
    const context = [
        { name: "gpccmppractitionerrole", resource: { resourceType: "PractitionerRole" } as any }
    ]

    return (
        <ClinicalContext context={context}>
            <EMR
                authenticatedRoutes={
                    <>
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
                    </>
                }
                anonymousRoutes={
                    <>
                        <Route path="/signin" element={<SignIn onSwitchService={setAuthProvider} />} />
                        <Route path="/auth" element={<Navigate to="/signin" replace />} />
                        <Route path="/auth-aidbox" element={<ImplicitGrantAuth />} />
                    </>
                }
                populateUserInfoSharedState={sharedUserInitService}
                menuLayout={menuLayout}
                footer={<AppFooter />}
            />
        </ClinicalContext>
    );
}
