import { X } from "lucide-react";

import Icon from "../Icon";

import {
  selectedStyles,
  variantStyles,
} from "./Chip.styles";

import type { ChipProps } from "./Chip.types";

export default function Chip({
  children,
  variant = "filled",
  selected = false,
  removable = false,
  onRemove,
  className = "",
  ...props
}: ChipProps) {
  return (
    <button
      type="button"
      className={`
        inline-flex
        items-center
        gap-2
        rounded-full
        px-3
        py-1.5
        text-sm
        transition
        ${variantStyles[variant]}
        ${selected ? selectedStyles : ""}
        ${className}
      `}
      {...props}
    >
      <span>{children}</span>

      {removable && (
        <span
          onClick={(event) => {
            event.stopPropagation();
            onRemove?.();
          }}
        >
          <Icon icon={X} size="sm" />
        </span>
      )}
    </button>
  );
}
