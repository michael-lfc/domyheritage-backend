import { X } from "lucide-react";
import { useEffect, useState } from "react";

import Icon from "../Icon";
import Text from "../Text";

import { variantStyles } from "./Toast.styles";
import type { ToastProps } from "./Toast.types";

export default function Toast({
  title,
  children,
  variant = "info",
  duration = 3000,
  onClose,
  className = "",
  ...props
}: ToastProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onClose?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      className={`
        fixed
        right-6
        top-6
        z-50
        w-80
        rounded-lg
        border
        p-4
        shadow-lg
        ${variantStyles[variant]}
        ${className}
      `}
      {...props}
    >
      <button
        type="button"
        onClick={() => {
          setVisible(false);
          onClose?.();
        }}
        className="absolute right-3 top-3"
        aria-label="Close toast"
      >
        <Icon icon={X} />
      </button>

      {title && (
        <h4 className="mb-1 font-semibold">
          {title}
        </h4>
      )}

      <Text>{children}</Text>
    </div>
  );
}
