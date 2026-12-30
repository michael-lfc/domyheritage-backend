import Chart from "./Chart";
import type { ChartProps } from "./Chart.types";

export default function LineChart(
  props: Omit<ChartProps, "type">
) {
  return (
    <Chart
      type="line"
      {...props}
    />
  );
}
