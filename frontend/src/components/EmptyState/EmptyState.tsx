import Heading from "../Heading";
import Text from "../Text";

import type { EmptyStateProps } from "./EmptyState.types";

export default function EmptyState({
  title,
  description,
  icon,
  action,
  className = "",
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={`
        flex
        flex-col
        items-center
        justify-center
        rounded-lg
        border
        border-dashed
        p-10
        text-center
        ${className}
      `}
      {...props}
    >
      {icon && (
        <div className="mb-4">
          {icon}
        </div>
      )}

      <Heading level={3}>
        {title}
      </Heading>

      {description && (
        <Text className="mt-2 max-w-md text-gray-500">
          {description}
        </Text>
      )}

      {action && (
        <div className="mt-6">
          {action}
        </div>
      )}
    </div>
  );
}
