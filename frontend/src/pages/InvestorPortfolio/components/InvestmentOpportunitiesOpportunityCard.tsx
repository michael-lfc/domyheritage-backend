import {
  ArrowRight,
  MapPin,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export interface InvestmentOpportunitiesOpportunity {
  id: string;
  name: string;
  location: string;
  price: string;
  yieldLabel: string;
  progress?: number;
  badge: string;
  badgeType: "premium" | "growth" | "new";
  image: string;
  propertyType?: string;
  verified?: boolean;
}

interface InvestmentOpportunitiesOpportunityCardProps {
  opportunity: InvestmentOpportunitiesOpportunity;
}

export default function InvestmentOpportunitiesOpportunityCard({
  opportunity,
}: InvestmentOpportunitiesOpportunityCardProps) {
  const navigate = useNavigate();

  const badgeClass = {
    premium:
      "bg-[#ffc641] text-[#261a00]",
    growth:
      "bg-[#0b4d91] text-white",
    new:
      "bg-[#303643] text-white",
  }[opportunity.badgeType];

  return (
    <article className="group overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-56 overflow-hidden bg-slate-100 sm:h-64">
        {opportunity.image ? (
          <img
            src={opportunity.image}
            alt={opportunity.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
            No property image
          </div>
        )}

        <div className="absolute left-4 top-4">
          <span
            className={`rounded-full px-3 py-2 text-[11px] font-bold shadow-lg ${badgeClass}`}
          >
            {opportunity.badge}
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h4 className="text-lg font-bold text-slate-900">
            {opportunity.name}
          </h4>

          <span className="whitespace-nowrap text-sm font-bold text-[#00366c]">
            {opportunity.yieldLabel}
          </span>
        </div>

        <p className="mb-2 flex items-center gap-1.5 text-sm text-slate-500">
          <MapPin size={16} />
          {opportunity.location ||
            "Location unavailable"}
        </p>

        {opportunity.propertyType && (
          <p className="mb-5 text-xs font-semibold text-slate-400">
            {opportunity.propertyType}
          </p>
        )}

        <div className="mb-6">
          <p className="mb-1 text-xs text-slate-500">
            Property Price
          </p>

          <p className="text-lg font-bold text-[#00366c]">
            {opportunity.price}
          </p>
        </div>

        {typeof opportunity.progress ===
          "number" && (
          <div className="mb-6 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">
                Funding Progress
              </span>

              <span className="font-bold text-[#00366c]">
                {opportunity.progress}%
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all duration-700"
                style={{
                  width: `${opportunity.progress}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(
                `/property-details/${opportunity.id}`,
              )
            }
            className="flex-1 rounded-xl border border-[#00366c] py-3 text-sm font-bold text-[#00366c] transition-colors hover:bg-[#00366c]/5"
          >
            Details
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                `/make-an-offer?propertyId=${encodeURIComponent(
                  opportunity.id,
                )}`,
              )
            }
            className="flex-1 rounded-xl bg-[#00366c] py-3 text-sm font-bold text-white transition-all hover:bg-[#0b4d91] active:scale-95"
          >
            Invest Now
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/property-details/${opportunity.id}`,
            )
          }
          className="mt-4 flex w-full items-center justify-center gap-1 text-xs font-semibold text-slate-500 opacity-0 transition-all group-hover:opacity-100"
        >
          View investment details
          <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}
