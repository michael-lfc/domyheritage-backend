import type { DividerProps } from "./Divider.types";
import {
  colorStyles,
  spacingStyles,
  thicknessStyles,
} from "./Divider.styles";

export default function Divider({
  orientation = "horizontal",
  color = "default",
  spacing = "4",
  thickness = 1,
  className = "",
  ...props
}: DividerProps) {
  if (orientation === "vertical") {
    return (
      <div
        className={`
          self-stretch
          border-l
          ${colorStyles[color]}
          ${className}
        `}
        style={{ borderLeftWidth: `${thickness}px` }}
      />
    );
  }

  return (
    <hr
      className={`
        w-full
        ${colorStyles[color]}
        ${spacingStyles[spacing]}
        ${thicknessStyles[thickness]}
        ${className}
      `}
      {...props}
    />
  );
}
