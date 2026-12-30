import type { HTMLAttributes, ReactNode } from "react";


export type SectionBackground =
  | "transparent"
  | "white"
  | "gray"
  | "primary"
  | "dark";


export type SectionSpacing =
  | "none"
  | "sm"
  | "md"
  | "lg"
  | "xl";


export interface SectionProps
  extends HTMLAttributes<HTMLElement> {
  children: ReactNode;


  background?: SectionBackground;


  spacing?: SectionSpacing;


  fullHeight?: boolean;
}
