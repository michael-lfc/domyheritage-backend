import { Route } from "react-router-dom";

import AppLayout11 from "../../layouts/AppLayout11";
import AIPortfolioAdvisor from "../../pages/AIPortfolioAdvisor/AIPortfolioAdvisor";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout11 />}>

                <Route
                  path="/ai-portfolio-advisor"
                  element={<AIPortfolioAdvisor />}
                />

              </Route>
    </>
  );
}
