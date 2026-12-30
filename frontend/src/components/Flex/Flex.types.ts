import type { HTMLAttributes, ReactNode } from "react";

export type FlexDirection =
  | "row"
  | "row-reverse"
  | "col"
  | "col-reverse";

export type FlexAlign =
  | "start"
  | "center"
  | "end"
  | "stretch"
  | "baseline";

export type FlexJustify =
  | "start"
  | "center"
  | "end"
  | "between"
  | "around"
  | "evenly";

export type FlexWrap =
  | "nowrap"
  | "wrap"
  | "wrap-reverse";

export type FlexGap =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "8"
  | "10"
  | "12";

export interface FlexProps
  extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;

  direction?: FlexDirection;

  align?: FlexAlign;

  justify?: FlexJustify;

  wrap?: FlexWrap;

  gap?: FlexGap;

  fullWidth?: boolean;
}
