import type { SwitchProps } from "./Switch.types";


export default function Switch({
  id,
  label,
  helperText,
  error,
  className = "",
  ...props
}: SwitchProps) {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="flex items-center justify-between gap-4 cursor-pointer"
      >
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


        <div className="relative">
          <input
            id={id}
            type="checkbox"
            className="peer sr-only"
            aria-invalid={!!error}
            {...props}
          />


          <div
            className="
              h-6
              w-11
              rounded-full
              bg-gray-300
              transition-colors
              peer-checked:bg-blue-600
            "
          />


          <div
            className="
              absolute
              left-1
              top-1
              h-4
              w-4
              rounded-full
              bg-white
              transition-transform
              peer-checked:translate-x-5
            "
          />
        </div>
      </label>
    </div>
  );
}
