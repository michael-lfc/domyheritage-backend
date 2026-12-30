import type { IconProps } from "./Icon.types";
import {
  colorStyles,
  sizeStyles,
} from "./Icon.styles";

export default function Icon({
  icon: IconComponent,
  size = "md",
  color = "default",
  strokeWidth = 2,
  className = "",
  ...props
}: IconProps) {
  return (
    <span
      className={`inline-flex items-center justify-center ${className}`}
      {...props}
    >
      <IconComponent
        className={`
          shrink-0
          ${sizeStyles[size]}
          ${colorStyles[color]}
        `}
        strokeWidth={strokeWidth}
      />
    </span>
  );
}
