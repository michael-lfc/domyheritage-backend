import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import Heading from "../Heading";

import type { ChartProps } from "./Chart.types";

const COLORS = [
  "#2563eb",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
];

export default function Chart({
  type,
  data,
  xKey,
  yKey,
  title,
  height = 320,
}: ChartProps) {
  return (
    <div className="w-full">
      {title && (
        <Heading
          level={4}
          className="mb-4"
        >
          {title}
        </Heading>
      )}

      <ResponsiveContainer
        width="100%"
        height={height}
      >
        {type === "line" && (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={xKey} />
            <YAxis />
            <Tooltip />
            <Line
              type="monotone"
              dataKey={yKey}
              stroke="#2563eb"
            />
          </LineChart>
        )}

        {type === "bar" && (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={xKey} />
            <YAxis />
            <Tooltip />
            <Bar dataKey={yKey} />
          </BarChart>
        )}

        {type === "area" && (
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={xKey} />
            <YAxis />
            <Tooltip />
            <Area
              dataKey={yKey}
              type="monotone"
            />
          </AreaChart>
        )}

        {type === "pie" && (
          <PieChart>
            <Tooltip />

            <Pie
              data={data}
              dataKey={yKey}
              nameKey={xKey}
              outerRadius={100}
            >
              {data.map((_, index) => (
                <Cell
                  key={index}
                  fill={
                    COLORS[
                      index % COLORS.length
                    ]
                  }
                />
              ))}
            </Pie>
          </PieChart>
        )}

        {type === "ring" && (
          <PieChart>
            <Tooltip />

            <Pie
              data={data}
              dataKey={yKey}
              nameKey={xKey}
              innerRadius={70}
              outerRadius={100}
            >
              {data.map((_, index) => (
                <Cell
                  key={index}
                  fill={
                    COLORS[
                      index % COLORS.length
                    ]
                  }
                />
              ))}
            </Pie>
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
