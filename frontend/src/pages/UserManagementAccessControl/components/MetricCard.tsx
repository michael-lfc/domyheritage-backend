interface MetricCardProps {
  label: string;
  value?: number;
  loading: boolean;
}

const formatMetric = (value?: number): string => {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return "0";
  }

  return new Intl.NumberFormat("en-NG").format(value);
};

export default function MetricCard({
  label,
  value,
  loading,
}: MetricCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-2 text-xl font-bold text-[#00366c]">
        {loading ? "..." : formatMetric(value)}
      </div>
    </div>
  );
}
