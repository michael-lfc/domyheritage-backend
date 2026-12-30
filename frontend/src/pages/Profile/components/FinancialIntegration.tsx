import {
  Plus,
  Landmark,
  Wallet,
} from "lucide-react";

import PaymentMethodCard from "./PaymentMethodCard";

export default function FinancialIntegration() {
  return (
    <section className="rounded-[20px] border border-outline-variant bg-white/80 p-6 shadow-sm backdrop-blur-md">

      <div className="mb-6 flex items-center justify-between">

        <h2 className="text-2xl font-semibold text-primary">
          Financial Integration
        </h2>

        <button className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:underline">

          <Plus size={18} />

          Add Method

        </button>

      </div>

      <div className="space-y-4">

        <PaymentMethodCard
          icon={
            <Landmark
              size={24}
              className="text-primary"
            />
          }
          title="Premium Global Reserve"
          subtitle="Direct Debit •••• 8829"
          status="Connected"
        />

        <PaymentMethodCard
          icon={
            <Wallet
              size={24}
              className="text-primary"
            />
          }
          title="Cold Storage Vault"
          subtitle="0x71C...4f9E"
          status="Active"
        />

      </div>

    </section>
  );
}
