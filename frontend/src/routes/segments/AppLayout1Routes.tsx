import { Route } from "react-router-dom";
import AdminOnlyRoute from "../guards/AdminOnlyRoute";

import AppLayout from "../../layouts/AppLayout";
import SelectRole from "../../pages/SelectRole/SelectRole";
import SelectRoleTwo from "../../pages/SelectRoleTwo/SelectRoleTwo";
import IdentityVerification from "../../pages/IdentityVerification/IdentityVerification";
import IdentityVerificationTwo from "../../pages/IdentityVerificationTwo/IdentityVerificationTwo";
import AIVerification from "../../pages/AIVerification/AIVerification";
import SelectListingType from "../../pages/SelectListingType/SelectListingType";
import PropertyListingDetails from "../../pages/PropertyListingDetails/PropertyListingDetails";
import ListingDetails from "../../pages/ListingDetails/ListingDetails";
import Welcome from "../../pages/Welcome/Welcome";
import Dashboard from "../../pages/Dashboard/Dashboard";
import TenantDashboard from "../../pages/TenantDashboard/TenantDashboard";
import Properties from "../../pages/Properties/Properties";
import PropertyDetails from "../../pages/PropertyDetails/PropertyDetails";
import ExploreProperties from "../../pages/ExploreProperties/ExploreProperties";
import PropertyMarketplace from "../../pages/PropertyMarketplace/PropertyMarketplace";
import PropertyMarketplaceOfficial from "../../pages/PropertyMarketplaceOfficial/PropertyMarketplaceOfficial";
import PropertySearchFilters from "../../pages/PropertySearchFilters/PropertySearchFilters";
import Wishlist from "../../pages/Wishlist/Wishlist";
import GlobalSearchResults from "../../pages/GlobalSearchResults/GlobalSearchResults";
import InvestmentOpportunities from "../../pages/InvestmentOpportunities/InvestmentOpportunities";
import InvestmentOpportunitiesCheckout from "../../pages/InvestmentOpportunitiesCheckout/InvestmentOpportunitiesCheckout";
import InvestmentOpportunitiesCheckoutTwo from "../../pages/InvestmentOpportunitiesCheckoutTwo/InvestmentOpportunitiesCheckoutTwo";
import InvestmentOpportunitiesCheckoutInstitution from "../../pages/InvestmentOpportunitiesCheckoutInstitution/InvestmentOpportunitiesCheckoutInstitution";
import InvestorPortfolio from "../../pages/InvestorPortfolio/InvestorPortfolio";
import InvestorRewardsReferrals from "../../pages/InvestorRewardsReferrals/InvestorRewardsReferrals";
import InvestorPortfolioAnalytics from "../../pages/InvestorPortfolioAnalytics/InvestorPortfolioAnalytics";
import AssetPerformance from "../../pages/AssetPerformance/AssetPerformance";
import AssetPerformanceAnalytics from "../../pages/AssetPerformanceAnalytics/AssetPerformanceAnalytics"
import AIPortfolioAdvisor from "../../pages/AIPortfolioAdvisor/AIPortfolioAdvisor";
import MakeAnOffer from "../../pages/MakeAnOffer/MakeAnOffer";
import Payment from "../../pages/Payment/Payment";
import PaymentTracking from "../../pages/PaymentTracking/PaymentTracking";
import EscrowPaymentTracking from "../../pages/EscrowPaymentTracking/EscrowPaymentTracking";
import Transactions from "../../pages/Transactions/Transactions";
import TransactionHistoryDeeds from "../../pages/TransactionHistoryDeeds/TransactionHistoryDeeds";
import TransactionFinalized from "../../pages/TransactionFinalized/TransactionFinalized";
import Wallet from "../../pages/Wallet/Wallet";
import GlobalPayoutsAndTaxCompliance from "../../pages/GlobalPayoutsAndTaxCompliance/GlobalPayoutsAndTaxCompliance";
import CommissionPayoutManagement from "../../pages/CommissionPayoutManagement/CommissionPayoutManagement";
import DigitalWalletAssets from "../../pages/DigitalWalletAssets/DigitalWalletAssets";
import RewardLedgerCommissions from "../../pages/RewardLedgerCommissions/RewardLedgerCommissions";
import CreateProperty from "../../pages/CreateProperty/CreateProperty";
import BookStay from "../../pages/BookStay/BookStay";
import SmartLiving from "../../pages/SmartLiving/SmartLiving";
import DiasporaServices from "../../pages/DiasporaServices/DiasporaServices";
import DiasporaServicesConcierge from "../../pages/DiasporaServicesConcierge/DiasporaServicesConcierge";
import RefinedDiasporaServicesHub from "../../pages/RefinedDiasporaServicesHub/RefinedDiasporaServicesHub";
import RegionalHubDubaiUAE from "../../pages/RegionalHubDubaiUAE/RegionalHubDubaiUAE";
import AIAssistant from "../../pages/AIAssistant/AIAssistant";
import AIAssistantDarkmode from "../../pages/AIAssistant/AIAssistantDarkmode/AIAssistantDarkmode";
import AgentCollaborationPortal from "../../pages/AgentCollaborationPortal/AgentCollaborationPortal";
import HeritageAIPersonalizedMatching from "../../pages/HeritageAIPersonalizedMatching/HeritageAIPersonalizedMatching";
import HeritageAILeadScoreDashboard from "../../pages/HeritageAILeadScoreDashboard/HeritageAILeadScoreDashboard";
import HeritageAISmartSearch from "../../pages/HeritageAISmartSearch/HeritageAISmartSearch";
import WorkOrders from "../../pages/WorkOrders/WorkOrders";
import DeveloperDashboard from "../../pages/DeveloperDashboard/DeveloperDashboard";
import ConstructionTracking from "../../pages/ConstructionTracking/ConstructionTracking";
import FacilityDashboard from "../../pages/FacilityDashboard/FacilityDashboard";
import PropertyOwnerPerformanceDashboard from "../../pages/PropertyOwnerPerformanceDashboard/PropertyOwnerPerformanceDashboard";
import PropertyPromotionAttribution from "../../pages/PropertyPromotionAttribution/PropertyPromotionAttribution";
import Messages from "../../pages/Messages/Messages";
import Profile from "../../pages/Profile/Profile";
import Privacy from "../../pages/Privacy/Privacy";
import Security from "../../pages/Security/Security";
import Settings from "../../pages/Settings/Settings";
import Notifications from "../../pages/Notifications/Notifications";
import Help from "../../pages/Help/Help";
import Resources from "../../pages/Resources/Resources";
import About from "../../pages/About/About";
import CompareProperties from "../../pages/CompareProperties";
import PropertyComparisonEngine from "../../pages/PropertyComparisonEngine/PropertyComparisonEngine";
import PropertyDetailsImmersiveView from "../../pages/PropertyDetailsImmersiveView";
import EscrowAuthorizationHold from "../../pages/EscrowAuthorizationHold/EscrowAuthorizationHold";
import EscrowAuthorizationHoldTwo from "../../pages/EscrowAuthorizationHoldTwo/EscrowAuthorizationHoldTwo";
import FundsDisbursementSummary from "../../pages/FundsDisbursementSummary/FundsDisbursementSummary";
import DisbursementSummaryImmersive from "../../pages/DisbursementSummaryImmersive/DisbursementSummaryImmersive";
import AutomatedSettlementLog from "../../pages/AutomatedSettlementLog/AutomatedSettlementLog";
import AutomatedVendorSettlement from "../../pages/AutomatedVendorSettlement/AutomatedVendorSettlement";
import DigitalLandRegistryVerificationFlow from "../../pages/DigitalLandRegistryVerificationFlow/DigitalLandRegistryVerificationFlow";
import DigitalLandRegistryVerificationFlowThree from "../../pages/DigitalLandRegistryVerificationFlowThree/DigitalLandRegistryVerificationFlowThree";
import DigitalDeedsDetails from "../../pages/DigitalDeedsDetails/DigitalDeedsDetails";
import DigitalDeedsAssetDetails from "../../pages/DigitalDeedsAssetDetails/DigitalDeedsAssetDetails";
import BuyToVerifyPrototypeWalkthrough from "../../pages/BuyToVerifyPrototypeWalkthrough/BuyToVerifyPrototypeWalkthrough";
import DigitalSigningFlow from "../../pages/DigitalSigningFlow/DigitalSigningFlow";
import DigitalSigningImmersive from "../../pages/DigitalSigningImmersive/DigitalSigningImmersive";
import IoTSmartHomeControlsDetail from "../../pages/IoTSmartHomeControlsDetail/IoTSmartHomeControlsDetail";
import PredictiveMaintenanceAnalytics from "../../pages/PredictiveMaintenanceAnalytics/PredictiveMaintenanceAnalytics";
import MaintenanceGovernanceRules from "../../pages/MaintenanceGovernanceRules/MaintenanceGovernanceRules";
import AutonomousMaintenanceHub from "../../pages/AutonomousMaintenanceHub/AutonomousMaintenanceHub";
import VendorBiddingReputation from "../../pages/VendorBiddingReputation/VendorBiddingReputation";
import AgentRankingWindowLogic from "../../pages/AgentRankingWindowLogic/AgentRankingWindowLogic";
import BlockchainTransactionExplorerTwo from "../../pages/BlockchainTransactionExplorerTwo/BlockchainTransactionExplorerTwo";
import DubaiInvestmentReview from "../../pages/DubaiInvestmentReview/DubaiInvestmentReview";
import DubaiInvestmentConfirmation from "../../pages/DubaiInvestmentConfirmation/DubaiInvestmentConfirmation";
import InstitutionPortfolio from "../../pages/InstitutionPortfolio/InstitutionPortfolio";
import InvestmentCheckout from "../../pages/InvestmentCheckout/InvestmentCheckout";

export function RoutesSegment() {
  return (
    <>
      <Route element={<AppLayout />}>

                {/* Asset Performance — L1 */}
                <Route
                  path="/asset-performance"
                  element={<AssetPerformance />}
                />

               <Route
                  path="/asset-performance-analytics"
                  element={<AssetPerformanceAnalytics />}
                />

                {/* 4. Agent Collaboration Portal — L1 — Home */}
                <Route
                  path="/agent-collaboration-portal"
                  element={<AgentCollaborationPortal />}
                />

                {/* 11. Agent Ranking / Window Logic — L1 — Invest */}
                <Route
                  path="/agent-ranking-window-logic"
                  element={<AgentRankingWindowLogic />}
                />

                {/* 13. AI Assistant — L1 — Home */}
                <Route
                  path="/ai-assistant"
                  element={<AIAssistant />}
                />

                <Route
                  path="/ai-assistant/darkmode"
                  element={<AIAssistantDarkmode />}
                />

                <Route
                  path="/ai-assistant-darkmode"
                  element={<AIAssistantDarkmode />}
                />

                {/* 16. AI Verification Tracking — L1 — Wallet */}
                <Route
                  path="/ai-verification"
                  element={<AIVerification />}
                />

                {/* 86. Heritage AI Lead Scoring Dashboard — L1 — Home */}
                <Route
                  path="/heritage-ai-lead-score-dashboard"
                  element={<HeritageAILeadScoreDashboard />}
                />

                {/* 87. Heritage AI Personalized Matching — L1 — Explore */}
                <Route
                  path="/heritage-ai-personalized-matching"
                  element={<HeritageAIPersonalizedMatching />}
                />

                {/* 90. Heritage AI Smart Search — L1 — Explore */}
                <Route
                  path="/heritage-ai-smart-search"
                  element={<HeritageAISmartSearch />}
                />

                {/* 29. Blockchain Transaction Explorer Version 2 — L1 — Explore */}
                <Route
                  path="/blockchain-transaction-explorer-two"
                  element={<BlockchainTransactionExplorerTwo />}
                />

                {/* 115. Investor Portfolio Analytics — L1 — Invest */}
                <Route
                  path="/investor-portfolio-analytics"
                  element={<InvestorPortfolioAnalytics />}
                />

                {/* 139. Predictive Maintenance Analytics — L1 — Home */}
                <Route
                  path="/predictive-maintenance-analytics"
                  element={<PredictiveMaintenanceAnalytics />}
                />

                {/* 158. Regional Hub Dubai / UAE — L1 — Home */}
                <Route
                  path="/regional-hub-dubai-uae"
                  element={<RegionalHubDubaiUAE />}
                />

                {/* 31. Book a Stay — Branded — L1 — Home */}
                <Route
                  path="/book-stay"
                  element={<BookStay />}
                />

                {/* 37. Compare Properties — L1 — Explore */}
                <Route
                  path="/compare-properties"
                  element={<CompareProperties />}
                />

                {/* 38. Construction Tracking — L1 — Invest */}
                <Route
                  path="/construction-tracking"
                  element={<ConstructionTracking />}
                />

                {/* 44. Diaspora Services Concierge — L1 — Explore */}
                <Route
                  path="/diaspora-services-concierge"
                  element={<DiasporaServicesConcierge />}
                />

                {/* 50. Digital Key is L9, not L1 */}

                {/* 52. Digital Land Registry Verification Flow — L1 — Invest */}
                <Route
                  path="/digital-land-registry-verification-flow"
                  element={<DigitalLandRegistryVerificationFlow />}
                />

                {/* 53. Version 2 — L1 — Invest */}
                <Route
                  path="/digital-land-registry-verification-flow-two"
                  element={<DigitalLandRegistryVerificationFlow />}
                />

                {/* 54. Version 3 — L1 — Invest */}
                <Route
                  path="/digital-land-registry-verification-flow-three"
                  element={<DigitalLandRegistryVerificationFlowThree />}
                />

                {/* 58. Digital Wallet — L1 — Wallet */}
                <Route
                  path="/digital-wallet"
                  element={<Wallet />}
                />

                <Route
                  path="/wallet"
                  element={<Wallet />}
                />

                {/* 59. Digital Wallet Assets — L1 — Wallet */}
                <Route
                  path="/digital-wallet-assets"
                  element={<DigitalWalletAssets />}
                />

                {/* 35/36. Commission Payout — L1 — Wallet */}
                <Route
                  path="/commission-payout-management"
                  element={<CommissionPayoutManagement />}
                />

                <Route
                  path="/commission-payout"
                  element={<CommissionPayoutManagement />}
                />

                {/* 79. Global Payouts & Tax Compliance — L1 — Wallet */}
                <Route
                  path="/global-payouts-and-tax-compliance"
                  element={<GlobalPayoutsAndTaxCompliance />}
                />

                {/* 162. Reward Ledger / Commissions — L1 — Wallet */}
                <Route
                  path="/reward-ledger-commissions"
                  element={<RewardLedgerCommissions />}
                />

                {/* 48. Digital Deed Asset Details — L1 — Wallet */}
                <Route
                  path="/digital-deed-asset-details"
                  element={<DigitalDeedsAssetDetails />}
                />

                {/* 49. Digital Deed Details — L1 — Wallet */}
                <Route
                  path="/digital-deeds-details"
                  element={<DigitalDeedsDetails />}
                />

                {/* 25. Automated Settlement Log — L1 — Invest */}
                <Route
                  path="/automated-settlement-log"
                  element={<AutomatedSettlementLog />}
                />

                {/* 26. Automated Vendor Settlement — L1 — Invest */}
                <Route
                  path="/automated-vendor-settlement"
                  element={<AutomatedVendorSettlement />}
                />

                {/* 27. Autonomous Maintenance Hub — L1 — Invest */}
                <Route
                  path="/autonomous-maintenance-hub"
                  element={<AutonomousMaintenanceHub />}
                />

                {/* 32. Buy-to-Verify — L1 — Invest */}
                <Route
                  path="/buy-to-verify-prototype-walkthrough"
                  element={<BuyToVerifyPrototypeWalkthrough />}
                />

                {/* 41. Developer Dashboard — Branded — L1 — Home */}
                <Route
                  path="/developer-dashboard"
                  element={<DeveloperDashboard />}
                />

                {/* 46. Diaspora Services Dashboard — Refined — L1 — Home */}
                <Route
                  path="/diaspora-services-dashboard-refined"
                  element={<RefinedDiasporaServicesHub />}
                />

                {/* 61. Disbursement Summary — Immersive — L1 — Invest */}
                <Route
                  path="/disbursement-summary-immersive"
                  element={<DisbursementSummaryImmersive />}
                />

                {/* 64. Dubai Investment Confirmation — L1 — Invest */}
                <Route
                  path="/dubai-investment-confirmation"
                  element={<DubaiInvestmentConfirmation />}
                />

                {/* 65. Dubai Investment Review — L1 — Explore */}
                <Route
                  path="/dubai-investment-review"
                  element={<DubaiInvestmentReview />}
                />

                {/* 67. Escrow Authorization Hold — L1 — Invest */}
                <Route
                  path="/escrow-authorization-hold"
                  element={<EscrowAuthorizationHold />}
                />

                {/* 68. Escrow Authorization Hold 2 — L1 — Invest */}
                <Route
                  path="/escrow-authorization-hold-two"
                  element={<EscrowAuthorizationHoldTwo />}
                />

                {/* 69. Escrow Payment Tracking — L1 — Invest */}
                <Route
                  path="/escrow-payment-tracking"
                  element={<EscrowPaymentTracking />}
                />

                {/* 71. Explore Properties — Branded — L1 — Explore */}
                <Route
                  path="/explore-properties"
                  element={<ExploreProperties />}
                />

                {/* 73. Facility Dashboard — Branded — L1 — Invest */}
                <Route
                  path="/facility-dashboard"
                  element={<FacilityDashboard />}
                />

                {/* 78. Funds Disbursement Summary — Interactive — L1 — Invest */}
                <Route
                  path="/funds-disbursement-summary"
                  element={<FundsDisbursementSummary />}
                />

                {/* 80. Global Search Results — L1 — Explore */}
                <Route
                  path="/search/results"
                  element={<GlobalSearchResults />}
                />

                {/* 83. Heritage AI Assistant — L1 — Home */}
                <Route
                  path="/heritage-ai-assistant"
                  element={<AIAssistant />}
                />

                {/* 84. Heritage AI Assistant — Motion Enhanced — L1 — Home */}
                <Route
                  path="/heritage-ai-assistant-motion-enhanced"
                  element={<AIAssistant />}
                />

                {/* 88. Heritage AI Portfolio Advisor — base */}
                <Route
                  path="/heritage-ai-portfolio-advisor"
                  element={<AIPortfolioAdvisor />}
                />

                {/* 109. Investment Checkout — Refined 2 — L1 — Invest */}
                <Route
                  path="/investment-opportunities-checkout-two"
                  element={<InvestmentOpportunitiesCheckoutTwo />}
                />

                {/* 111. Investment Opportunities — Branded — L1 — Invest */}
                <Route
                  path="/invest"
                  element={<InvestmentOpportunities />}
                />

                <Route
                  path="/investment"
                  element={<InvestmentOpportunities />}
                />

                {/* 113. Investor Portfolio — L1 — Investor */}
                <Route
                  path="/investor-portfolio"
                  element={<InvestorPortfolio />}
                />

                {/* 116. Investor Rewards / Referrals — L1 — Profile */}
                <Route
                  path="/investor-rewards-referrals"
                  element={<InvestorRewardsReferrals />}
                />

                {/* 119. IoT Smart Home Controls — L1 — Home */}
                <Route
                  path="/iot-smart-home-controls-detail"
                  element={<IoTSmartHomeControlsDetail />}
                />

                {/* 122. Make an Offer — L1 — Invest */}
                <Route
                  path="/make-an-offer"
                  element={<MakeAnOffer />}
                />

                {/* 125. Maintenance Governance Rules — L1 — Invest */}
                <Route
                  path="/maintenance-governance-rules"
                  element={
                 <AdminOnlyRoute>
                  <MaintenanceGovernanceRules />
                  </AdminOnlyRoute>
                  }
                />

                {/* 143. Property Comparison Engine — L1 — Explore */}
                <Route
                  path="/property-comparison"
                  element={<CompareProperties />}
                />

                <Route
                  path="/compare-properties-engine"
                  element={<PropertyComparisonEngine />}
                />

                {/* 148. Property Listing Details — Refined — L1 — Explore */}
                <Route
                  path="/property-listing-details"
                  element={<PropertyListingDetails />}
                />

                {/* 150. Property Marketplace — Official Branding — L1 — Home */}
                <Route
                  path="/property-marketplace-official"
                  element={<PropertyMarketplaceOfficial />}
                />

                {/* 151. Property Owner Performance Dashboard — L1 — Invest */}
                <Route
                  path="/property-owner-performance-dashboard"
                  element={<PropertyOwnerPerformanceDashboard />}
                />

                {/* 152. Property Promotion Attribution — L1 — Explore */}
                <Route
                  path="/property-promotion-attribution"
                  element={<PropertyPromotionAttribution />}
                />

                {/* 153. Property Search Filters — L1 — Explore */}
                <Route
                  path="/property-search-filters"
                  element={<PropertySearchFilters />}
                />

                <Route path="/properties" element={<PropertySearchFilters />} />

                {/* 156. Refined Heritage AI Assistant — L1 — Home */}
                <Route
                  path="/refined-heritage-ai-assistant"
                  element={<AIAssistant />}
                />

                {/* 157. Refined Property Marketplace — L1 — Explore */}
                <Route
                  path="/refined-property-marketplace"
                  element={<PropertyMarketplace />}
                />

                {/* 165. Select Listing Type — L1 — Home / Post */}
                <Route
                  path="/select-listing-type"
                  element={<SelectListingType />}
                />

                <Route
                  path="/smart-home-controls-branded"
                  element={<SmartLiving />}
                />

                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/main-dashboard" element={<Dashboard />} />
                <Route path="/tenant-dashboard" element={<TenantDashboard />} />
                <Route path="/tenant-dashboard-branded" element={<TenantDashboard />} />
                <Route path="/welcome" element={<Welcome />} />                                        
                <Route path="/properties" element={<Properties />} />                                        
                <Route
                  path="/property-details"
                  element={<PropertyDetails />}
                />
                <Route
                  path="/property-details/:id"
                  element={<PropertyDetails />}
                />                                        
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/search" element={<GlobalSearchResults />} />
                <Route path="/payment" element={<Payment />} />                                        
                <Route path="/payment-tracking" element={<PaymentTracking />} />                                        
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/transaction-finalized" element={<TransactionFinalized />} />
                <Route path="/create-property" element={<CreateProperty />} />     
                <Route path="/smart-living" element={<SmartLiving />} />                                                                                                  
                <Route path="/work-orders" element={<WorkOrders />} />
          
                <Route path="/messages-two" element={<Messages />} />
                <Route path="/profile" element={<Profile />} />                                        
                <Route path="/privacy" element={<Privacy />} />                                        
                <Route path="/resources" element={<Resources />} />                                        

                <Route path="/institution-portfolio" element={<InstitutionPortfolio />} />

                <Route path="/settings" element={<Settings />} />
                <Route path="/help" element={<Help />} />
                <Route path="/about" element={<About />} />
                <Route path="/security" element={<Security />} />
                <Route path="/member-profile-settings" element={<Settings />} />
                <Route path="/member-profile" element={<Profile />} />
                <Route path="/agent-performance-dashboard" element={<Profile />} />
                <Route path="/prestige-heritage-interface" element={<Dashboard />} />
                <Route path="/product-roadmap" element={<InvestmentOpportunities />} />
                <Route path="/smart-housing-dashboard" element={<SmartLiving />} />
                <Route path="/transaction-history" element={<Transactions />} />
                <Route path="/transaction-history-deeds" element={<TransactionHistoryDeeds />} />
                <Route path="/property-details-immersive" element={<PropertyDetailsImmersiveView />} />
                <Route path="/property-details-immersive-view" element={<PropertyDetailsImmersiveView />} />
                <Route path="/property-marketplace" element={<PropertyMarketplace />} />
                <Route path="/investment-opportunities" element={<InvestmentOpportunities />} />
                <Route path="/investor-portfolio-unclassified" element={<InvestorPortfolio />} />
                <Route path="/investor-portfolio-analytics-unclassified" element={<InvestorPortfolioAnalytics />} />
                <Route path="/notifications-center" element={<Notifications />} />
                <Route path="/diaspora-services" element={<DiasporaServices />} />
                <Route path="/digital-signing-flow" element={<DigitalSigningFlow />} />
                <Route path="/digital-signing-flow-animated" element={<DigitalSigningFlow />} />
                <Route path="/digital-signing-immersive" element={<DigitalSigningImmersive />} />
                <Route path="/book-stay-unclassified" element={<BookStay />} />
                <Route path="/developer-dashboard-unclassified" element={<DeveloperDashboard />} />
                <Route path="/explore-properties-unclassified" element={<ExploreProperties />} />
                <Route path="/facility-dashboard-unclassified" element={<FacilityDashboard />} />
                <Route path="/funds-disbursement-summary-unclassified" element={<FundsDisbursementSummary />} />
                <Route path="/identity-verification" element={<IdentityVerification />} />
                <Route path="/identity-verification-two" element={<IdentityVerificationTwo />} />
                <Route path="/investment-opportunities-checkout" element={<InvestmentOpportunitiesCheckout />} />
                <Route path="/investment-opportunities-checkout-institution" element={<InvestmentOpportunitiesCheckoutInstitution />} />
                <Route path="/investment-checkout-refined" element={<InvestmentOpportunitiesCheckout />} />
                <Route path="/listing-details-unclassified" element={<ListingDetails />} />
                <Route path="/vendor-bidding-reputation" element={<VendorBiddingReputation />} />
                <Route path="/select-your-role" element={<SelectRole />} />
                <Route path="/select-your-role-refined" element={<SelectRoleTwo />} />
      </Route>
        <Route path="/investment-checkout" element={<InvestmentCheckout />} />
  </>
  );
}
