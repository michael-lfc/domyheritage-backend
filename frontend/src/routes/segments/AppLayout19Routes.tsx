import { Route } from "react-router-dom";

import AppLayout19 from "../../layouts/AppLayout19";
import ReviewPublishListing from "../../pages/ReviewPublishListing/ReviewPublishListing";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout19 />}>

                <Route
                  path="/review-publish-listing"
                  element={<ReviewPublishListing />}
                />

              </Route>
    </>
  );
}
