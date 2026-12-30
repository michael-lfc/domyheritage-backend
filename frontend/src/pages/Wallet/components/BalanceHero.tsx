import { useRef } from "react";

interface BalanceHeroProps {
  balance: number;
  currency: string;
  monthlyChange?: number;
  onDeposit: () => void;
  onWithdraw: () => void;
  onTransfer: () => void;
  transferLabel?: string;
  withdrawDisabled?: boolean;
}

const formatMoney = (
  value: number,
  currency: string,
) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export default function BalanceHero({
  balance,
  currency,
  monthlyChange,
  onDeposit,
  onWithdraw,
  onTransfer,
  transferLabel = "Transfer",
  withdrawDisabled = false,
}: BalanceHeroProps) {
  const cardRef = useRef<HTMLElement>(null);

  const handleMouseMove = (
    event: React.MouseEvent<HTMLElement>,
  ) => {
    const card = cardRef.current;

    if (!card) {
      return;
    }

    const rect = card.getBoundingClientRect();
    const x =
      (event.clientX - rect.left) / rect.width;
    const y =
      (event.clientY - rect.top) / rect.height;

    card.style.transform = `
      perspective(1000px)
      rotateX(${(y - 0.5) * 2}deg)
      rotateY(${(x - 0.5) * -2}deg)
    `;
  };

  const resetTilt = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = "none";
    }
  };

  return (
    <section
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className="relative overflow-hidden rounded-[20px] bg-[#0b4d91] p-5 text-white shadow-xl transition-transform duration-200 md:p-6 lg:p-8"
    >
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#00366c]/40 blur-3xl" />

      <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-[#ffc641]/10 blur-3xl" />

      <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/70">
            Total Balance
          </p>

          <h2 className="flex flex-wrap items-baseline gap-1 text-3xl font-bold tracking-tight md:text-4xl">
            <span>
              {formatMoney(balance, currency)}
            </span>
          </h2>

          {monthlyChange !== undefined && (
            <div className="flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5">
              <span
                className="material-symbols-outlined text-[17px]"
                style={{
                  fontVariationSettings: "'FILL' 1",
                }}
              >
                trending_up
              </span>

              <span className="text-xs font-semibold">
                {monthlyChange >= 0 ? "+" : ""}
                {monthlyChange.toFixed(1)}% this month
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onDeposit}
            className="flex items-center gap-2 rounded-xl bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#261a00] shadow-sm transition hover:bg-[#ffcf5c] active:scale-95"
          >
            <span className="material-symbols-outlined">
              add_circle
            </span>
            Deposit
          </button>

          <button
            type="button"
            onClick={onWithdraw}
            disabled={withdrawDisabled}
            title={withdrawDisabled ? "Complete the required verification and add an eligible payout bank account to withdraw." : "Withdraw funds"}
            className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/10"
          >
            <span className="material-symbols-outlined">
              arrow_upward
            </span>
            Withdraw
          </button>

          <button
            type="button"
            onClick={onTransfer}
            className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95"
          >
            <span className="material-symbols-outlined">
              swap_horiz
            </span>
            {transferLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
