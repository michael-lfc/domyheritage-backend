import { createElement } from "react";
import type { HeadingProps } from "./Heading.types";
import {
  headingColors,
  headingSizes,
} from "./Heading.styles";

export default function Heading({
  children,
  level = 2,
  color = "default",
  centered = false,
  className = "",
  ...props
}: HeadingProps) {
  return createElement(
    `h${level}`,
    {
      className: `
        ${headingSizes[level]}
        ${headingColors[color]}
        ${centered ? "text-center" : ""}
        tracking-tight
        ${className}
      `,
      ...props,
    },
    children
  );
}
