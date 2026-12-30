import type { HTMLAttributes, ReactNode } from "react";

export interface DropdownItem {
  label: string;

  onClick?: () => void;
}

export interface DropdownProps
  extends HTMLAttributes<HTMLDivElement> {
  trigger: ReactNode;

  items: DropdownItem[];
}
