import type { InputHTMLAttributes } from "react";

export interface FileUploadProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;

  helperText?: string;

  error?: string;

  accept?: string;

  multiple?: boolean;
}
