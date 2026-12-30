import type { HTMLAttributes, ReactNode } from "react";


export type TextSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl";


export type TextWeight =
  | "light"
  | "normal"
  | "medium"
  | "semibold"
  | "bold";


export type TextColor =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "muted"
  | "white";


export interface TextProps
  extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;


  size?: TextSize;


  weight?: TextWeight;


  color?: TextColor;


  truncate?: boolean;
}
