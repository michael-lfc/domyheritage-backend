import { Route } from "react-router-dom";

import AppLayout13 from "../../layouts/AppLayout13";
import ManageListing from "../../pages/ManageListing/ManageListing";
import Landlord from "../../pages/Landlord/Landlord";
import LandlordNegotiations from "../../pages/LandlordNegotiations/LandlordNegotiations";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout13 />}>

                <Route
                  path="/landlord"
                  element={<Landlord />}
                />
                <Route
                  path="/landlord/negotiation"
                  element={<LandlordNegotiations />}
                />
                <Route
                  path="/landlord/negotiations"
                  element={<LandlordNegotiations />}
                />

                <Route
                  path="/manage-listing"
                  element={<ManageListing />}
                />

              </Route>
    </>
  );
}
