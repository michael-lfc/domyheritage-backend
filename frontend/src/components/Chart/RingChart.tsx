import Chart from "./Chart";
import type { ChartProps } from "./Chart.types";

export default function RingChart(
  props: Omit<ChartProps, "type">
) {
  return (
    <Chart
      type="ring"
      {...props}
    />
  );
}
