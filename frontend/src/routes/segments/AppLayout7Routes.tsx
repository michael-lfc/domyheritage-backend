import { Route } from "react-router-dom";

import AppLayout7 from "../../layouts/AppLayout7";
import CheckInInitiation from "../../pages/CheckInInitiation/CheckInInitiation";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout7 />}>

                <Route
                  path="/check-in-initiation"
                  element={<CheckInInitiation />}
                />

              </Route>
    </>
  );
}
