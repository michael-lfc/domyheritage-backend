import type { TextareaProps } from "./Textarea.types";
import { variantStyles } from "./Textarea.styles";

export default function Textarea({
  label,
  error,
  helperText,
  variant = "outline",
  fullWidth = true,
  resize = true,
  className = "",
  id,
  rows = 5,
  ...props
}: TextareaProps) {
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

      <textarea
        id={id}
        rows={rows}
        className={`
          w-full
          rounded-lg
          px-4
          py-3
          outline-none
          transition-colors
          ${variantStyles[variant]}
          ${resize ? "resize-y" : "resize-none"}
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
