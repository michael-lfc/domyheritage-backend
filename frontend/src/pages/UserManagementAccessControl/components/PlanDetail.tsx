interface PlanDetailProps {
  label: string;
  value: string | number | null | undefined;
}

export default function PlanDetail({
  label,
  value,
}: PlanDetailProps) {
  const displayValue =
    value === "" || value === null || value === undefined
      ? "—"
      : value;

  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="mt-1 break-words text-sm font-semibold text-slate-800">
        {displayValue}
      </div>
    </div>
  );
}
