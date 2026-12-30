import type { InvestmentOpportunitiesInsight } from "../types";

interface InsightCardProps {
  insight: InvestmentOpportunitiesInsight;
}

export default function InsightCard({
  insight,
}: InsightCardProps) {
  const description = insight.description || "";
  const highlight = insight.highlight || "";

  const highlightIndex = highlight
    ? description.toLowerCase().indexOf(highlight.toLowerCase())
    : -1;

  return (
    <div className="flex flex-1 flex-col rounded-[20px] bg-[#00366c] p-5 text-white">
      <div className="mb-2 flex items-center gap-2">
        <span className="material-symbols-outlined text-[#ffc641]">
          auto_awesome
        </span>

        <h4 className="font-bold">{insight.title}</h4>
      </div>

      <p className="text-sm leading-relaxed text-white/80">
        {highlightIndex >= 0 ? (
          <>
            {description.slice(0, highlightIndex)}

            <span className="font-bold text-[#ffc641]">
              {description.slice(
                highlightIndex,
                highlightIndex + highlight.length,
              )}
            </span>

            {description.slice(highlightIndex + highlight.length)}
          </>
        ) : (
          description
        )}
      </p>
    </div>
  );
}
