interface StatusBadgeProps {
  status?: string | null;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status?.trim().toLowerCase() ?? "";

  if (normalized === "suspended" || normalized === "rejected") {
    const label =
      normalized.charAt(0).toUpperCase() + normalized.slice(1);

    return (
      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-red-700">
        {label}
      </span>
    );
  }

  if (normalized === "pending") {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-amber-700">
        Pending
      </span>
    );
  }

  if (normalized === "active" || normalized === "approved") {
    const label =
      normalized.charAt(0).toUpperCase() + normalized.slice(1);

    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-emerald-700">
        {label}
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold capitalize text-slate-600">
      {status?.trim() || "Unknown"}
    </span>
  );
}
