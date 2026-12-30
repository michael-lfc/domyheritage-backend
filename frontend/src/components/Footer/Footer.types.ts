import type { HTMLAttributes, ReactNode } from "react";

export interface FooterProps
  extends HTMLAttributes<HTMLElement> {
  logo?: ReactNode;

  children?: ReactNode;

  copyright?: ReactNode;
}
