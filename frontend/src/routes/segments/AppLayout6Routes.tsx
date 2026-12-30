import { Route } from "react-router-dom";

import AppLayout6 from "../../layouts/AppLayout6";
import AssetPerformanceDetail from "../../pages/AssetPerformanceDetail/AssetPerformanceDetail";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout6 />}>

                <Route
                  path="/asset-performance-detail"
                  element={<AssetPerformanceDetail />}
                />

              </Route>
    </>
  );
}
