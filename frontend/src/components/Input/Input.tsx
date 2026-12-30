import type { InputProps } from "./Input.types";
import { variantStyles } from "./Input.styles";

export default function Input({
  label,
  error,
  helperText,
  variant = "outline",
  fullWidth = true,
  className = "",
  id,
  ...props
}: InputProps) {
  return (
    <div className={fullWidth ? "w-full" : ""}>
      {label && (
        <label
          htmlFor={id}
          className="mb-2 block text-sm font-medium text-gray-700"
        >
          {label}
        </label>
      )}

      <input
        id={id}
        className={`
          w-full
          rounded-lg
          px-4
          py-3
          outline-none
          transition-colors
          ${variantStyles[variant]}
          ${error ? "border-red-500" : ""}
          ${className}
        `}
        aria-invalid={!!error}
        {...props}
      />

      {error ? (
        <p className="mt-1 text-sm text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-sm text-gray-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
