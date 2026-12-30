import { useMemo, useState } from "react";
import MarketTrendChart from "./MarketTrendChart";
import InsightCard from "./InsightCard";
import ReportCard from "./ReportCard";
import type {
  InvestmentOpportunitiesInsight,
  MarketDataPoint,
  MarketReport,
} from "../types";

interface MarketTrendsProps {
  data: MarketDataPoint[];
  insight: InvestmentOpportunitiesInsight;
  report: MarketReport;
  onDownloadReport: () => void;
  downloadingReport?: boolean;
}

type Period = "available" | "latest";

export default function MarketTrends({
  data,
  insight,
  report,
  onDownloadReport,
  downloadingReport = false,
}: MarketTrendsProps) {
  const [period, setPeriod] = useState<Period>("available");

  const visibleData = useMemo(() => {
    if (period === "latest") {
      return data.slice(-4);
    }

    return data;
  }, [data, period]);

  return (
    <section className="mb-8">
      <div className="mb-5">
        <h2 className="text-2xl font-extrabold tracking-tight text-[#00366c]">
          Market Trends
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Available investment-market data from this page.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="rounded-[20px] border border-slate-200 bg-white p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-bold text-[#00366c]">
                Investment Market Index
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Visual representation of the available market series.
              </p>
            </div>

            <label
              className="sr-only"
              htmlFor="market-trend-period"
            >
              Market trend period
            </label>

            <select
              id="market-trend-period"
              value={period}
              onChange={(event) =>
                setPeriod(event.target.value as Period)
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
            >
              <option value="available">
                Available data
              </option>

              <option value="latest">
                Latest 4 periods
              </option>
            </select>
          </div>

          <div className="mt-4">
            <MarketTrendChart data={visibleData} />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <InsightCard insight={insight} />

          <ReportCard
            report={report}
            onDownload={onDownloadReport}
            downloading={downloadingReport}
          />
        </div>
      </div>
    </section>
  );
}
