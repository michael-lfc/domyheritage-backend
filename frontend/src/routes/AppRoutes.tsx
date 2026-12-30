import { Route, Routes } from "react-router-dom";

import SubscriptionPopup from "../components/SubscriptionPopup/SubscriptionPopup";
import Subscription from "../pages/Subscription/Subscription";

import { RoutesSegment as PreLayoutRoutes } from "./segments/PreLayoutRoutes";
import { RoutesSegment as AppLayout1Routes } from "./segments/AppLayout1Routes";
import { RoutesSegment as AppLayout2Routes } from "./segments/AppLayout2Routes";
import { RoutesSegment as AppLayout3Routes } from "./segments/AppLayout3Routes";
import { RoutesSegment as AppLayout4Routes } from "./segments/AppLayout4Routes";
import { RoutesSegment as AppLayout5Routes } from "./segments/AppLayout5Routes";
import { RoutesSegment as AppLayout6Routes } from "./segments/AppLayout6Routes";
import { RoutesSegment as AppLayout7Routes } from "./segments/AppLayout7Routes";
import { RoutesSegment as AppLayout8Routes } from "./segments/AppLayout8Routes";
import { RoutesSegment as AppLayout9Routes } from "./segments/AppLayout9Routes";
import { RoutesSegment as AppLayout10Routes } from "./segments/AppLayout10Routes";
import { RoutesSegment as AppLayout11Routes } from "./segments/AppLayout11Routes";
import { RoutesSegment as AppLayout12Routes } from "./segments/AppLayout12Routes";
import { RoutesSegment as AppLayout13Routes } from "./segments/AppLayout13Routes";
import { RoutesSegment as AppLayout14Routes } from "./segments/AppLayout14Routes";
import { RoutesSegment as AppLayout15Routes } from "./segments/AppLayout15Routes";
import { RoutesSegment as AppLayout16Routes } from "./segments/AppLayout16Routes";
import { RoutesSegment as AppLayout17Routes } from "./segments/AppLayout17Routes";
import { RoutesSegment as AppLayout18Routes } from "./segments/AppLayout18Routes";
import { RoutesSegment as AppLayout19Routes } from "./segments/AppLayout19Routes";
import { RoutesSegment as PostLayoutRoutes } from "./segments/PostLayoutRoutes";
import { RoutesSegment as NotFoundRoute } from "./segments/NotFoundRoute";


export default function AppRoutes() {
  return (
    <>
      <SubscriptionPopup />

      <Routes>
        <Route path="/subscription" element={<Subscription />} />
        {PreLayoutRoutes()}
        {AppLayout1Routes()}
        {AppLayout2Routes()}
        {AppLayout3Routes()}
        {AppLayout4Routes()}
        {AppLayout5Routes()}
        {AppLayout6Routes()}
        {AppLayout7Routes()}
        {AppLayout8Routes()}
        {AppLayout9Routes()}
        {AppLayout10Routes()}
        {AppLayout11Routes()}
        {AppLayout12Routes()}
        {AppLayout13Routes()}
        {AppLayout14Routes()}
        {AppLayout15Routes()}
        {AppLayout16Routes()}
        {AppLayout17Routes()}
        {AppLayout18Routes()}
        {AppLayout19Routes()}
        {PostLayoutRoutes()}
        {NotFoundRoute()}

</Routes>
    </>
  );
}
