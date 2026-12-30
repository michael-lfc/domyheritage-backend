import type { HTMLAttributes, ReactNode } from "react";

export interface SidebarProps
  extends HTMLAttributes<HTMLElement> {
  logo?: ReactNode;

  children?: ReactNode;

  footer?: ReactNode;

  width?: "sm" | "md" | "lg";
}
