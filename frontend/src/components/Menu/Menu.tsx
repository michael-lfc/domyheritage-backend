import type { MenuProps } from "./Menu.types";

export default function Menu({
  items,
  direction = "vertical",
  className = "",
  ...props
}: MenuProps) {
  return (
    <nav
      className={className}
      {...props}
    >
      <ul
        className={
          direction === "vertical"
            ? "space-y-1"
            : "flex items-center gap-4"
        }
      >
        {items.map((item) => (
          <li key={item.label}>
            <a
              href={item.href}
              onClick={item.onClick}
              className={`
                flex
                items-center
                gap-3
                rounded-lg
                px-4
                py-2
                transition-colors
                ${
                  item.active
                    ? "bg-blue-600 text-white"
                    : "hover:bg-gray-100"
                }
              `}
            >
              {item.icon}

              <span>{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
