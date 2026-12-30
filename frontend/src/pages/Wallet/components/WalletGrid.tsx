import type { WalletAccount } from "../types";
import WalletCard from "./WalletCard";

interface WalletGridProps {
  wallets: WalletAccount[];
  onWalletClick?: (wallet: WalletAccount) => void;
}

export default function WalletGrid({
  wallets,
  onWalletClick,
}: WalletGridProps) {
  return (
    <section className="space-y-4">
      <h3 className="text-xl font-semibold text-[#00366c]">
        Sub-Wallets
      </h3>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {wallets.map((wallet) => (
          <WalletCard
            key={wallet.id}
            wallet={wallet}
            onClick={() => onWalletClick?.(wallet)}
          />
        ))}
      </div>
    </section>
  );
}
