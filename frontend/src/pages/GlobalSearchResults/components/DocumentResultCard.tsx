import { Download, Eye } from "lucide-react";
import type { DocumentSearchResult } from "../types";

interface DocumentResultCardProps {
  document: DocumentSearchResult;
}

export default function DocumentResultCard({
  document,
}: DocumentResultCardProps) {
  return (
    <article className="flex items-center gap-4 rounded-[20px] border border-slate-200 bg-white p-4 transition-all duration-300 hover:bg-slate-50 hover:shadow-md">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        <span className="material-symbols-outlined text-3xl">
          {document.icon}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold text-slate-900">
          {document.title}
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          {document.description} • {document.size}
        </p>
      </div>

      <button
        type="button"
        aria-label={document.action === "download" ? "Download document" : "View document"}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#00366c]"
      >
        {document.action === "download" ? (
          <Download size={19} />
        ) : (
          <Eye size={19} />
        )}
      </button>
    </article>
  );
}
