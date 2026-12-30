// src/components/auth/PrimaryButton.tsx

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowRight } from "lucide-react";

interface PrimaryButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
  showArrow?: boolean;
}

const PrimaryButton = ({
  children,
  loading = false,
  fullWidth = true,
  showArrow = true,
  disabled,
  className = "",
  ...props
}: PrimaryButtonProps) => {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`
        inline-flex items-center justify-center gap-2
        rounded-xl bg-primary px-6 py-4
        font-semibold text-on-primary
        transition-all duration-200
        hover:shadow-lg
        active:scale-[0.98]
        disabled:cursor-not-allowed
        disabled:opacity-60
        ${fullWidth ? "w-full" : ""}
        ${className}
      `}
    >
      {loading ? (
        <>
          <svg
            className="h-5 w-5 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />

            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>

          <span>Loading...</span>
        </>
      ) : (
        <>
          <span>{children}</span>

          {showArrow && <ArrowRight size={18} />}
        </>
      )}
    </button>
  );
};

export default PrimaryButton;
