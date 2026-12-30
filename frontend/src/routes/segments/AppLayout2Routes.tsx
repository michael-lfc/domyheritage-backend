import { Route } from "react-router-dom";

import AppLayout2 from "../../layouts/AppLayout2";
import AgentLeaderboardRecognitionTwo from "../../pages/AgentLeaderboardRecognitionTwo/AgentLeaderboardRecognitionTwo";
import AgentOnboardingProgress from "../../pages/AgentOnboardingProgress/AgentOnboardingProgress";
import AgentTrainingModules from "../../pages/AgentTrainingModules/AgentTrainingModules";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout2 />}>

                {/* 7. Agent Leaderboard / Recognition — Version 2 */}
                <Route
                  path="/agent-leaderboard-recognition-two"
                  element={<AgentLeaderboardRecognitionTwo />}
                />

                {/* 9. Agent Onboarding Progress */}
                <Route
                  path="/agent-onboarding-progress"
                  element={<AgentOnboardingProgress />}
                />

                {/* 12. Agent Training Modules */}
                <Route
                  path="/agent-training-modules"
                  element={<AgentTrainingModules />}
                />

              </Route>
    </>
  );
}
