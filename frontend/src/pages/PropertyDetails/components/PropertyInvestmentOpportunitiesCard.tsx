import {
  CalendarDays,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import type {
  InvestmentOpportunitiesDetails,
  PropertyApiData,
} from "../../../services/propertyDetailsApi";

interface PropertyInvestmentOpportunitiesCardProps {
  property: PropertyApiData;
  investment?: InvestmentOpportunitiesDetails | null;
  onInvest: () => void;
  onTour: () => void;
}

function formatPrice(property: PropertyApiData): string {
  if (property.price === undefined || property.price === null || property.price === "") {
    return "Price on request";
  }

  const amount = Number(property.price);

  if (!Number.isFinite(amount)) {
    return `${property.currency || ""} ${property.price}`.trim();
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: property.currency || "NGN",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${property.currency || "NGN"} ${amount.toLocaleString()}`;
  }
}

export default function PropertyInvestmentOpportunitiesCard({
  property,
  investment,
  onInvest,
  onTour,
}: PropertyInvestmentOpportunitiesCardProps) {
  const category = (property.property_category || "").toLowerCase();
  const isInvestment = category === "invest";

  const availability = property.availability_status
    ? property.availability_status.replace(/_/g, " ")
    : property.status?.replace(/_/g, " ");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/40">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {isInvestment ? "Investment price" : "Property price"}
        </p>

        <div className="mt-2 flex items-start justify-between gap-3">
          <span className="break-words text-2xl font-bold text-[#00366c] sm:text-3xl">
            {formatPrice(property)}
          </span>
          <span className="rounded-xl bg-[#00366c]/10 p-3 text-[#00366c]">
            <TrendingUp size={20} />
          </span>
        </div>

        {availability && (
          <p className="mt-3 text-sm text-slate-500">
            Availability:{" "}
            <span className="font-semibold capitalize text-[#00366c]">
              {availability}
            </span>
          </p>
        )}

        {investment && (
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            {investment.rental_yield != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Rental yield</span>
                <span className="font-semibold text-[#00366c]">
                  {investment.rental_yield}
                  {String(investment.rental_yield).includes("%") ? "" : "%"}
                </span>
              </div>
            )}

            {investment.maintenance_fee != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Maintenance fee</span>
                <span className="font-semibold text-[#00366c]">
                  {String(investment.maintenance_fee)}
                </span>
              </div>
            )}

            {investment.available_shares != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Available shares</span>
                <span className="font-semibold text-[#00366c]">
                  {investment.available_shares.toLocaleString()}
                </span>
              </div>
            )}

            {investment.total_shares != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Total shares</span>
                <span className="font-semibold text-[#00366c]">
                  {investment.total_shares.toLocaleString()}
                </span>
              </div>
            )}

            {investment.percentage_sold != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Shares sold</span>
                <span className="font-semibold text-[#00366c]">
                  {investment.percentage_sold}%
                </span>
              </div>
            )}

            {investment.heritage_points != null && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Heritage points</span>
                <span className="font-semibold text-[#00366c]">
                  {investment.heritage_points.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={onInvest}
            disabled={availability?.toLowerCase() === "sold" || availability?.toLowerCase() === "unavailable"}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3.5 font-semibold text-white shadow-lg shadow-[#00366c]/20 transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isInvestment ? "Continue to Investment" : "Continue to Payment"}
          </button>

          <button
            type="button"
            onClick={onTour}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-3.5 font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
          >
            <CalendarDays size={18} />
            Schedule a Tour
          </button>
        </div>

        <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#00366c]" />
          <p className="text-xs leading-5 text-slate-500">
            Verify property details, ownership, fees, and applicable terms before
            completing a purchase or investment. Returns are not guaranteed.
          </p>
        </div>
      </div>
    </div>
  );
}
