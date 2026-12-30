import type { HTMLAttributes } from "react";

export interface ListProps
  extends HTMLAttributes<
    HTMLUListElement | HTMLOListElement
  > {
  ordered?: boolean;

  spacing?: "sm" | "md" | "lg";
}

export interface ListItemProps
  extends HTMLAttributes<HTMLLIElement> {}
