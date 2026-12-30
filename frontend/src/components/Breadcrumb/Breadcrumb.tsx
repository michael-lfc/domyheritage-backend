import Text from "../Text";
import type { BreadcrumbProps } from "./Breadcrumb.types";

export default function Breadcrumb({
  items,
  separator = "/",
  className = "",
  ...props
}: BreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={className}
      {...props}
    >
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) => (
          <li
            key={item.label}
            className="flex items-center gap-2"
          >
            {item.href ? (
              <a
                href={item.href}
                className="text-blue-600 hover:underline"
              >
                <Text>{item.label}</Text>
              </a>
            ) : (
              <Text>{item.label}</Text>
            )}

            {index < items.length - 1 && (
              <span className="text-gray-400">
                {separator}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
