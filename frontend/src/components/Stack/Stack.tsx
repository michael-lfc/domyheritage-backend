import type { StackProps } from "./Stack.types";
import {
  alignStyles,
  directionStyles,
  spacingStyles,
} from "./Stack.styles";

export default function Stack({
  children,
  direction = "vertical",
  spacing = "4",
  align = "stretch",
  fullWidth = false,
  className = "",
  ...props
}: StackProps) {
  return (
    <div
      className={`
        flex
        ${directionStyles[direction]}
        ${alignStyles[align]}
        ${spacingStyles[spacing]}
        ${fullWidth ? "w-full" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
