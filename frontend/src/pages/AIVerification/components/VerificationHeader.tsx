type VerificationHeaderProps = {
  title: string;
  address: string;
  verificationStatus: string;
  confidence: number;
  isVerified: boolean;
  bvnVerified: boolean;
  ninVerified: boolean;
  verifyingBVN: boolean;
  verifyingNIN: boolean;
  onVerifyBVN: () => void;
  onVerifyNIN: () => void;
};

export default function VerificationHeader({
  title,
  address,
  verificationStatus,
  confidence,
  isVerified,
  bvnVerified,
  ninVerified,
  verifyingBVN,
  verifyingNIN,
  onVerifyBVN,
  onVerifyNIN,
}: VerificationHeaderProps) {
  return (
    <section className="mb-6 rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[24px] font-semibold leading-8 text-[#191c1e]">
            {title}
          </h2>

          <p className="mt-1 text-[15px] leading-6 text-[#424751]">
            {address}
          </p>
        </div>

        <span
          className={[
            "w-fit rounded-full px-3 py-1 text-[13px] font-semibold leading-5",
            isVerified
              ? "bg-green-100 text-green-700"
              : "bg-[#ffc641] text-[#715300]",
          ].join(" ")}
        >
          {verificationStatus}
        </span>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-[#00366c]/10 bg-[#00366c]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#795900]">
            <span
              className="material-symbols-outlined text-white"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              stars
            </span>
          </div>

          <div>
            <p className="text-[12px] font-medium leading-4 text-[#424751]">
              AI Prediction
            </p>

            <p className="font-bold text-[#00366c]">
              {isVerified
                ? "Verification Grade A+"
                : "Verification In Progress"}
            </p>
          </div>
        </div>

        <div className="sm:text-right">
          <p className="text-[24px] font-bold leading-8 text-[#00366c]">
            {confidence}%
          </p>

          <p className="text-[12px] font-medium leading-4 text-[#424751]">
            Confidence
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onVerifyBVN}
          disabled={verifyingBVN || bvnVerified}
          className="rounded-xl border border-[#00366c] px-4 py-2 text-[13px] font-semibold text-[#00366c] transition hover:bg-[#00366c]/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {verifyingBVN
            ? "Verifying BVN..."
            : bvnVerified
              ? "BVN Verified"
              : "Verify BVN"}
        </button>

        <button
          type="button"
          onClick={onVerifyNIN}
          disabled={verifyingNIN || ninVerified}
          className="rounded-xl border border-[#00366c] px-4 py-2 text-[13px] font-semibold text-[#00366c] transition hover:bg-[#00366c]/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {verifyingNIN
            ? "Verifying NIN..."
            : ninVerified
              ? "NIN Verified"
              : "Verify NIN"}
        </button>
      </div>
    </section>
  );
}
