import type { GridProps } from "./Grid.types";
import {
  columnStyles,
  gapStyles,
} from "./Grid.styles";

export default function Grid({
  children,
  columns = 3,
  gap = "6",
  className = "",
  ...props
}: GridProps) {
  return (
    <div
      className={`
        grid
        ${columnStyles[columns]}
        ${gapStyles[gap]}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
