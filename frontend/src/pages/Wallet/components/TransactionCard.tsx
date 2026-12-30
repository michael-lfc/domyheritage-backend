import type { WalletTransaction } from "../types";

interface TransactionCardProps {
  transaction: WalletTransaction;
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
  }).format(Math.abs(value));

const formatStatus = (status: string) => {
  return status
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
};

export default function TransactionCard({
  transaction,
}: TransactionCardProps) {
  const direction =
    transaction.direction ?? transaction.type;

  const isIncoming = direction === "in";

  const iconClass =
    transaction.iconTone === "secondary"
      ? "bg-[#795900]/10 text-[#795900]"
      : transaction.iconTone === "neutral"
        ? "bg-[#f2f4f7] text-[#424751]"
        : "bg-[#0b4d91]/10 text-[#0b4d91]";

  const isPending =
    transaction.status === "pending" ||
    transaction.status === "processing";

  const isFailed =
    transaction.status === "failed" ||
    transaction.status === "cancelled" ||
    transaction.status === "disputed";

  const isSuccessful =
    transaction.status === "success" ||
    transaction.status === "completed";

  const amountClass = isIncoming
    ? "text-[#285fa4]"
    : isPending
      ? "text-[#ba1a1a]"
      : isFailed
        ? "text-[#ba1a1a]"
        : "text-[#424751]";

  const statusClass = isPending
    ? "bg-[#fff0c2] text-[#735c00]"
    : isFailed
      ? "bg-[#ffdad6] text-[#93000a]"
      : isSuccessful
        ? "bg-[#d5e3ff] text-[#001b3c]"
        : "bg-[#e0e3e6] text-[#424751]";

  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-[#f7f9fc] md:p-5"
    >
      <div className="flex min-w-0 items-center gap-3 md:gap-4">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl md:h-12 md:w-12 ${iconClass}`}
        >
          <span className="material-symbols-outlined">
            {transaction.icon}
          </span>
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#191c1e]">
            {transaction.title}
          </p>

          <p className="mt-1 truncate text-xs text-[#424751]">
            {transaction.description}
          </p>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`text-sm font-semibold ${amountClass}`}
        >
          {isIncoming ? "+" : "-"}{" "}
          {formatMoney(
            transaction.amount,
            transaction.currency,
          )}
        </p>

        <span
          className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass}`}
        >
          {formatStatus(transaction.status)}
        </span>
      </div>
    </button>
  );
}
