import type { HTMLAttributes, ReactNode } from "react";

export interface TabItem {
  label: string;
  content: ReactNode;
}

export interface TabsProps
  extends HTMLAttributes<HTMLDivElement> {
  items: TabItem[];

  activeTab?: number;

  onTabChange?: (index: number) => void;
}
