import { Award } from "lucide-react";

interface ExpertRecommendationProps {
  propertyName: string;
  onProceed: () => void;
}

export default function ExpertRecommendation({
  propertyName,
  onProceed,
}: ExpertRecommendationProps) {
  return (
    <section className="p-5 sm:p-6 lg:p-8">
      <div className="rounded-2xl border border-transparent bg-white p-5 shadow-sm [background:linear-gradient(white,white)_padding-box,linear-gradient(135deg,#0b4d91_0%,#d4a017_100%)_border-box] sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-[#ffdfa0] p-3 text-[#261a00]">
            <Award size={22} />
          </div>

          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
              Expert Recommendation
            </h2>
            <p className="truncate text-sm font-bold text-[#191c1e]">
              {propertyName}
            </p>
          </div>
        </div>

        <p className="mb-5 text-sm leading-6 text-[#424751]">
          This property currently ranks highest among the selected
          properties based on the available property data, including
          pricing, specifications, amenities and trust indicators.
        </p>

        <button
          type="button"
          onClick={onProceed}
          className="w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#002b56] active:scale-[0.99]"
        >
          View Recommended Property
        </button>
      </div>
    </section>
  );
}
