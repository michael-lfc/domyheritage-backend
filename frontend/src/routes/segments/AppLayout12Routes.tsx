import { Route } from "react-router-dom";

import AppLayout12 from "../../layouts/AppLayout12";
import IoTSecurityProtocols from "../../pages/IoTSecurityProtocols/IoTSecurityProtocols";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout12 />}>

                <Route
                  path="/iot-security-protocols"
                  element={<IoTSecurityProtocols />}
                />

              </Route>
    </>
  );
}
