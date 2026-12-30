import type { CardProps } from "./Card.types";
import {
  paddingStyles,
  variantStyles,
} from "./Card.styles";

export default function Card({
  children,
  variant = "default",
  padding = "md",
  hoverable = false,
  className = "",
  ...props
}: CardProps) {
  return (
    <div
      className={`
        rounded-xl
        transition-all
        duration-200
        ${variantStyles[variant]}
        ${paddingStyles[padding]}
        ${
          hoverable
            ? "hover:-translate-y-1 hover:shadow-xl"
            : ""
        }
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
