import type { FlexProps } from "./Flex.types";
import {
  alignStyles,
  directionStyles,
  gapStyles,
  justifyStyles,
  wrapStyles,
} from "./Flex.styles";

export default function Flex({
  children,
  direction = "row",
  align = "start",
  justify = "start",
  wrap = "nowrap",
  gap = "0",
  fullWidth = false,
  className = "",
  ...props
}: FlexProps) {
  return (
    <div
      className={`
        flex
        ${directionStyles[direction]}
        ${alignStyles[align]}
        ${justifyStyles[justify]}
        ${wrapStyles[wrap]}
        ${gapStyles[gap]}
        ${fullWidth ? "w-full" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
