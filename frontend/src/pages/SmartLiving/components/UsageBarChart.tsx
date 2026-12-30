import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  Cell,
} from "recharts";

interface UsageBarChartProps {
  data: {
    day: string;
    value: number;
  }[];
  color?: string;
}

export default function UsageBarChart({
  data,
  color = "#0B4D91",
}: UsageBarChartProps) {
  const maxValue = Math.max(...data.map((item) => item.value));

  return (
    <div className="h-32 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{
            top: 0,
            right: 0,
            left: 0,
            bottom: 0,
          }}
        >
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{
              fontSize: 12,
              fill: "currentColor",
            }}
          />

          <Tooltip
            cursor={false}
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid #E5E7EB",
              boxShadow: "0 6px 20px rgba(0,0,0,.08)",
            }}
          />

          <Bar
            dataKey="value"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          >
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={
                  entry.value === maxValue
                    ? color
                    : `${color}33`
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
