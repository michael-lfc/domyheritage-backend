import type { InputHTMLAttributes } from "react";

export type InputVariant =
  | "outline"
  | "filled"
  | "flushed";

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;

  error?: string;

  helperText?: string;

  variant?: InputVariant;

  fullWidth?: boolean;
}
