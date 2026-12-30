import Chart from "./Chart";
import type { ChartProps } from "./Chart.types";

export default function AreaChart(
  props: Omit<ChartProps, "type">
) {
  return (
    <Chart
      type="area"
      {...props}
    />
  );
}
