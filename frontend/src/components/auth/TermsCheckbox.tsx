// src/components/auth/TermsCheckbox.tsx

import { Link } from "react-router-dom";

interface TermsCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}

const TermsCheckbox = ({
  checked,
  onChange,
  error,
}: TermsCheckboxProps) => {
  return (
    <div className="space-y-2">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 h-5 w-5 rounded border-outline-variant text-primary focus:ring-2 focus:ring-primary"
        />

        <span className="text-sm leading-6 text-on-surface-variant">
          I agree to the{" "}
          <Link
            to="/terms"
            className="font-medium text-primary hover:underline"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            to="/privacy"
            className="font-medium text-primary hover:underline"
          >
            Privacy Policy
          </Link>
          , and consent to identity verification.
        </span>
      </label>

      {error && (
        <p className="pl-8 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
};

export default TermsCheckbox;
