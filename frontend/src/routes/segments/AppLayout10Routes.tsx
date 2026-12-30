import { Route } from "react-router-dom";

import AppLayout10 from "../../layouts/AppLayout10";
import DocumentVault from "../../pages/DocumentVault/DocumentVault";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout10 />}>

                <Route
                  path="/document-vault"
                  element={<DocumentVault />}
                />

              </Route>
    </>
  );
}
