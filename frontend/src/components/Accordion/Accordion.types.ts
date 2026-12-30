import type { HTMLAttributes, ReactNode } from "react";

export interface AccordionItem {
  title: string;

  content: ReactNode;
}

export interface AccordionProps
  extends HTMLAttributes<HTMLDivElement> {
  items: AccordionItem[];

  defaultOpen?: number;
}
