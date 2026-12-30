import type { TooltipProps } from "./Tooltip.types";
import { positionStyles } from "./Tooltip.styles";

export default function Tooltip({
  content,
  children,
  position = "top",
  className = "",
  ...props
}: TooltipProps) {
  return (
    <div
      className={`group relative inline-flex ${className}`}
      {...props}
    >
      {children}

      <div
        className={`
          absolute
          z-50
          hidden
          whitespace-nowrap
          rounded-md
          bg-gray-900
          px-3
          py-2
          text-sm
          text-white
          group-hover:block
          group-focus-within:block
          ${positionStyles[position]}
        `}
        role="tooltip"
      >
        {content}
      </div>
    </div>
  );
}
