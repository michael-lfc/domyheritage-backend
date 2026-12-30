import type { HTMLAttributes, ReactNode } from "react";

export type DrawerPlacement =
  | "left"
  | "right"
  | "top"
  | "bottom";

export interface DrawerProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  open: boolean;
  title?: ReactNode;
  children: ReactNode;
  placement?: DrawerPlacement;
  onClose: () => void;
}
