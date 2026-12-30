import {
  Line,
  LineChart,
  ResponsiveContainer,
} from "recharts";

export interface SparklineProps {
  data: Array<{
    value: number;
  }>;
  width?: number | `${number}%`;
  height?: number;
}

export default function Sparkline({
  data,
  width = "100%",
  height = 50,
}: SparklineProps) {
  return (
    <ResponsiveContainer width={width} height={height}>
      <LineChart data={data}>
        <Line
          type="monotone"
          dataKey="value"
          stroke="#2563eb"
          strokeWidth={2}
          dot={false}
          activeDot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
