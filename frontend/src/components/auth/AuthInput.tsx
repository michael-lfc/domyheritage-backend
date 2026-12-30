// src/components/auth/AuthInput.tsx

import type { InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

interface AuthInputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: React.ElementType;
  error?: string;
  showPasswordToggle?: boolean;
  showPassword?: boolean;
  onTogglePassword?: () => void;
}

const AuthInput = ({
  label,
  icon: Icon,
  error,
  showPasswordToggle = false,
  showPassword = false,
  onTogglePassword,
  className = "",
  ...props
}: AuthInputProps) => {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-on-surface">
        {label}
      </label>

      <div className="relative">
        <Icon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-outline" />

        <input
          {...props}
          className={`w-full rounded-xl border border-outline-variant bg-surface-container-low py-3 pl-12 ${
            showPasswordToggle ? "pr-12" : "pr-4"
          } text-on-surface placeholder:text-on-surface-variant outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20 ${className}`}
        />

        {showPasswordToggle && (
          <button
            type="button"
            onClick={onTogglePassword}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-outline transition-colors hover:text-primary"
          >
            {showPassword ? (
              <EyeOff size={20} />
            ) : (
              <Eye size={20} />
            )}
          </button>
        )}
      </div>

      {error && (
        <p className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
};

export default AuthInput;
