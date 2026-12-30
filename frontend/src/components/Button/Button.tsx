import type { ButtonProps } from "./Button.types";

const variantClasses = {
  primary:
    "bg-primary text-white hover:bg-primary-container border border-primary",

  secondary:
    "bg-tertiary text-white hover:opacity-90",

  outline:
    "border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-white",

  ghost:
    "bg-transparent text-primary hover:bg-primary/10",

  danger:
    "bg-red-600 text-white hover:bg-red-700",

  success:
    "bg-green-600 text-white hover:bg-green-700",

  custom: "",
};

const sizeClasses = {
  sm: "px-4 py-2 text-sm",

  md: "px-6 py-3 text-base",

  lg: "px-8 py-4 text-lg",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`
        inline-flex
        items-center
        justify-center
        gap-2
        rounded-property
        font-semibold
        transition-all
        duration-300
        ease-in-out
        focus:outline-none
        focus:ring-2
        focus:ring-primary/30
        active:scale-[0.98]
        disabled:cursor-not-allowed
        disabled:opacity-50
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${fullWidth ? "w-full" : ""}
        ${className}
      `}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <svg
          className="h-5 w-5 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
            opacity="0.25"
          />
          <path
            fill="currentColor"
            d="M22 12A10 10 0 0012 2v4a6 6 0 016 6h4z"
          />
        </svg>
      ) : (
        <>
          {leftIcon}
          {children}
          {rightIcon}
        </>
      )}
    </button>
  );
}
