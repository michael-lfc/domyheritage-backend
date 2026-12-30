import type { HTMLAttributes } from "react";

export type SkeletonVariant =
  | "rounded"
  | "circular"
  | "text";

export interface SkeletonProps
  extends HTMLAttributes<HTMLDivElement> {
  width?: string;

  height?: string;

  variant?: SkeletonVariant;
}
