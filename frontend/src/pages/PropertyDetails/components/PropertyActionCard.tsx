import { CalendarDays, Heart, Share2, TrendingUp } from "lucide-react";
import { useState } from "react";

interface PropertyActionCardProps {
  price: string;
  priceLabel: string;
  rentalYield?: string;
  maintenanceFee?: string;
  heritagePoints?: string;
}

export default function PropertyActionCard({
  price,
  priceLabel,
  rentalYield,
  maintenanceFee,
  heritagePoints,
}: PropertyActionCardProps) {
  const [saved, setSaved] = useState(false);

  return (
    <div className="sticky top-24 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {priceLabel}
            </p>

            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-[#00366c]">
                {price}
              </span>
              <span className="text-sm text-slate-500">/ unit</span>
            </div>
          </div>

          <div className="rounded-lg bg-[#00366c]/10 p-2">
            <TrendingUp size={20} className="text-[#00366c]" />
          </div>
        </div>

        <div className="mb-7 space-y-1">
          {rentalYield && (
            <div className="flex justify-between border-b border-slate-200 py-3">
              <span className="text-sm text-slate-500">
                Est. Rental Yield
              </span>
              <span className="text-sm font-semibold text-[#00366c]">
                {rentalYield}
              </span>
            </div>
          )}

          {maintenanceFee && (
            <div className="flex justify-between border-b border-slate-200 py-3">
              <span className="text-sm text-slate-500">
                Maintenance Fee
              </span>
              <span className="text-sm font-semibold text-[#00366c]">
                {maintenanceFee}
              </span>
            </div>
          )}

          {heritagePoints && (
            <div className="flex justify-between border-b border-slate-200 py-3">
              <span className="text-sm text-slate-500">
                Heritage Points
              </span>
              <span className="text-sm font-semibold text-[#795900]">
                {heritagePoints}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="mb-3 w-full rounded-xl bg-[#00366c] py-4 text-sm font-semibold text-white shadow-lg transition hover:bg-[#0b4d91] active:scale-[0.98]"
        >
          Invest Now
        </button>

        <button
          type="button"
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] py-3.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
        >
          <CalendarDays size={18} />
          Schedule a Tour
        </button>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSaved((value) => !value)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold ${
              saved
                ? "border-[#D4A017] bg-[#D4A017]/10 text-[#795900]"
                : "border-slate-200 text-slate-600"
            }`}
          >
            <Heart size={17} fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save"}
          </button>

          <button
            type="button"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600"
          >
            <Share2 size={17} />
            Share
          </button>
        </div>
      </div>
    </div>
  );
}
