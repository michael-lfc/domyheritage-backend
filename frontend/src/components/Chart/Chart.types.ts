export type ChartType =
  | "line"
  | "bar"
  | "area"
  | "pie"
  | "ring";

export interface ChartData {
  [key: string]: string | number;
}

export interface ChartProps {
  type: ChartType;

  data: ChartData[];

  xKey: string;

  yKey: string;

  title?: string;

  height?: number;
}
