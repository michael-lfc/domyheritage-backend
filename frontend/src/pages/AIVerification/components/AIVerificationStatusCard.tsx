interface AIVerificationStatusCardProps {
  status?: string;
  isVerified?: boolean;
}

function formatStatus(value?: string) {
  if (!value) {
    return "Pending";
  }

  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function AIVerificationStatusCard({
  status,
  isVerified = false,
}: AIVerificationStatusCardProps) {
  const displayStatus = isVerified
    ? "Verified"
    : formatStatus(status);

  return (
    <section className="overflow-hidden rounded-[24px] border border-outline-variant bg-surface-container-lowest shadow-sm">
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">
              <span className="material-symbols-outlined text-[16px]">
                smart_toy
              </span>

              AI-assisted verification
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-on-surface sm:text-3xl">
              Verify your identity securely
            </h1>

            <p className="mt-2 text-sm leading-6 text-on-surface-variant sm:text-base">
              Complete the available identity and property verification
              requirements to help protect your DomyHeritage account.
            </p>
          </div>

          <span
            className={`hidden shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold sm:block ${
              isVerified
                ? "bg-primary/10 text-primary"
                : "bg-secondary-container text-on-secondary-container"
            }`}
          >
            {displayStatus}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span className="material-symbols-outlined text-primary">
              document_scanner
            </span>

            <p className="mt-2 text-sm font-semibold text-on-surface">
              Document check
            </p>

            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Verification document review
            </p>
          </div>

          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span className="material-symbols-outlined text-primary">
              badge
            </span>

            <p className="mt-2 text-sm font-semibold text-on-surface">
              Identity check
            </p>

            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Identity verification status
            </p>
          </div>

          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span className="material-symbols-outlined text-primary">
              verified_user
            </span>

            <p className="mt-2 text-sm font-semibold text-on-surface">
              Security
            </p>

            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Protected verification process
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-outline-variant bg-primary/5 px-5 py-4 sm:px-7">
        <div className="flex items-start gap-3">
          <span className="material-symbols-outlined mt-0.5 text-primary">
            verified_user
          </span>

          <div>
            <p className="text-sm font-semibold text-primary">
              Your verification is protected
            </p>

            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Verification information is processed for identity and
              security purposes.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
