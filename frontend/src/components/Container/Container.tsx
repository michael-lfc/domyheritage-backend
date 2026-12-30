import type { ContainerProps } from "./Container.types";
import { containerSizes } from "./Container.styles";

export default function Container({
  children,
  size = "xl",
  centered = true,
  fluid = false,
  className = "",
  ...props
}: ContainerProps) {
  return (
    <div
      className={`
        ${fluid ? "w-full" : containerSizes[size]}
        ${centered ? "mx-auto" : ""}
        w-full
        px-margin-mobile
        md:px-8
        lg:px-margin-desktop
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
