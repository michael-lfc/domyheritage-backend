import { BrowserRouter } from "react-router-dom";

import AppRoutes from "./AppRoutes";
import ScrollToHash from "../components/ScrollToHash";

export default function Router() {
  return (
    <BrowserRouter>
      <ScrollToHash />
      <AppRoutes />
    </BrowserRouter>
  );
}
