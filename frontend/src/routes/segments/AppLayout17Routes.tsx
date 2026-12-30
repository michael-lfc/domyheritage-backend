import { Route } from "react-router-dom";

import AppLayout17 from "../../layouts/AppLayout17";
import PropertyInformation from "../../pages/PropertyInformation/PropertyInformation";
import GovernancePolicyCenter from "../../pages/GovernancePolicyCenter/GovernancePolicyCenter";
import MembershipObligationsCompliance from "../../pages/MembershipObligationsCompliance/MembershipObligationsCompliance";
import SecureConversationDetail from "../../pages/SecureConversationDetail/SecureConversationDetail";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout17 />}>

                <Route
                  path="/governance-policy-center"
                  element={<GovernancePolicyCenter />}
                />
                <Route path="/terms" element={<GovernancePolicyCenter />} />
                <Route
                  path="/membership-obligations-compliance"
                  element={<MembershipObligationsCompliance />}
                />

                <Route
                  path="/property-information"
                  element={<PropertyInformation />}
                />

                <Route
                  path="/secure-conversation-detail"
                  element={<SecureConversationDetail />}
                />

              </Route>
    </>
  );
}
