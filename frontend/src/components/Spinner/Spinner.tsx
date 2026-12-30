import type { SpinnerProps } from "./Spinner.types";
import { sizeStyles } from "./Spinner.styles";

export default function Spinner({
  size = "md",
  className = "",
  ...props
}: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`
        inline-block
        animate-spin
        rounded-full
        border-4
        border-gray-300
        border-t-blue-600
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    />
  );
}
