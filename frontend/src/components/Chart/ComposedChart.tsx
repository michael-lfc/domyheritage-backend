import type { ReactNode } from "react";

export interface ComposedChartProps {
  title?: string;
  children?: ReactNode;
}

export default function ComposedChart({
  title,
  children,
}: ComposedChartProps) {
  return (
    <div className="rounded-xl border bg-white p-6">
      {title && (
        <h3 className="mb-4 text-lg font-semibold">
          {title}
        </h3>
      )}

      {children ?? (
        <div className="flex h-64 items-center justify-center text-gray-400">
          Composed Chart Placeholder
        </div>
      )}
    </div>
  );
}
