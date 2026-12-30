type Props = {
  onContact: () => void;
  loading?: boolean;
};

export default function SupportCard({
  onContact,
  loading = false,
}: Props) {
  return (
    <section className="rounded-[20px] bg-[#0b4d91] p-5 text-white shadow-lg">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
          <span className="material-symbols-outlined">
            support_agent
          </span>
        </div>

        <div>
          <h2 className="text-sm font-bold">Need Assistance?</h2>

          <p className="mt-1 text-xs leading-5 text-blue-100">
            Create a support ticket for questions regarding this
            transaction or escrow.
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={onContact}
        className="mt-5 w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Creating Ticket..." : "Contact Escrow Agent"}
      </button>
    </section>
  );
}
