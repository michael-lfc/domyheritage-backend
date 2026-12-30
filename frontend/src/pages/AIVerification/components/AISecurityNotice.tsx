interface AISecurityNoticeProps {
  isVerified?: boolean;
}

export default function AISecurityNotice({
  isVerified = false,
}: AISecurityNoticeProps) {
  return (
    <section className="rounded-[20px] bg-tertiary-container p-5 text-white shadow-lg sm:p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <span className="material-symbols-outlined">shield_lock</span>
        </div>

        <div>
          <h2 className="font-semibold">
            {isVerified
              ? "Your identity is protected"
              : "Your identity stays protected"}
          </h2>

          <p className="mt-2 text-sm leading-6 text-white/80">
            Verification information is processed securely for identity
            and account verification purposes.
          </p>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/70">
            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px]">
                lock
              </span>
              Secure processing
            </span>

            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px]">
                verified_user
              </span>
              Fraud protection
            </span>

            <span className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px]">
                privacy_tip
              </span>
              Privacy focused
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
