import { Route } from "react-router-dom";

import AppLayout16 from "../../layouts/AppLayout16";
import MediaDocuments from "../../pages/MediaDocuments/MediaDocuments";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout16 />}>

                <Route
                  path="/media-documents"
                  element={<MediaDocuments />}
                />

              </Route>
    </>
  );
}
