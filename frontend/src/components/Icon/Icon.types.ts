import type { HTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

export type IconSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl";

export type IconColor =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "white"
  | "gold";

export interface IconProps
  extends HTMLAttributes<HTMLSpanElement> {
  icon: LucideIcon;
  size?: IconSize;
  color?: IconColor;
  strokeWidth?: number;
}
