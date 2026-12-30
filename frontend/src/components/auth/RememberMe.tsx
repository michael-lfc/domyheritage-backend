// src/components/auth/RememberMe.tsx

import { Link } from "react-router-dom";

interface RememberMeProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  forgotPasswordLink?: string;
}

const RememberMe = ({
  checked,
  onChange,
  forgotPasswordLink = "/forgot-password",
}: RememberMeProps) => {
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-2 focus:ring-primary"
        />

        <span className="text-sm text-on-surface-variant">
          Remember me
        </span>
      </label>

      <Link
        to={forgotPasswordLink}
        className="text-sm font-medium text-primary transition-colors hover:underline"
      >
        Forgot Password?
      </Link>
    </div>
  );
};

export default RememberMe;
