import type { TextProps } from "./Text.types";
import {
  colorStyles,
  sizeStyles,
  weightStyles,
} from "./Text.styles";

export default function Text({
  children,
  size = "md",
  weight = "normal",
  color = "default",
  truncate = false,
  className = "",
  ...props
}: TextProps) {
  return (
    <p
      className={`
        ${sizeStyles[size]}
        ${weightStyles[weight]}
        ${colorStyles[color]}
        leading-relaxed
        ${truncate ? "truncate" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </p>
  );
}
