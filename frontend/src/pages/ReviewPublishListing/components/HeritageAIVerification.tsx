import {
  CheckCircle2,
  Clock3,
  Sparkles,
} from "lucide-react";

const checks = [
  {
    title: "Document Authentication",
    description:
      "Cross-referencing C of O with land registry databases.",
  },
  {
    title: "Image Integrity Scan",
    description:
      "Verifying photo authenticity and geolocation data.",
  },
  {
    title: "Title Search Verification",
    description:
      "Confirming ownership and encumbrance status.",
  },
];

export default function HeritageAIVerification() {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#00366c] p-6 text-white shadow-xl">
      <div className="absolute -right-16 -top-16 h-32 w-32 rounded-full bg-white/5" />

      <div className="relative">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
            <Sparkles size={20} />
          </div>

          <h2 className="text-xl font-bold">Heritage AI™</h2>
        </div>

        <p className="mb-6 text-sm leading-6 text-blue-100">
          Once you publish, Heritage AI begins a multi-step verification
          process to ensure trust and transparency.
        </p>

        <div className="space-y-5">
          {checks.map((check) => (
            <div key={check.title} className="flex items-start gap-3">
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0 text-[#ffdfa0]"
              />

              <div>
                <p className="text-sm font-bold">{check.title}</p>
                <p className="mt-1 text-xs leading-5 text-blue-100/80">
                  {check.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
          <span className="flex items-center gap-1.5">
            <Clock3 size={14} />
            Estimated Review Time
          </span>

          <strong>~15 Minutes</strong>
        </div>
      </div>
    </section>
  );
}
