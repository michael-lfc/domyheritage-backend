import type { HTMLAttributes, ReactNode } from "react";

export type ToastVariant =
  | "success"
  | "error"
  | "warning"
  | "info";

export interface ToastProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  children: ReactNode;
  variant?: ToastVariant;
  duration?: number;
  onClose?: () => void;
}
