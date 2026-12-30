import {
  sizeStyles,
  variantStyles,
} from "./Tag.styles";

import type { TagProps } from "./Tag.types";

export default function Tag({
  children,
  variant = "primary",
  size = "md",
  rounded = true,
  className = "",
  ...props
}: TagProps) {
  return (
    <span
      className={`
        inline-flex
        items-center
        justify-center
        border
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
