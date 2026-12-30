import { X } from "lucide-react";

import Button from "../Button";
import Card from "../Card";
import Icon from "../Icon";

import type { ModalProps } from "./Modal.types";

export default function Modal({
  open,
  title,
  children,
  onClose,
  className = "",
  ...props
}: ModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="
        fixed
        inset-0
        z-50
        flex
        items-center
        justify-center
        bg-black/50
        p-4
      "
    >
      <div
        className={`
          w-full
          max-w-lg
          ${className}
        `}
        {...props}
      >
        <Card>
          <div className="mb-4 flex items-center justify-between">
            {title && (
              <h2 className="text-xl font-semibold">
                {title}
              </h2>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              aria-label="Close"
            >
              <Icon icon={X} />
            </Button>
          </div>

          <div>
            {children}
          </div>
        </Card>
      </div>
    </div>
  );
}
