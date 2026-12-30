import { Route } from "react-router-dom";

import AppLayout18 from "../../layouts/AppLayout18";
import RentPayment from "../../pages/RentPayment/RentPayment";
import Notifications from "../../pages/Notifications/Notifications";
import RentalApplicationPayment from "../../pages/RentalApplicationPayment/RentalApplicationPayment";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout18 />}>

                <Route
                  path="/notifications"
                  element={<Notifications />}
                />

                <Route
                  path="/rent-payment"
                  element={<RentPayment />}
                />

        <Route
          path="/rental-application-payment"
          element={<RentalApplicationPayment />}
        />

              </Route>
    </>
  );
}
