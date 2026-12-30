// src/pages/ForgotPassword/ForgotPassword.tsx

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";

import api from "../../services/api";

import AuthLayout from "../../containers/desktop/AuthLayout";

import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import AuthInput from "../../components/auth/AuthInput";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";

interface ForgotPasswordResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      message?: string;
    };
    message?: string;
  };
  message?: string;
}

const ForgotPassword = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setError("");

    const normalizedEmail =
      email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError(
        "Please enter your email address.",
      );
      return;
    }

    try {
      setLoading(true);

      /*
       * ============================================================
       * FORGOT PASSWORD
       *
       * POST /api/v1/user/forgot-password
       *
       * Request:
       * {
       *   "email": "john@example.com"
       * }
       *
       * The backend sends the password-reset OTP
       * to the user's email.
       * ============================================================
       */
      const response =
        await api<ForgotPasswordResponse>(
          "/user/forgot-password",
          {
            method: "POST",
            body: JSON.stringify({
              email: normalizedEmail,
            }),
          },
        );

      console.log(
        "Forgot password response:",
        response,
      );

      /*
       * Store the email because it is needed by:
       *
       * /verify-otp
       *       ↓
       * PATCH /api/v1/user/verify-user
       *       ↓
       * /reset-password
       */
      sessionStorage.setItem(
        "password_reset_email",
        normalizedEmail,
      );

      /*
       * Tell VerifyOTP that this is the
       * PASSWORD RESET flow.
       *
       * This is important because VerifyOTP
       * must use:
       *
       * PATCH /api/v1/user/verify-user
       *
       * instead of:
       *
       * PATCH /api/v1/user/verify
       */
      sessionStorage.setItem(
        "otp_purpose",
        "password-reset",
      );

      /*
       * Navigate to the FRONTEND OTP page.
       *
       * /verify-otp is NOT the backend API.
       */
      navigate("/verify-otp", {
        state: {
          email: normalizedEmail,
          purpose: "password-reset",
        },
      });
    } catch (err: unknown) {
      console.error(
        "Forgot password error:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to send password reset OTP.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="w-full max-w-6xl px-5 py-10">
        <AuthHeader />

        <AuthCard>
          <AuthBrandPanel
            title="Forgot Password?"
            description="Enter your email address and we'll send you a verification code to reset your password."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                Forgot Password?
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Enter your registered email
                address to receive a password
                reset OTP.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <AuthInput
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="name@company.com"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                disabled={loading}
                required
              />

              <PrimaryButton
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Sending OTP..."
                  : "Send Reset OTP"}
              </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-on-surface-variant">
              Remember your password?{" "}
              <Link
                to="/login"
                className="font-semibold text-primary hover:underline"
              >
                Back to Login
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );
};

export default ForgotPassword;
