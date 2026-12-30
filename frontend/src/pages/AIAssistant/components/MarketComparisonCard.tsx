import { marketComparison } from "../data/insights";
import { Minus, TrendingUp } from "lucide-react";

const MarketComparisonCard = () => {
  return (
    <div className="grid grid-cols-2 gap-4">
      {marketComparison.map((item) => {
        const positive = item.status === "buy";

        return (
          <div
            key={item.market}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 backdrop-blur-xl"
          >
            <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">
              {item.market}
            </p>

            <h3 className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
              {item.roi}
            </h3>

            <div
              className={`mt-3 flex items-center gap-2 text-sm font-medium ${
                positive
                  ? "text-green-600 dark:text-green-400"
                  : "text-blue-600 dark:text-blue-400"
              }`}
            >
              {positive ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <Minus className="h-4 w-4" />
              )}

              {positive ? "Strong Buy" : "Hold"}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default MarketComparisonCard;
