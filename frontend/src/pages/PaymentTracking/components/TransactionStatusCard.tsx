type Props = {
  transaction: {
    amount: string;
    escrowId: string;
    releaseDate: string;
    status: string;
    reference: string;
  };
  onApproveInspection: () => void;
  onViewReport: () => void;
  actionLoading?: boolean;
};

export default function TransactionStatusCard({
  transaction,
  onApproveInspection,
  onViewReport,
  actionLoading = false,
}: Props) {
  const status = transaction.status.toLowerCase();

  const statusTitle =
    status === "released"
      ? "Funds Released"
      : status === "disputed"
      ? "Escrow Under Dispute"
      : status === "refunded"
      ? "Escrow Refunded"
      : status === "releasing"
      ? "Funds Being Released"
      : "Funds Secured in Escrow";

  const statusDescription =
    status === "released"
      ? "The escrow funds have been released to the seller."
      : status === "disputed"
      ? "This escrow is under dispute and requires resolution."
      : status === "refunded"
      ? "The escrow funds have been refunded to the buyer."
      : status === "releasing"
      ? "The payout to the seller is currently being processed."
      : "Verification complete. Capital is locked until release.";

  const canRelease = ["held"].includes(status);

  return (
    <section className="relative overflow-hidden rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:p-7">
      <div className="pointer-events-none absolute right-0 top-0 p-6 opacity-[0.04]">
        <span className="material-symbols-outlined text-[150px]">
          verified_user
        </span>
      </div>

      <div className="relative">
        <div className="mb-7 flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]">
            <span className="material-symbols-outlined text-[30px] text-white">
              {status === "released" ? "check_circle" : "lock"}
            </span>
          </div>

          <div>
            <h2 className="text-xl font-bold leading-7 text-[#00366c] sm:text-2xl">
              {statusTitle}
            </h2>

            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              {statusDescription}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Transaction Amount
            </p>

            <p className="text-lg font-bold text-[#00366c]">
              {transaction.amount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Escrow ID
            </p>

            <p className="truncate text-lg font-bold text-[#00366c]">
              {transaction.escrowId}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Release Date
            </p>

            <p className="text-lg font-bold text-[#00366c]">
              {transaction.releaseDate}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Reference: {transaction.reference}
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={!canRelease || actionLoading}
            onClick={onApproveInspection}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/10 transition hover:bg-[#0b4d91] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px]">
              assignment_turned_in
            </span>

            {actionLoading
              ? "Processing..."
              : canRelease
              ? "Approve & Release Funds"
              : "Release Unavailable"}
          </button>

          <button
            type="button"
            onClick={onViewReport}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#00366c] px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-[20px]">
              description
            </span>

            View Inspection Report
          </button>
        </div>
      </div>
    </section>
  );
}
