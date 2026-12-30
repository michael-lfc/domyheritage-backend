import { TrendingUp, ArrowUpward } from "@mui/icons-material";

const bars = [40, 55, 45, 70, 85, 60, 75, 95];

export default function SalesPerformance() {
  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6 md:col-span-8">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h3 className="text-2xl font-semibold text-[#00366c]">
            Sales Performance
          </h3>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Q3 Fiscal Growth
          </p>
        </div>

        <TrendingUp
          className="text-[#795900]"
          fontSize="medium"
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Metric
          label="Total Revenue"
          value="$42.8M"
          change="12.4% vs last month"
        />

        <Metric
          label="Units Sold"
          value="156"
          change="8% vs last month"
        />

        <Metric
          label="Avg. Unit Price"
          value="$274k"
          change="Stable market trend"
          neutral
        />
      </div>

      <div className="flex h-48 items-end justify-between gap-2 rounded-xl bg-[#f2f4f7] px-3 py-3 sm:px-5">
        {bars.map((height, index) => (
          <div
            key={index}
            className={`w-full max-w-10 rounded-t-md transition-all duration-500 hover:opacity-75 ${
              index === 4 ? "bg-[#ffc641]" : "bg-[#00366c]"
            }`}
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
    </section>
  );
}

interface MetricProps {
  label: string;
  value: string;
  change: string;
  neutral?: boolean;
}

function Metric({ label, value, change, neutral }: MetricProps) {
  return (
    <div className="rounded-xl bg-[#f7f9fc] p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-[#00366c]">{value}</p>

      <div
        className={`mt-2 flex items-center text-xs font-medium ${
          neutral ? "text-slate-500" : "text-emerald-600"
        }`}
      >
        {!neutral && <ArrowUpward sx={{ fontSize: 15 }} />}
        {change}
      </div>
    </div>
  );
}
