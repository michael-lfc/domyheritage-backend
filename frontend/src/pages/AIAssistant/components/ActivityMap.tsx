import {
  Globe,
  Activity,
  TrendingUp,
} from "lucide-react";

const ActivityMap = () => {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-6 backdrop-blur-xl">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Global Activity
        </h2>

        <Activity className="h-5 w-5 text-blue-600" />
      </div>

      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-900">
        <Globe className="h-28 w-28 text-slate-300 dark:text-slate-700" />

        <span className="absolute left-1/3 top-1/2 h-3 w-3 rounded-full bg-amber-500 animate-ping"></span>

        <span className="absolute right-1/3 top-1/3 h-3 w-3 rounded-full bg-blue-500 animate-pulse"></span>

        <div className="absolute bottom-4 left-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 p-3 shadow-lg backdrop-blur">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-green-500" />

            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live Transactions
            </span>
          </div>

          <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
            $4.2M
          </p>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last 1 hour
          </p>
        </div>
      </div>
    </div>
  );
};

export default ActivityMap;
