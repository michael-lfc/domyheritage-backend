import Chart from "./Chart";
import type { ChartProps } from "./Chart.types";

export default function BarChart(
  props: Omit<ChartProps, "type">
) {
  return (
    <Chart
      type="bar"
      {...props}
    />
  );
}
