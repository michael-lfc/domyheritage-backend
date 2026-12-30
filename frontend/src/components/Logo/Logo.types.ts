import type { AnchorHTMLAttributes } from "react";

export type LogoSize =
  | "sm"
  | "md"
  | "lg"
  | "xl";

export interface LogoProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  src?: string;
  alt?: string;
  text?: string;
  size?: LogoSize;
  href?: string;
}
