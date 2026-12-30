import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { PerformancePoint } from "../data/performance";

interface PerformanceBarChartProps {
  data: PerformancePoint[];
}

interface TooltipPayload {
  value?: number;
  name?: string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

const CustomTooltip = ({
  active,
  payload,
  label,
}: CustomTooltipProps) => {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xl">
      <p className="mb-2 text-sm font-bold text-[#00366c]">
        {label}
      </p>

      {payload.map((item) => (
        <div
          key={item.name}
          className="flex items-center justify-between gap-6 text-xs"
        >
          <span className="text-slate-500">{item.name}</span>

          <span className="font-bold text-slate-800">
            {Number(item.value ?? 0).toFixed(1)}%
          </span>
        </div>
      ))}
    </div>
  );
};

export default function PerformanceBarChart({
  data,
}: PerformanceBarChartProps) {
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{
            top: 8,
            right: 4,
            left: -20,
            bottom: 8,
          }}
          barGap={4}
        >
          <CartesianGrid
            vertical={false}
            stroke="#e2e8f0"
            strokeDasharray="3 3"
          />

          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{
              fill: "#737782",
              fontSize: 11,
            }}
          />

          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{
              fill: "#737782",
              fontSize: 10,
            }}
            tickFormatter={(value: number) => `${value}%`}
          />

          <Tooltip
            cursor={{
              fill: "rgba(0, 54, 108, 0.04)",
            }}
            content={<CustomTooltip />}
          />

          <Legend
            verticalAlign="top"
            align="right"
            height={36}
            iconType="circle"
            wrapperStyle={{
              fontSize: "11px",
              color: "#424751",
            }}
          />

          <Bar
            dataKey="roi"
            name="Total ROI"
            fill="#00366c"
            radius={[5, 5, 0, 0]}
            maxBarSize={28}
          />

          <Bar
            dataKey="appreciation"
            name="Appreciation"
            fill="#f6be39"
            radius={[5, 5, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
