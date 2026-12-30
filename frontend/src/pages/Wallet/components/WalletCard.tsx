import type { WalletAccount } from "../types";

interface WalletCardProps {
  wallet: WalletAccount;
  onClick?: () => void;
}

const formatMoney = (
  value: number,
  currency = "USD",
) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export default function WalletCard({
  wallet,
  onClick,
}: WalletCardProps) {
  const isPrimary = wallet.tone === "primary";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-start justify-between rounded-[20px] border border-[#c2c6d2] bg-white p-4 text-left transition hover:border-[#0b4d91] hover:shadow-sm md:p-5"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              isPrimary
                ? "bg-[#0b4d91]/10 text-[#0b4d91]"
                : "bg-[#795900]/10 text-[#795900]"
            }`}
          >
            <span
              className="material-symbols-outlined"
              style={{
                fontVariationSettings: "'FILL' 1",
              }}
            >
              {wallet.icon}
            </span>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#191c1e]">
              {wallet.name}
            </h4>

            <p className="text-xs text-[#424751]">
              {wallet.description}
            </p>
          </div>
        </div>

        <p className="text-xl font-bold text-[#00366c]">
          {formatMoney(
            wallet.balance,
            wallet.currency,
          )}
        </p>
      </div>

      <span className="material-symbols-outlined mt-1 text-[#737782] transition group-hover:translate-x-1 group-hover:text-[#0b4d91]">
        chevron_right
      </span>
    </button>
  );
}
