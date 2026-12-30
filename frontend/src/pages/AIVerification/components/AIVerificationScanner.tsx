interface AIVerificationScannerProps {
  enabled?: boolean;
}

export default function AIVerificationScanner({
  enabled = false,
}: AIVerificationScannerProps) {
  return (
    <section className="rounded-[24px] border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
            Verification scanner
          </p>

          <h2 className="mt-1 text-xl font-bold text-primary">
            Identity verification
          </h2>
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            enabled
              ? "bg-primary/5 text-primary"
              : "bg-surface-container text-on-surface-variant"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              enabled
                ? "animate-pulse bg-primary"
                : "bg-on-surface-variant"
            }`}
          />

          {enabled ? "Ready" : "Awaiting verification"}
        </div>
      </div>

      <div className="relative mx-auto aspect-[4/3] w-full max-w-md overflow-hidden rounded-[20px] bg-tertiary-container">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex h-56 w-44 items-center justify-center rounded-[48%] border-2 border-white/80 sm:h-64 sm:w-52">
            <div className="absolute inset-3 rounded-[45%] border border-white/30" />

            <span className="material-symbols-outlined text-5xl text-white/80">
              face
            </span>
          </div>
        </div>

        <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full bg-black/20 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          <span className="material-symbols-outlined text-[16px]">
            verified_user
          </span>
          Secure verification area
        </div>

        <div className="absolute bottom-5 left-1/2 w-[calc(100%-40px)] -translate-x-1/2 rounded-xl bg-black/30 px-4 py-3 text-center text-xs text-white backdrop-blur-md">
          {enabled
            ? "Verification can begin when the required identity verification flow is available."
            : "Complete the available verification requirements to continue."}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-surface-container-low p-3 text-center">
          <span className="material-symbols-outlined text-primary">
            badge
          </span>

          <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
            Identity
          </p>
        </div>

        <div className="rounded-xl bg-surface-container-low p-3 text-center">
          <span className="material-symbols-outlined text-primary">
            verified_user
          </span>

          <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
            Secure check
          </p>
        </div>

        <div className="rounded-xl bg-surface-container-low p-3 text-center">
          <span className="material-symbols-outlined text-primary">
            lock
          </span>

          <p className="mt-1 text-[11px] font-medium text-on-surface-variant">
            Protected
          </p>
        </div>
      </div>
    </section>
  );
}
