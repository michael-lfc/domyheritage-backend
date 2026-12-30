import type { HTMLAttributes } from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbProps
  extends HTMLAttributes<HTMLElement> {
  items: BreadcrumbItem[];

  separator?: string;
}
