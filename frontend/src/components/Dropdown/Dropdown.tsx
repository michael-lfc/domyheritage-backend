import { useState } from "react";

import type { DropdownProps } from "./Dropdown.types";

export default function Dropdown({
  trigger,
  items,
  className = "",
  ...props
}: DropdownProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`relative inline-block ${className}`}
      {...props}
    >
      <div
        onClick={() => setOpen((prev) => !prev)}
        className="cursor-pointer"
      >
        {trigger}
      </div>

      {open && (
        <div
          className="
            absolute
            right-0
            mt-2
            min-w-48
            rounded-lg
            border
            bg-white
            shadow-lg
            z-50
          "
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.onClick?.();
                setOpen(false);
              }}
              className="
                block
                w-full
                px-4
                py-3
                text-left
                hover:bg-gray-100
              "
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
