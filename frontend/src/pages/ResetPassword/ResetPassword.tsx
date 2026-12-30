// src/pages/ResetPassword/ResetPassword.tsx

import { useState } from "react";
import {
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";

import api from "../../services/api";

import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import PasswordInput from "../../components/auth/PasswordInput";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";

interface ResetPasswordResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    message?: string;
    data?: {
      message?: string;
    };
  };
  message?: string;
  error?: string;
}

interface LocationState {
  email?: string;
  otpVerified?: boolean;
}

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const state =
    location.state as LocationState | null;

  /*
   * ------------------------------------------------------------
   * PASSWORD RESET EMAIL
   * ------------------------------------------------------------
   */
  const email =
    state?.email ||
    sessionStorage.getItem(
      "password_reset_email",
    ) ||
    "";

  /*
   * ------------------------------------------------------------
   * PASSWORD RESET OTP
   * ------------------------------------------------------------
   *
   * VerifyOTP stores the OTP here before redirecting.
   *
   * The backend requires this OTP again when calling:
   *
   * PATCH /user/reset-password
   */
  const userOtp =
    sessionStorage.getItem(
      "password_reset_otp",
    ) || "";

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  /*
   * ------------------------------------------------------------
   * SUBMIT
   * ------------------------------------------------------------
   */
  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!email) {
      setError(
        "Your password reset session has expired. Please request a new OTP.",
      );
      return;
    }

    if (!userOtp) {
      setError(
        "Your password reset verification has expired. Please request a new OTP.",
      );
      return;
    }

    if (userOtp.length !== 6) {
      setError(
        "Your password reset OTP is invalid. Please request a new OTP.",
      );
      return;
    }

    if (!password) {
      setError(
        "Please enter your new password.",
      );
      return;
    }

    if (password.length < 8) {
      setError(
        "Password must be at least 8 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "Passwords do not match.",
      );
      return;
    }

    try {
      setLoading(true);

      /*
       * --------------------------------------------------------
       * RESET PASSWORD
       * --------------------------------------------------------
       *
       * api.ts already contains /api/v1.
       *
       * Therefore the endpoint here is:
       *
       * /user/reset-password
       *
       * NOT:
       *
       * /api/v1/user/reset-password
       */
      const response =
        await api<ResetPasswordResponse>(
          "/user/reset-password",
          {
            method: "PATCH",
            body: JSON.stringify({
              email:
                email.trim().toLowerCase(),
              userOtp,
              password,
            }),
          },
        );

      const message =
        response?.data?.data?.message ||
        response?.data?.message ||
        response?.message ||
        "Password reset successfully.";

      setSuccess(message);

      /*
       * Password reset is complete.
       */
      sessionStorage.removeItem(
        "password_reset_email",
      );

      sessionStorage.removeItem(
        "password_reset_otp",
      );

      sessionStorage.removeItem(
        "password_reset_verified",
      );

      sessionStorage.removeItem(
        "otp_purpose",
      );

      /*
       * Return to login.
       */
      window.setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: {
            email:
              email.trim().toLowerCase(),
            message:
              "Your password has been reset successfully. Please log in with your new password.",
          },
        });
      }, 1200);
    } catch (err: unknown) {
      console.error(
        "Reset password error:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to reset password.",
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * ------------------------------------------------------------
   * UI
   * ------------------------------------------------------------
   */
  return (
    <AuthLayout>
      <div className="w-full max-w-6xl px-5 py-10">
        <AuthHeader />

        <AuthCard>
          <AuthBrandPanel
            title="Reset Password"
            description="Create a new secure password for your DomyHeritage account."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                Reset Password
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Enter your new password below.
              </p>

              {email && (
                <p className="mt-2 text-sm text-on-surface-variant">
                  Account:{" "}
                  <span className="font-medium">
                    {email}
                  </span>
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-600"
              >
                {success}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <PasswordInput
                label="New Password"
                placeholder="••••••••"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                disabled={loading}
              />

              <PasswordInput
                label="Confirm New Password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(
                    e.target.value,
                  )
                }
                disabled={loading}
              />

              <PrimaryButton
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Resetting Password..."
                  : "Reset Password"}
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

export default ResetPassword;
