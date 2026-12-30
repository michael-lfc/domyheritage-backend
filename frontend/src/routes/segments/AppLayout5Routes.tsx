import { Route } from "react-router-dom";

import AppLayout5 from "../../layouts/AppLayout5";
import AIMaintenanceDecisionTree from "../../pages/AIMaintenanceDecisionTree/AIMaintenanceDecisionTree";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout5 />}>

                <Route
                  path="/ai-maintenance-decision-tree"
                  element={<AIMaintenanceDecisionTree />}
                />

              </Route>
    </>
  );
}
