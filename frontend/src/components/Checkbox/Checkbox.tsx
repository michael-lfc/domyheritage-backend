import type { CheckboxProps } from "./Checkbox.types";

export default function Checkbox({
  id,
  label,
  helperText,
  error,
  className = "",
  ...props
}: CheckboxProps) {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="flex cursor-pointer items-start gap-3"
      >
        <input
          id={id}
          type="checkbox"
          className={`
            mt-1
            h-4
            w-4
            rounded
            border-gray-300
            text-blue-600
            focus:ring-blue-600
            ${className}
          `}
          aria-invalid={!!error}
          {...props}
        />

        <div>
          {label && (
            <p className="text-sm font-medium text-gray-700">
              {label}
            </p>
          )}

          {error ? (
            <p className="text-sm text-red-600">
              {error}
            </p>
          ) : helperText ? (
            <p className="text-sm text-gray-500">
              {helperText}
            </p>
          ) : null}
        </div>
      </label>
    </div>
  );
}
