import {
  FileText,
  TrendingUp,
} from "lucide-react";

import QuickActionCard from "./QuickActionCard";

export default function QuickActions() {
  return (
    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">

      <QuickActionCard
        title="Document Vault"
        description="Access 12 active legal deeds, property titles, and tax reports."
        accent="gold"
        icon={
          <FileText
            size={28}
            strokeWidth={2}
          />
        }
      />

      <QuickActionCard
        title="InvestmentOpportunities Portfolio"
        description="Real-time valuation of your $2.4M heritage property holdings."
        accent="primary"
        icon={
          <TrendingUp
            size={28}
            strokeWidth={2}
          />
        }
      />

    </section>
  );
}
