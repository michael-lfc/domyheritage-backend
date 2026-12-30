import { X } from "lucide-react";
import { useState } from "react";

import Icon from "../Icon";
import Text from "../Text";

import { variantStyles } from "./Alert.styles";
import type { AlertProps } from "./Alert.types";

export default function Alert({
  title,
  children,
  variant = "info",
  closable = false,
  className = "",
  ...props
}: AlertProps) {
  const [visible, setVisible] = useState(true);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`
        relative
        rounded-lg
        border
        p-4
        ${variantStyles[variant]}
        ${className}
      `}
      {...props}
    >
      {closable && (
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="absolute right-4 top-4"
          aria-label="Close alert"
        >
          <Icon icon={X} />
        </button>
      )}

      {title && (
        <h4 className="mb-1 font-semibold">
          {title}
        </h4>
      )}

      <Text>{children}</Text>
    </div>
  );
}
