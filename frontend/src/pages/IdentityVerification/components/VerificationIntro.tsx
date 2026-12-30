export default function VerificationIntro() {
  return (
    <section className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="mb-2 text-2xl font-bold tracking-tight text-[#191c1e]">
          Secure Your Account
        </h2>

        <p className="max-w-2xl text-sm leading-6 text-[#424751] sm:text-base">
          To comply with financial regulations and protect your investments,
          please provide a valid government-issued ID and complete a live
          selfie verification.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-[#c2c6d2] pt-4">
        <div className="flex items-center gap-2 rounded-full bg-[#d5e3ff]/60 px-3 py-1.5">
          <span
            className="material-symbols-outlined text-[18px] text-[#00366c]"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            verified_user
          </span>

          <span className="text-xs font-semibold text-[#00366c]">
            Secure Verification
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-full bg-[#ffc641]/20 px-3 py-1.5">
          <span
            className="material-symbols-outlined text-[18px] text-[#795900]"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            lock
          </span>

          <span className="text-xs font-semibold text-[#795900]">
            Encrypted & Protected
          </span>
        </div>
      </div>
    </section>
  );
}
