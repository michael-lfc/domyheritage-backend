import {
  itemStyles,
  spacingStyles,
} from "./List.styles";

import type {
  ListItemProps,
  ListProps,
} from "./List.types";

export default function List({
  children,
  ordered = false,
  spacing = "md",
  className = "",
  ...props
}: ListProps) {
  const Component = ordered ? "ol" : "ul";

  return (
    <Component
      className={`
        ${spacingStyles[spacing]}
        ${className}
      `}
      {...props}
    >
      {children}
    </Component>
  );
}

export function ListItem({
  children,
  className = "",
  ...props
}: ListItemProps) {
  return (
    <li
      className={`
        ${itemStyles}
        ${className}
      `}
      {...props}
    >
      {children}
    </li>
  );
}
