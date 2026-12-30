import { useNavigate } from "react-router-dom";
import type { PortfolioStats } from "../types";

interface PortfolioOverviewProps {
  stats: PortfolioStats;
}

export default function PortfolioOverview({
  stats,
}: PortfolioOverviewProps) {
  const navigate = useNavigate();

  return (
    <section className="mb-10">
      <div className="mb-5 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="mb-1 text-sm font-medium text-slate-500">
            Welcome back, Heritage Member
          </p>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#00366c] md:text-3xl">
            Portfolio Overview
          </h2>
        </div>

        <button
          type="button"
          onClick={() => navigate("/properties")}
          className="flex items-center gap-2 rounded-xl bg-[#D4A017] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#B8860B]"
        >
          <span className="material-symbols-outlined text-[18px]">
            add_circle
          </span>
          New Investment
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-[20px] border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Total Portfolio Value
          </p>

          <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
            {stats.totalValue}
          </p>

          <p className="mt-1 text-xs font-semibold text-slate-500">
            {stats.yearlyChange}
          </p>
        </div>

        <div className="rounded-[20px] border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Active Assets
          </p>

          <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
            {stats.activeAssets}
          </p>

          <p className="mt-1 text-xs font-semibold text-slate-500">
            Investments in your portfolio
          </p>
        </div>

        <div className="rounded-[20px] border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Monthly Yield
          </p>

          <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
            {stats.monthlyYield}
          </p>

          <p className="mt-1 text-xs font-semibold text-slate-500">
            Available when yield data is provided
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-[20px] border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#00366c]">
              Yield Performance
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Portfolio performance details are available in your annual report.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/annual-performance-report")}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c]/15 bg-[#00366c]/5 px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c]/10"
          >
            View Detailed Report
            <span className="material-symbols-outlined text-[18px]">
              arrow_forward
            </span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Rental Dividends
              </span>

              <span className="text-xs font-bold text-[#00366c]">
                {stats.rentalDividends}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, stats.rentalProgress),
                  )}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Appreciation
              </span>

              <span className="text-xs font-bold text-[#00366c]">
                {stats.appreciation}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#D4A017] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, stats.appreciationProgress),
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
