import { Route } from "react-router-dom";
import AdminOnlyRoute from "../guards/AdminOnlyRoute";

import FacilityManagementCommandCentre from "../../pages/FacilityManagementCommandCentre/FacilityManagementCommandCentre";
import DocumentVault from "../../pages/DocumentVault/DocumentVault";
import Help from "../../pages/Help/Help";
import DigitalLandRegistry from "../../pages/DigitalLandRegistry/DigitalLandRegistry";
import DigitalDeedAnalyticsDesktop from "../../pages/DigitalDeedAnalyticsDesktop/DigitalDeedAnalyticsDesktop";
import PropertyVerificationEngine from "../../pages/PropertyVerificationEngine/PropertyVerificationEngine";
import PropertyVerificationDetails from "../../pages/PropertyVerificationDetails/PropertyVerificationDetails";
import VerificationWorkflowAdmin from "../../pages/VerificationWorkflowAdmin/VerificationWorkflowAdmin";
import CheckInComplete from "../../pages/CheckInComplete/CheckInComplete";
import HostManagementDashboard from "../../pages/HostManagementDashboard/HostManagementDashboard";
import VendorServicePortal from "../../pages/VendorServicePortal/VendorServicePortal";
import AgentHelpSupportHub from "../../pages/AgentHelpSupportHub/AgentHelpSupportHub";
import InstitutionalBookerageHub from "../../pages/InstitutionalBookerageHub/InstitutionalBookerageHub";
import InstitutionalCommandCenter from "../../pages/InstitutionalCommandCenter/InstitutionalCommandCenter";
import InstitutionPerformanceAudit from "../../pages/InstitutionPerformanceAudit/InstitutionPerformanceAudit";
import InstitutionMarketplace from "../../pages/InstitutionMarketplace/InstitutionMarketplace";
import InstitutionStakeholderDeck from "../../pages/InstitutionStakeholderDeck/InstitutionStakeholderDeck";
import AssetPerformanceAnalytics from "../../pages/AssetPerformanceAnalytics/AssetPerformanceAnalytics";
import AnnualPerformanceReport from "../../pages/AnnualPerformanceReport/AnnualPerformanceReport";
import GovernanceVotingPortal from "../../pages/GovernanceVotingPortal/GovernanceVotingPortal";
import AdminCommandCenter from "../../pages/AdminCommandCenter/AdminCommandCenter";
import FinancialOversightTreasury from "../../pages/FinancialOversightTreasury/FinancialOversightTreasury";
import UserManagementAccessControl from "../../pages/UserManagementAccessControl/UserManagementAccessControl";
import SecurityLogsThreatMonitoring from "../../pages/SecurityLogsThreatMonitoring/SecurityLogsThreatMonitoring";
import AdminHelpSupportHub from "../../pages/AdminHelpSupportHub/AdminHelpSupportHub";
import BlockchainTransactionExplorer from "../../pages/BlockchainTransactionExplorer/BlockchainTransactionExplorer";
import ARInteractivePreview from "../../pages/ARInteractivePreview/ARInteractivePreview";
import ARPreviewInitiation from "../../pages/ARPreviewInitiation/ARPreviewInitiation";
import ARSurfacePlacement from "../../pages/ARSurfacePlacement/ARSurfacePlacement";
import ARDetailDeepDive from "../../pages/ARDetailDeepDive/ARDetailDeepDive";
import InquiryManagement from "../../pages/InquiryManagement/InquiryManagement";
import NegotiationComplianceAudit from "../../pages/NegotiationComplianceAudit/NegotiationComplianceAudit";
import UnifiedMessagingHub from "../../pages/UnifiedMessagingHub/UnifiedMessagingHub";
import AIGovernanceSystemRules from "../../pages/AIGovernanceSystemRules/AIGovernanceSystemRules";
import AdminChangePassword from "../../pages/AdminChangePassword/AdminChangePassword";
// import AdminAccountDeletion from "../../pages/AdminAccountDeletion/AdminAccountDeletion";
import HomeTour3D from "../../pages/HomeTour3D/HomeTour3D"
import DigitalWalletTreasury from "../../pages/DigitalWalletTreasury/DigitalWalletTreasury"

export function RoutesSegment() {
  return (
    <>
      <Route
        path="/admin-command-center"
        element={
          <AdminOnlyRoute>
            <AdminCommandCenter />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/admin"
        element={
          // Keep the existing /admin behavior unchanged.
          // AdminLogin already validates the backend role before navigating here.
          <AdminOnlyRoute>
          <AdminCommandCenter />
          </AdminOnlyRoute>
        }
      />
{/*
     <Route 
     path="/admin/account-deletion" 
     element={
               <AdminOnlyRoute>
               <AdminAccountDeletion /> 
               </AdminOnlyRoute> } />
               }
               />
      */}
      <Route
        path="/admin/change-password"
        element={
          <AdminOnlyRoute>
            <AdminChangePassword />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/admin/help"
        element={
          <AdminOnlyRoute>
            <AdminHelpSupportHub />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/agent-help-support-hub"
        element={<AgentHelpSupportHub />}
      />

      <Route
        path="/annual-performance-report"
        element={<AnnualPerformanceReport />}
      />

      <Route
        path="/blockchain-transaction-explorer"
        element={<BlockchainTransactionExplorer />}
      />

      <Route
        path="/asset-performance-analytics-desktop-two"
        element={<AssetPerformanceAnalytics />}
      />

      <Route
        path="/admin/financial-oversight"
        element={
          <AdminOnlyRoute>
            <FinancialOversightTreasury />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/digital-deed-analytics-desktop"
        element={<DigitalDeedAnalyticsDesktop />}
      />

      <Route
        path="/digital-land-registry-verification-center"
        element={<DigitalLandRegistry />}
      />

      <Route
        path="/digital-wallet-treasury"
        element={<DigitalWalletTreasury />}
      />

      <Route
        path="/facility-management-command-centre"
        element={<FacilityManagementCommandCentre />}
      />

      <Route
        path="/governance-voting-portal"
        element={<GovernanceVotingPortal />}
      />

      <Route
        path="/host-management-dashboard"
        element={<HostManagementDashboard />}
      />

      <Route
        path="/institutional-bookerage-hub"
        element={<InstitutionalBookerageHub />}
      />

      <Route
        path="/institutional-command-center"
        element={<InstitutionalCommandCenter />}
      />

      <Route
        path="/institutional-command-center-interactive"
        element={<InstitutionalCommandCenter />}
      />

      <Route
        path="/institutional-command-center-responsive"
        element={<InstitutionalCommandCenter />}
      />

      <Route
        path="/institution-marketplace"
        element={<InstitutionMarketplace />}
      />

      <Route
        path="/institutional-stakeholder-deck"
        element={<InstitutionStakeholderDeck />}
      />

      <Route
        path="/monthly-performance-audit-Institution"
        element={<InstitutionPerformanceAudit />}
      />

      <Route
        path="/property-verification-engine"
        element={<PropertyVerificationEngine />}
      />

      <Route
        path="/admin/users"
        element={
          <AdminOnlyRoute>
            <UserManagementAccessControl />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/vendor-service-portal"
        element={<VendorServicePortal />}
      />

      <Route
        path="/admin/verification-workflow"
        element={
        <AdminOnlyRoute>
        <VerificationWorkflowAdmin />
        </AdminOnlyRoute>
        }
      />

      <Route
        path="/ar-detail-deep-dive"
        element={<ARDetailDeepDive />}
      />

      <Route
        path="/ar-interactive-preview"
        element={<ARInteractivePreview />}
      />

      <Route
        path="/ar-preview-initiation"
        element={<ARPreviewInitiation />}
      />

      <Route
        path="/ar-preview"
        element={<ARPreviewInitiation />}
      />

      <Route path="/3d-home-tour" element={<HomeTour3D />} />
      
      <Route
        path="/ar-surface-placement"
        element={<ARSurfacePlacement />}
      />

      <Route
        path="/check-in-complete"
        element={<CheckInComplete />}
      />

      <Route
        path="/documents"
        element={<DocumentVault />}
      />

      <Route
        path="/admin/property-verification"
        element={
          <AdminOnlyRoute>
            <PropertyVerificationEngine />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/admin/property-verification/:propertyId"
        element={
          <AdminOnlyRoute>
            <PropertyVerificationDetails />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/admin/security-logs"
        element={
          <AdminOnlyRoute>
            <SecurityLogsThreatMonitoring />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/admin/ai-governance"
        element={
          <AdminOnlyRoute>
            <AIGovernanceSystemRules />
          </AdminOnlyRoute>
        }
      />

      <Route
        path="/digital-land-registry"
        element={<DigitalLandRegistry />}
      />

      <Route
        path="/inquiry-management"
        element={<InquiryManagement />}
      />

      <Route
        path="/negotiations"
        element={<NegotiationComplianceAudit />}
      />

      <Route
        path="/support"
        element={<Help />}
      />

      <Route
        path="/unified-messaging-hub"
        element={<UnifiedMessagingHub />}
      />
    </>
  );
}
