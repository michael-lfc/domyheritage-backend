import type { MarketReport } from "../types";

interface ReportCardProps {
  report: MarketReport;
  onDownload: () => void;
  downloading?: boolean;
}

export default function ReportCard({
  report,
  onDownload,
  downloading = false,
}: ReportCardProps) {
  return (
    <div className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[#00366c]">
          <span className="material-symbols-outlined">
            description
          </span>
        </div>

        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-[#00366c]">
            {report.title}
          </p>

          <p className="truncate text-[10px] text-slate-500">
            {report.subtitle}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDownload}
        disabled={downloading}
        aria-label="Download market report"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span
          className={[
            "material-symbols-outlined",
            downloading ? "animate-spin" : "",
          ].join(" ")}
        >
          {downloading ? "progress_activity" : "download"}
        </span>
      </button>
    </div>
  );
}
