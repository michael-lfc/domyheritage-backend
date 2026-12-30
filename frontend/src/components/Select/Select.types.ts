import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
  label: string;
  value: string;
}

export type SelectVariant =
  | "outline"
  | "filled"
  | "flushed";

export interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;

  helperText?: string;

  error?: string;

  options: SelectOption[];

  variant?: SelectVariant;

  fullWidth?: boolean;

  placeholder?: string;
}
