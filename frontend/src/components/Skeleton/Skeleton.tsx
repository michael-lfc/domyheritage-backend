import type { SkeletonProps } from "./Skeleton.types";
import { variantStyles } from "./Skeleton.styles";

export default function Skeleton({
  width = "100%",
  height = "1rem",
  variant = "rounded",
  className = "",
  style,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={`
        animate-pulse
        bg-gray-200
        ${variantStyles[variant]}
        ${className}
      `}
      style={{
        width,
        height,
        ...style,
      }}
      {...props}
    />
  );
}
