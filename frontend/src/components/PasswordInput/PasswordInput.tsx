import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import Input from "../Input";
import Icon from "../Icon";

import type { PasswordInputProps } from "./PasswordInput.types";

export default function PasswordInput({
  className = "",
  ...props
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={showPassword ? "text" : "password"}
        className={`pr-12 ${className}`}
      />

      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        className="
          absolute
          right-3
          top-1/2
          -translate-y-1/2
          text-gray-500
          hover:text-gray-700
          focus:outline-none
        "
        aria-label={
          showPassword ? "Hide password" : "Show password"
        }
      >
        <Icon
          icon={showPassword ? EyeOff : Eye}
          size="md"
        />
      </button>
    </div>
  );
}
