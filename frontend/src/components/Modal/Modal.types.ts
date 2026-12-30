import type { HTMLAttributes, ReactNode } from "react";

export interface ModalProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  open: boolean;
  title?: ReactNode;
  children: ReactNode;
  onClose: () => void;
}
