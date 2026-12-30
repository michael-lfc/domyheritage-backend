import {
  sizeStyles,
  variantStyles,
} from "./Badge.styles";

import type { BadgeProps } from "./Badge.types";

export default function Badge({
  children,
  variant = "primary",
  size = "md",
  rounded = true,
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`
        inline-flex
        items-center
        justify-center
        font-medium
        ${
          rounded
            ? "rounded-full"
            : "rounded-md"
        }
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {children}
    </span>
  );
}
