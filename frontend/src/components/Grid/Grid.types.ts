import type { HTMLAttributes, ReactNode } from "react";

export type GridColumns =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 12;

export type GridGap =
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

export interface GridProps
  extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;

  columns?: GridColumns;

  gap?: GridGap;
}
