import type { SelectProps } from "./Select.types";
import { variantStyles } from "./Select.styles";

export default function Select({
  label,
  helperText,
  error,
  options,
  placeholder,
  variant = "outline",
  fullWidth = true,
  className = "",
  id,
  ...props
}: SelectProps) {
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

      <select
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
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>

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
