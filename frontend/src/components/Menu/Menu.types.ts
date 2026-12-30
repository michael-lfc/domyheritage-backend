import type { HTMLAttributes, ReactNode } from "react";

export interface MenuItem {
  label: string;

  href?: string;

  icon?: ReactNode;

  active?: boolean;

  onClick?: () => void;
}

export interface MenuProps
  extends HTMLAttributes<HTMLElement> {
  items: MenuItem[];

  direction?: "vertical" | "horizontal";
}
