import { useNavigate } from "react-router-dom";
import AssetCard from "./AssetCard";
import type { InvestmentOpportunitiesAsset } from "../types";

interface FeaturedAssetsProps {
  assets: InvestmentOpportunitiesAsset[];
  onInvest?: (asset: InvestmentOpportunitiesAsset) => void;
}

export default function FeaturedAssets({
  assets,
  onInvest,
}: FeaturedAssetsProps) {
  const navigate = useNavigate();

  return (
    <section className="mb-10">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#00366c]">
            Featured Fractional Assets
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Invest in approved properties through fractional
            ownership.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/properties")}
          className="text-sm font-bold text-[#00366c] transition hover:underline"
        >
          See All
        </button>
      </div>

      {assets.length === 0 ? (
        <div className="rounded-[20px] border border-slate-200 bg-white p-8 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-400">
            apartment
          </span>

          <p className="mt-3 font-semibold text-slate-700">
            No fractional assets available
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {assets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              onInvest={onInvest}
            />
          ))}
        </div>
      )}
    </section>
  );
}
