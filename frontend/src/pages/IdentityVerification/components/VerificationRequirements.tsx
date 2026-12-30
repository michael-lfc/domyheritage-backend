const requirements = [
  "Ensure your document is current and not expired.",
  "Find a well-lit room without heavy glare or shadows.",
  "Make sure all text on the document is clearly legible.",
];

export default function VerificationRequirements() {
  return (
    <section className="rounded-2xl border border-[#c2c6d2] bg-[#f2f4f7] p-5 sm:p-6">
      <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-[#191c1e]">
        Before you proceed
      </h3>

      <ul className="space-y-3">
        {requirements.map((requirement) => (
          <li
            key={requirement}
            className="flex items-start gap-3"
          >
            <span
              className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-[#795900]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>

            <span className="text-sm leading-6 text-[#191c1e]">
              {requirement}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
