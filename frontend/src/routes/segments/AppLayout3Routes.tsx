import { Route } from "react-router-dom";

import AppLayout3 from "../../layouts/AppLayout3";
import AgentLeaderboardRecognition from "../../pages/AgentLeaderboardRecognition/AgentLeaderboardRecognition";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout3 />}>

                <Route
                  path="/agent-leaderboard-recognition"
                  element={<AgentLeaderboardRecognition />}
                />

              </Route>
    </>
  );
}
