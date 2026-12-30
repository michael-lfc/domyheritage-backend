import { Route } from "react-router-dom";

import AppLayout9 from "../../layouts/AppLayout9";
import DigitalKeyOrientation from "../../pages/DigitalKeyOrientation/DigitalKeyOrientation";
import InHomeConciergeLocalExperiences from "../../pages/InHomeConciergeLocalExperiences/InHomeConciergeLocalExperiences";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout9 />}>

                <Route
                  path="/digital-key-orientation"
                  element={<DigitalKeyOrientation />}
                />

                <Route
                  path="/in-home-concierge-local-experiences"
                  element={<InHomeConciergeLocalExperiences />}
                />

              </Route>
    </>
  );
}
