import Container from "../Container";
import Divider from "../Divider";
import Flex from "../Flex";
import Logo from "../Logo";
import Text from "../Text";

import type { FooterProps } from "./Footer.types";

export default function Footer({
  logo,
  children,
  copyright,
  className = "",
  ...props
}: FooterProps) {
  return (
    <footer
      className={`
        bg-gray-900
        text-white
        py-10
        ${className}
      `}
      {...props}
    >
      <Container>
        <Flex
          justify="between"
          align="center"
          className="mb-8"
        >
          {logo ?? <Logo />}

          {children}
        </Flex>

        <Divider />

        <div className="mt-6">
          {copyright ?? (
            <Text className="text-gray-400">
              © {new Date().getFullYear()} All rights reserved.
            </Text>
          )}
        </div>
      </Container>
    </footer>
  );
}
