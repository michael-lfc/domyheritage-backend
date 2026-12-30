interface VerificationFooterProps {
  disabled?: boolean;
  loading?: boolean;
  onProceed: () => void;
}

export default function VerificationFooter({
  disabled = false,
  loading = false,
  onProceed,
}: VerificationFooterProps) {
  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={disabled || loading}
        onClick={onProceed}
        className={[
          "flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-base font-semibold shadow-lg transition",
          disabled || loading
            ? "cursor-not-allowed bg-[#e6e8eb] text-[#737782]"
            : "bg-[#00366c] text-white hover:bg-[#0b4d91] active:scale-[0.98]",
        ].join(" ")}
      >
        {loading ? (
          <>
            <span className="material-symbols-outlined animate-spin text-[20px]">
              progress_activity
            </span>

            <span>Submitting Verification...</span>
          </>
        ) : (
          <>
            <span>
              {disabled
                ? "Complete Verification Steps"
                : "Proceed to Verification"}
            </span>

            <span className="material-symbols-outlined">
              arrow_forward
            </span>
          </>
        )}
      </button>

      <p className="mt-3 text-center text-xs leading-5 text-[#424751]">
        By proceeding, you agree to our{" "}
        <button
          type="button"
          className="font-semibold text-[#00366c] underline underline-offset-2"
          onClick={() => {
            window.alert(
              "Biometric Privacy Policy information will be available here.",
            );
          }}
        >
          Biometric Privacy Policy
        </button>
        .
      </p>
    </div>
  );
}
