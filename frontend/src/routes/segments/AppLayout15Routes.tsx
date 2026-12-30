import { Route } from "react-router-dom";

import AppLayout15 from "../../layouts/AppLayout15";
import MaintenanceTicket from "../../pages/MaintenanceTicket/MaintenanceTicket";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout15 />}>

                <Route
                  path="/maintenance-ticket"
                  element={<MaintenanceTicket />}
                />

              </Route>
    </>
  );
}
