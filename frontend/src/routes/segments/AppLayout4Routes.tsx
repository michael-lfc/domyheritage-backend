import { Route } from "react-router-dom";
import AdminOnlyRoute from "../guards/AdminOnlyRoute";
import AppLayout4 from "../../layouts/AppLayout4";

import AgentMessagingHub from "../../pages/AgentMessagingHub/AgentMessagingHub";
import AIPropertyWalkthroughSummary from "../../pages/AIPropertyWalkthroughSummary/AIPropertyWalkthroughSummary";
import EditAISuggestion from "../../pages/EditAISuggestion/EditAISuggestion";
import HeritageAIEnhancedSuggestions from "../../pages/HeritageAIEnhancedSuggestions/HeritageAIEnhancedSuggestions";
import HeritageAISuggestedResponses from "../../pages/HeritageAISuggestedResponses/HeritageAISuggestedResponses";
import InquiryManagement from "../../pages/InquiryManagement/InquiryManagement";
import InquiryDelegation from "../../pages/InquiryDelegation/InquiryDelegation";
import IoTSecurityProtocolsDetailView from "../../pages/IoTSecurityProtocolsDetailView/IoTSecurityProtocolsDetailView";
import MediationPortal from "../../pages/MediationPortal/MediationPortal";
import NegotiationAudit from "../../pages/NegotiationAudit/NegotiationAudit";
import NegotiationComplianceAudit from "../../pages/NegotiationComplianceAudit/NegotiationComplianceAudit";
import NegotiationDetails from "../../pages/NegotiationDetails/NegotiationDetails";
import NegotiationDisputeResolution from "../../pages/NegotiationDisputeResolution/NegotiationDisputeResolution";
import SharedDocuments from "../../pages/SharedDocuments/SharedDocuments";
import UnifiedMessagingHub from "../../pages/UnifiedMessagingHub/UnifiedMessagingHub";
import FraudMonitoringRiskDashboard from "../../pages/FraudMonitoringRiskDashboard/FraudMonitoringRiskDashboard";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout4 />}>
        {/* 8. Agent Messaging Hub */}
        <Route
          path="/agent-messaging-hub"
          element={<AgentMessagingHub />}
        />

        {/* 15. AI Property Walkthrough Summary */}
        <Route
          path="/ai-property-walkthrough-summary"
          element={<AIPropertyWalkthroughSummary />}
        />

        {/* 66. Edit AI Suggestion */}
        <Route
          path="/edit-ai-suggestion"
          element={<EditAISuggestion />}
        />

        {/* 85. Heritage AI Enhanced Suggestions */}
        <Route
          path="/heritage-ai-enhanced-suggestions"
          element={<HeritageAIEnhancedSuggestions />}
        />

        {/* 91. Heritage AI Suggested Responses */}
        <Route
          path="/heritage-ai-suggested-responses"
          element={<HeritageAISuggestedResponses />}
        />

        {/* 96. Inquiry Batch Management */}
        <Route
          path="/inquiry-batch-management"
          element={<InquiryManagement />}
        />

        {/* 97. Inquiry Delegation Hub */}
        <Route
          path="/inquiry-delegation"
          element={<InquiryDelegation />}
        />

        {/* 118. IoT Security Protocols — Detail View — Keys */}
        <Route
          path="/iot-security-protocols-detail-view"
          element={<IoTSecurityProtocolsDetailView />}
        />

        {/* 127. Mediation Portal */}
        <Route
          path="/mediation-portal"
          element={
          <AdminOnlyRoute>
          <MediationPortal />
          </AdminOnlyRoute>
          }
        />

        {/* 133. Negotiation Audit */}
        <Route
          path="/negotiation-audit"
          element={
          <AdminOnlyRoute>
          <NegotiationAudit />
          </AdminOnlyRoute>
          }
        />

        {/* 134. Negotiation Compliance Audit */}
        <Route
          path="/negotiation-compliance-audit"
          element={
          <AdminOnlyRoute>
          <NegotiationComplianceAudit />
          </AdminOnlyRoute>
          }
        />

        {/* 135. Negotiation Details */}
        <Route
          path="/negotiation-details"
          element={<NegotiationDetails />}
        />

        {/* 136. Negotiation Dispute Resolution */}
        <Route
          path="/negotiation-dispute-resolution"
          element={
          <AdminOnlyRoute>
          <NegotiationDisputeResolution />
          </AdminOnlyRoute>
          }
        />

        {/* 168. Shared Documents */}
        <Route
          path="/shared-documents"
          element={<SharedDocuments />}
        />

        {/* 177. Unified Messaging Hub */}
        <Route
          path="/messages"
          element={<UnifiedMessagingHub />}
        />

        {/* 76. Fraud Monitoring / Risk Dashboard */}
        <Route
          path="/fraud-monitoring-risk-dashboard"
          element={
            <AdminOnlyRoute>
              <FraudMonitoringRiskDashboard />
            </AdminOnlyRoute>
          }
        />
      </Route>
    </>
  );
}
