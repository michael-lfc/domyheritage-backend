import { Route } from "react-router-dom";

import AppLayout14 from "../../layouts/AppLayout14";
import ManageOffer from "../../pages/ManageOffer";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout14 />}>

                <Route
                  path="/manage-offer"
                  element={<ManageOffer />}
                />

              </Route>
    </>
  );
}
