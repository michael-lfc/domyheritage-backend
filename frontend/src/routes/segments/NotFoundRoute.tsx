import { Route } from "react-router-dom";

import NotFound from "../../pages/NotFound/NotFound";

export function RoutesSegment() {
  return (
    <>
      <Route
                path="*"
                element={<NotFound />}
              />
    </>
  );
}
