import { useEffect, useState } from "react";
import {
  useLocation,
  useNavigate,
  Link,
} from "react-router-dom";

import api from "../../services/api";

import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";

interface VerifyResponse {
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

interface ResendOtpResponse {
  success?: boolean;
  data?: {
    message?: string;
    email?: string;
  };
  message?: string;
}

interface LoginUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  avatar: string | null;
}

interface LoginResponse {
  success?: boolean;
  data?: {
    message?: string;
    user?: LoginUser;
    access_token?: string;
    refresh_token?: string;
  };
  message?: string;
  error?: string;
}

type OtpPurpose =
  | "register"
  | "login-verification"
  | "password-reset";

interface LocationState {
  email?: string;
  purpose?: OtpPurpose;
}

const VerifyOTP = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as LocationState | null;

  /*
   * ------------------------------------------------------------
   * EMAIL
   * ------------------------------------------------------------
   *
   * Password reset has priority here.
   *
   * This means that even if otp_purpose was accidentally removed
   * or is stale, the existence of password_reset_email identifies
   * this as the Forgot Password flow.
   */
  const passwordResetEmail =
    sessionStorage.getItem("password_reset_email") || "";

  const storedPendingEmail =
    localStorage.getItem("domyheritage_pending_email") || "";

  const sessionLoginEmail =
    sessionStorage.getItem("pending_login_email") || "";

  const email =
    passwordResetEmail ||
    state?.email ||
    storedPendingEmail ||
    sessionLoginEmail ||
    "";

  /*
   * ------------------------------------------------------------
   * OTP PURPOSE
   * ------------------------------------------------------------
   *
   * Password reset is detected first.
   *
   * This prevents the Forgot Password flow from accidentally
   * falling through to registration verification.
   */
  const storedPurpose =
    sessionStorage.getItem("otp_purpose") as
      | OtpPurpose
      | null;

  const purpose: OtpPurpose =
    passwordResetEmail
      ? "password-reset"
      : state?.purpose ||
        storedPurpose ||
        "register";

  const [otp, setOtp] = useState("");

  const [isLoading, setIsLoading] =
    useState(false);

  const [isResending, setIsResending] =
    useState(false);

  const [resendCooldown, setResendCooldown] =
    useState(0);

  const [errorMessage, setErrorMessage] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  /*
   * ------------------------------------------------------------
   * Redirect if there is no email
   * ------------------------------------------------------------
   */
  useEffect(() => {
    if (!email) {
      navigate("/register", {
        replace: true,
      });
    }
  }, [email, navigate]);

  /*
   * ------------------------------------------------------------
   * Resend OTP countdown
   * ------------------------------------------------------------
   */
  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setResendCooldown((previous) => {
        if (previous <= 1) {
          window.clearInterval(timer);
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [resendCooldown]);

  /*
   * ------------------------------------------------------------
   * OTP input
   * ------------------------------------------------------------
   */
  const handleOtpChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value
      .replace(/\D/g, "")
      .slice(0, 6);

    setOtp(value);
    setErrorMessage("");
  };

  /*
   * ------------------------------------------------------------
   * COMPLETE PENDING LOGIN
   * ------------------------------------------------------------
   *
   * Used only for:
   *
   * Login
   *   -> account not verified
   *   -> OTP
   *   -> login again
   *   -> dashboard
   */
  const completePendingLogin = async (
    normalizedEmail: string,
  ) => {
    const pendingEmail =
      sessionStorage.getItem(
        "pending_login_email",
      );

    const pendingPassword =
      sessionStorage.getItem(
        "pending_login_password",
      );

    const pendingRememberMe =
      sessionStorage.getItem(
        "pending_login_remember_me",
      ) === "true";

    if (!pendingEmail || !pendingPassword) {
      throw new Error(
        "Your login session could not be restored. Please log in again.",
      );
    }

    const loginResponse =
      await api<LoginResponse>(
        "/user/login",
        {
          method: "POST",
          body: JSON.stringify({
            email:
              pendingEmail ||
              normalizedEmail,
            password: pendingPassword,
          }),
        },
      );

    const loginData =
      loginResponse?.data;

    if (!loginData?.access_token) {
      throw new Error(
        "Login succeeded but no access token was returned.",
      );
    }

    localStorage.setItem(
      "access_token",
      loginData.access_token,
    );

    if (loginData.refresh_token) {
      localStorage.setItem(
        "refresh_token",
        loginData.refresh_token,
      );
    }

    if (loginData.user) {
      localStorage.setItem(
        "user",
        JSON.stringify(loginData.user),
      );
    }

    localStorage.setItem(
      "remember_me",
      String(pendingRememberMe),
    );

    sessionStorage.removeItem(
      "pending_login_email",
    );

    sessionStorage.removeItem(
      "pending_login_password",
    );

    sessionStorage.removeItem(
      "pending_login_remember_me",
    );

    sessionStorage.removeItem(
      "otp_purpose",
    );

    navigate("/dashboard", {
      replace: true,
    });
  };

  /*
   * ------------------------------------------------------------
   * VERIFY OTP
   * ------------------------------------------------------------
   */
  const handleVerify = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (!email) {
      setErrorMessage(
        "Your email could not be found. Please start the process again.",
      );
      return;
    }

    if (otp.length !== 6) {
      setErrorMessage(
        "Please enter the 6-digit OTP sent to your email.",
      );
      return;
    }

    setIsLoading(true);

    try {
      const normalizedEmail =
        email.trim().toLowerCase();

      /*
       * --------------------------------------------------------
       * PASSWORD RESET
       * --------------------------------------------------------
       *
       * IMPORTANT:
       *
       * Forgot Password uses:
       *
       * PATCH /user/verify-user
       *
       * NOT:
       *
       * PATCH /user/verify
       *
       * The normal /user/verify endpoint can return messages such
       * as "Email already verified", which is not the desired
       * password-reset UX.
       */
      const isPasswordReset =
        purpose === "password-reset";

      const requestBody = {
        email: normalizedEmail,
        userOtp: otp,
      };

      console.log(
        "Verifying OTP:",
        {
          purpose,
          endpoint: isPasswordReset
            ? "/user/verify-user"
            : "/user/verify",
          email: normalizedEmail,
        },
      );

      const response =
        await api<VerifyResponse>(
          isPasswordReset
            ? "/user/verify-user"
            : "/user/verify",
          {
            method: "PATCH",
            body: JSON.stringify(
              requestBody,
            ),
          },
        );

      console.log(
        "OTP verification response:",
        response,
      );

      /*
       * --------------------------------------------------------
       * FLOW 1: FORGOT PASSWORD
       * --------------------------------------------------------
       *
       * OTP verified
       *      ↓
       * /reset-password
       *
       * Do NOT show the backend message here.
       *
       * In particular, never show:
       *
       * "Email already verified"
       *
       * because this is not an email-verification journey.
       */
      if (isPasswordReset) {
        /*
         * Keep the verified OTP available for the
         * reset-password request.
         *
         * The backend requires userOtp again when
         * PATCH /user/reset-password is called.
         */
        sessionStorage.setItem(
          "password_reset_email",
          normalizedEmail,
        );

        sessionStorage.setItem(
          "password_reset_otp",
          otp,
        );

        sessionStorage.setItem(
          "password_reset_verified",
          "true",
        );

        sessionStorage.removeItem(
          "otp_purpose",
        );

        setSuccessMessage(
          "OTP verified successfully. Redirecting to reset your password...",
        );

        window.setTimeout(() => {
          navigate("/reset-password", {
            replace: true,
            state: {
              email: normalizedEmail,
              otpVerified: true,
            },
          });
        }, 700);

        return;
      }

      /*
       * --------------------------------------------------------
       * FLOW 2: LOGIN VERIFICATION
       * --------------------------------------------------------
       */
      if (
        purpose ===
        "login-verification"
      ) {
        setSuccessMessage(
          "Email verified successfully. Signing you in...",
        );

        await completePendingLogin(
          normalizedEmail,
        );

        return;
      }

      /*
       * --------------------------------------------------------
       * FLOW 3: REGISTRATION
       * --------------------------------------------------------
       */
      const message =
        response?.data?.data?.message ||
        response?.data?.message ||
        response?.message ||
        "Your account has been verified successfully.";

      setSuccessMessage(message);

      localStorage.removeItem(
        "domyheritage_pending_email",
      );

      sessionStorage.removeItem(
        "otp_purpose",
      );

      window.setTimeout(() => {
        navigate("/login", {
          replace: true,
          state: {
            email: normalizedEmail,
            message:
              "Your account has been verified. Please log in.",
          },
        });
      }, 1200);
    } catch (error: unknown) {
      console.error(
        "OTP verification error:",
        error,
      );

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify your account. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  /*
   * ------------------------------------------------------------
   * RESEND OTP
   * ------------------------------------------------------------
   *
   * Works for:
   *
   * - registration
   * - login verification
   * - password reset
   */
  const handleResendOtp = async () => {
    setErrorMessage("");
    setSuccessMessage("");

    if (!email) {
      setErrorMessage(
        "Your email could not be found. Please start the process again.",
      );
      return;
    }

    if (
      resendCooldown > 0 ||
      isResending
    ) {
      return;
    }

    setIsResending(true);

    try {
      const normalizedEmail =
        email.trim().toLowerCase();

      console.log(
        "Resending OTP for:",
        normalizedEmail,
      );

      const response =
        await api<ResendOtpResponse>(
          "/user/resend-otp",
          {
            method: "POST",
            body: JSON.stringify({
              email: normalizedEmail,
            }),
          },
        );

      console.log(
        "Resend OTP response:",
        response,
      );

      const message =
        response?.data?.message ||
        response?.message ||
        "A new 6-digit OTP has been sent to your email.";

      setSuccessMessage(message);
      setResendCooldown(60);
      setOtp("");
    } catch (error: unknown) {
      console.error(
        "Resend OTP error:",
        error,
      );

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to resend the OTP. Please try again.",
      );
    } finally {
      setIsResending(false);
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
            title={
              purpose === "password-reset"
                ? "Reset Your Password"
                : "Verify Your Email"
            }
            description={
              purpose === "password-reset"
                ? "Enter the verification code we sent to your email to continue resetting your password."
                : "Enter the verification code we sent to your email address."
            }
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                {purpose === "password-reset"
                  ? "Verify OTP"
                  : "Verify Your Email"}
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Enter the 6-digit OTP sent to:
              </p>

              <p className="mt-1 break-all font-semibold text-primary">
                {email}
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {successMessage}
              </div>
            )}

            <form
              onSubmit={handleVerify}
              className="space-y-6"
            >
              <div>
                <label
                  htmlFor="otp"
                  className="mb-2 block text-sm font-medium text-on-surface"
                >
                  Verification Code
                </label>

                <input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={handleOtpChange}
                  disabled={
                    isLoading ||
                    isResending
                  }
                  placeholder="123456"
                  className="w-full rounded-xl border border-outline-variant bg-white px-4 py-4 text-center text-2xl font-bold tracking-[0.4em] text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  required
                />
              </div>

              <PrimaryButton
                type="submit"
                disabled={
                  isLoading ||
                  isResending ||
                  otp.length !== 6
                }
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Verifying...
                  </span>
                ) : purpose ===
                  "password-reset" ? (
                  "Verify & Continue"
                ) : (
                  "Verify Account"
                )}
              </PrimaryButton>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-on-surface-variant">
                Didn't receive the OTP?
              </p>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={
                  isResending ||
                  resendCooldown > 0 ||
                  isLoading
                }
                className="mt-2 font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
              >
                {isResending ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Sending...
                  </span>
                ) : resendCooldown > 0 ? (
                  `Resend OTP in ${resendCooldown}s`
                ) : (
                  "Resend OTP"
                )}
              </button>
            </div>

            <p className="mt-8 text-center text-on-surface-variant">
              Entered the wrong email?{" "}
              <Link
                to={
                  purpose ===
                  "password-reset"
                    ? "/forgot-password"
                    : "/register"
                }
                className="font-semibold text-primary hover:underline"
              >
                {purpose ===
                "password-reset"
                  ? "Try Again"
                  : "Register Again"}
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );
};

export default VerifyOTP;
