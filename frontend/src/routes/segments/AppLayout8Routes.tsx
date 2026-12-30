import { Route } from "react-router-dom";

import AppLayout8 from "../../layouts/AppLayout8";
import DiasporaMortgageSupport from "../../pages/DiasporaMortgageSupport/DiasporaMortgageSupport";
import RefinedDiasporaServicesHub from "../../pages/RefinedDiasporaServicesHub/RefinedDiasporaServicesHub";
import RegionalLegalMonitoring from "../../pages/RegionalLegalMonitoring/RegionalLegalMonitoring";
import DeveloperInventoryManagement from "../../pages/DeveloperInventoryManagement/DeveloperInventoryManagement";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout8 />}>

                <Route
                  path="/developer-inventory-management"
                  element={<DeveloperInventoryManagement />}
                />

                <Route
                  path="/diaspora-mortgage-support"
                  element={<DiasporaMortgageSupport />}
                />

                <Route
                  path="/refined-diaspora-services-hub"
                  element={<RefinedDiasporaServicesHub />}
                />

                <Route
                  path="/regional-legal-monitoring"
                  element={<RegionalLegalMonitoring />}
                />

              </Route>
    </>
  );
}
