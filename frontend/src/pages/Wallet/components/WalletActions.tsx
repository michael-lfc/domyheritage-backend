interface WalletActionsProps {
  onDeposit: () => void;
  onWithdraw: () => void;
  onTransfer: () => void;
}

export default function WalletActions({
  onDeposit,
  onWithdraw,
  onTransfer,
}: WalletActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={onDeposit}
        className="flex items-center gap-2 rounded-xl bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#261a00] transition hover:bg-[#ffcf5c] active:scale-95"
      >
        <span className="material-symbols-outlined">add_circle</span>
        Deposit
      </button>

      <button
        type="button"
        onClick={onWithdraw}
        className="flex items-center gap-2 rounded-xl border border-[#ffffff33] bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95"
      >
        <span className="material-symbols-outlined">arrow_upward</span>
        Withdraw
      </button>

      <button
        type="button"
        onClick={onTransfer}
        className="flex items-center gap-2 rounded-xl border border-[#ffffff33] bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-95"
      >
        <span className="material-symbols-outlined">swap_horiz</span>
        Transfer
      </button>
    </div>
  );
}
