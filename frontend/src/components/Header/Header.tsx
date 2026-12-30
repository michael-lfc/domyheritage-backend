import Flex from "../Flex";
import Heading from "../Heading";
import Text from "../Text";

import type { HeaderProps } from "./Header.types";

export default function Header({
  title,
  subtitle,
  actions,
  className = "",
  ...props
}: HeaderProps) {
  return (
    <header
      className={`py-6 ${className}`}
      {...props}
    >
      <Flex
        justify="between"
        align="center"
      >
        <div>
          <Heading level={1}>
            {title}
          </Heading>

          {subtitle && (
            <Text className="mt-2 text-gray-500">
              {subtitle}
            </Text>
          )}
        </div>

        {actions && (
          <Flex gap="3">
            {actions}
          </Flex>
        )}
      </Flex>
    </header>
  );
}
