import type { HTMLAttributes, ReactNode } from "react";

export type CardVariant =
  | "default"
  | "outlined"
  | "elevated"
  | "ghost";

export type CardPadding =
  | "none"
  | "sm"
  | "md"
  | "lg";

export interface CardProps
  extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;

  variant?: CardVariant;

  padding?: CardPadding;

  hoverable?: boolean;
}
