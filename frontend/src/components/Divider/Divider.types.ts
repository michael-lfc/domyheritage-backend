import type { HTMLAttributes } from "react";

export type DividerOrientation =
  | "horizontal"
  | "vertical";

export type DividerColor =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger";

export type DividerSpacing =
  | "0"
  | "2"
  | "4"
  | "6"
  | "8";

export interface DividerProps
  extends HTMLAttributes<HTMLHRElement> {
  orientation?: DividerOrientation;

  color?: DividerColor;

  spacing?: DividerSpacing;

  thickness?: 1 | 2 | 4;
}
