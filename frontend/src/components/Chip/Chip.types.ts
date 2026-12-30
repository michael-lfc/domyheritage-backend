import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ChipVariant =
  | "filled"
  | "outlined";

export interface ChipProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;

  variant?: ChipVariant;

  selected?: boolean;

  removable?: boolean;

  onRemove?: () => void;
}
