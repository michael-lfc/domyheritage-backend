import { X } from "lucide-react";

import Button from "../Button";
import Icon from "../Icon";

import { placementStyles } from "./Drawer.styles";
import type { DrawerProps } from "./Drawer.types";

export default function Drawer({
  open,
  title,
  children,
  placement = "right",
  onClose,
  className = "",
  ...props
}: DrawerProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40">
      <div
        className={`
          fixed
          bg-white
          shadow-xl
          p-6
          overflow-auto
          ${placementStyles[placement]}
          ${className}
        `}
        {...props}
      >
        <div className="mb-6 flex items-center justify-between">
          {title && (
            <h2 className="text-xl font-semibold">
              {title}
            </h2>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <Icon icon={X} />
          </Button>
        </div>

        {children}
      </div>
    </div>
  );
}
