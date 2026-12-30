// src/components/auth/PasswordInput.tsx

import { useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

interface PasswordInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type"
  > {
  label?: string;
  error?: string;
}

const PasswordInput = ({
  label = "Password",
  error,
  className = "",
  ...props
}: PasswordInputProps) => {
  const [showPassword, setShowPassword] =
    useState(false);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-on-surface">
        {label}
      </label>

      <div className="relative">
        <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-outline" />

        <input
          {...props}
          type={showPassword ? "text" : "password"}
          className={`w-full rounded-xl border border-outline-variant bg-surface-container-low py-3 pl-12 pr-12 text-on-surface placeholder:text-on-surface-variant outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20 ${className}`}
        />

        <button
          type="button"
          aria-label={
            showPassword
              ? "Hide password"
              : "Show password"
          }
          onClick={() =>
            setShowPassword(!showPassword)
          }
          className="absolute right-4 top-1/2 -translate-y-1/2 text-outline transition-colors hover:text-primary"
        >
          {showPassword ? (
            <EyeOff size={20} />
          ) : (
            <Eye size={20} />
          )}
        </button>
      </div>

      {error && (
        <p className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
};

export default PasswordInput;
