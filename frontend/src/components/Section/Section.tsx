import type { SectionProps } from "./Section.types";
import {
  backgroundStyles,
  spacingStyles,
} from "./Section.styles";


export default function Section({
  children,
  background = "transparent",
  spacing = "lg",
  fullHeight = false,
  className = "",
  ...props
}: SectionProps) {
  return (
    <section
      className={`
        ${backgroundStyles[background]}
        ${spacingStyles[spacing]}
        ${fullHeight ? "min-h-screen" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </section>
  );
}
