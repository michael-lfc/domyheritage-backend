import { ChevronDown } from "lucide-react";
import { useState } from "react";

import Icon from "../Icon";
import type { AccordionProps } from "./Accordion.types";

export default function Accordion({
  items,
  defaultOpen = -1,
  className = "",
  ...props
}: AccordionProps) {
  const [openIndex, setOpenIndex] = useState(defaultOpen);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? -1 : index);
  };

  return (
    <div
      className={`space-y-2 ${className}`}
      {...props}
    >
      {items.map((item, index) => (
        <div
          key={item.title}
          className="rounded-lg border"
        >
          <button
            type="button"
            onClick={() => toggle(index)}
            className="
              flex
              w-full
              items-center
              justify-between
              px-4
              py-4
              text-left
            "
          >
            <span className="font-medium">
              {item.title}
            </span>

            <Icon
              icon={ChevronDown}
              className={
                openIndex === index
                  ? "rotate-180 transition-transform"
                  : "transition-transform"
              }
            />
          </button>

          {openIndex === index && (
            <div className="border-t px-4 py-4">
              {item.content}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
