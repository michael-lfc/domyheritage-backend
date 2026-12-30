import { useNavigate } from "react-router-dom";
import { useState } from "react";
import type { InvestmentOpportunitiesAsset } from "../types";

interface AssetCardProps {
  asset: InvestmentOpportunitiesAsset;
  onInvest?: (asset: InvestmentOpportunitiesAsset) => void;
}

export default function AssetCard({
  asset,
  onInvest,
}: AssetCardProps) {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  const handleViewProperty = () => {
    navigate("/properties");
  };

  const handleInvest = () => {
    if (onInvest) {
      onInvest(asset);
      return;
    }

    navigate("/properties");
  };

  return (
    <article className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-52 overflow-hidden bg-gradient-to-br from-[#00366c] to-[#0b5b9b]">
        {asset.image && !imageFailed ? (
          <img
            src={asset.image}
            alt={asset.name}
            className="h-full w-full object-cover transition duration-500 hover:scale-105"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="material-symbols-outlined text-6xl text-white/30">
              apartment
            </span>
          </div>
        )}

        <div className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[#00366c] shadow">
          {asset.tier}
        </div>
      </div>

      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-500">
            Fractional Property
          </span>

          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-[#00366c]">
            Approved
          </span>
        </div>

        <h3 className="line-clamp-1 text-lg font-extrabold text-[#00366c]">
          {asset.name}
        </h3>

        <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
          <span className="material-symbols-outlined text-[16px]">
            location_on
          </span>
          <span className="line-clamp-1">{asset.location}</span>
        </p>

        <div className="mt-5 rounded-xl bg-slate-50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            Share price
          </p>

          <p className="mt-1 text-lg font-extrabold text-[#00366c]">
            {asset.sharePrice}
          </p>

          <p className="mt-1 text-[11px] text-slate-500">
            Open the investment details to see current availability.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleViewProperty}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-[#00366c] transition hover:bg-slate-50"
          >
            <span className="material-symbols-outlined text-[17px]">
              visibility
            </span>
            View Properties
          </button>

          <button
            type="button"
            onClick={handleInvest}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#00366c] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#002b55]"
          >
            <span className="material-symbols-outlined text-[17px]">
              account_balance
            </span>
            Invest
          </button>
        </div>
      </div>
    </article>
  );
}
