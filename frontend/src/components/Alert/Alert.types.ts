import type { HTMLAttributes, ReactNode } from "react";

export type AlertVariant =
  | "success"
  | "error"
  | "warning"
  | "info";

export interface AlertProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  children: ReactNode;
  variant?: AlertVariant;
  closable?: boolean;
}
