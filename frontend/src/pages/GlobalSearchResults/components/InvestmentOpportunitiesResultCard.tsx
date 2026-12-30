import { ArrowUpRight, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

import type { InvestmentOpportunitiesSearchResult } from "../types";

interface InvestmentOpportunitiesResultCardProps {
  investment: InvestmentOpportunitiesSearchResult;
}

export default function InvestmentOpportunitiesResultCard({
  investment,
}: InvestmentOpportunitiesResultCardProps) {
  return (
    <article className="rounded-[20px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#fff4d6] text-[#795900]">
          <TrendingUp size={26} />
        </div>

        <span className="rounded-full bg-[#ffdfa0] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5c4300]">
          Investment Grade
        </span>
      </div>

      <h3 className="text-xl font-bold text-slate-900">
        {investment.title}
      </h3>

      <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-500">
        {investment.description}
      </p>

      <div className="mt-6 space-y-4">
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">Annual Yield</span>

          <span className="font-bold text-[#00366c]">
            {investment.yield}
          </span>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-slate-500">
            Min. Investment
          </span>

          <span className="font-semibold text-slate-800">
            {investment.minimumInvestmentOpportunities}
          </span>
        </div>

        <div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#D4A017]"
              style={{
                width: `${investment.fundedPercentage}%`,
              }}
            />
          </div>

          <div className="mt-2 flex justify-between text-xs font-semibold text-slate-400">
            <span>
              {investment.fundedPercentage}% Funded
            </span>

            <span>{investment.fundingGoal}</span>
          </div>
        </div>
      </div>

      <Link
        to="/invest"
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
      >
        Invest Now
        <ArrowUpRight size={16} />
      </Link>
    </article>
  );
}
