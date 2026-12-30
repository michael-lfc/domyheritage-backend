import type { HTMLAttributes, ReactNode } from "react";

export interface NavbarProps
  extends HTMLAttributes<HTMLElement> {
  logo?: ReactNode;

  children?: ReactNode;

  actions?: ReactNode;

  sticky?: boolean;
}
