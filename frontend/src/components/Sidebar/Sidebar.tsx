import Divider from "../Divider";
import Logo from "../Logo";
import Stack from "../Stack";

import { widthStyles } from "./Sidebar.styles";
import type { SidebarProps } from "./Sidebar.types";

export default function Sidebar({
  logo,
  children,
  footer,
  width = "md",
  className = "",
  ...props
}: SidebarProps) {
  return (
    <aside
      className={`
        ${widthStyles[width]}
        min-h-screen
        border-r
        bg-white
        p-6
        ${className}
      `}
      {...props}
    >
      <Stack spacing="6">
        {logo ?? <Logo />}

        <Divider />

        <Stack spacing="2">
          {children}
        </Stack>

        {footer && (
          <>
            <Divider />

            {footer}
          </>
        )}
      </Stack>
    </aside>
  );
}
