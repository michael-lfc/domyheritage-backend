import type { TextareaHTMLAttributes } from "react";

export type TextareaVariant =
  | "outline"
  | "filled"
  | "flushed";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;

  error?: string;

  helperText?: string;

  variant?: TextareaVariant;

  fullWidth?: boolean;

  resize?: boolean;
}
