import type { HTMLAttributes, ReactNode } from "react";

export type StackDirection =
  | "vertical"
  | "horizontal";

export type StackSpacing =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "8"
  | "10"
  | "12";

export type StackAlign =
  | "start"
  | "center"
  | "end"
  | "stretch";

export interface StackProps
  extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;

  direction?: StackDirection;

  spacing?: StackSpacing;

  align?: StackAlign;

  fullWidth?: boolean;
}
