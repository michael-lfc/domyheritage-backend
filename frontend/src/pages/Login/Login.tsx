import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { GoogleOAuthProvider } from "@react-oauth/google";

import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import AuthInput from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import RememberMe from "../../components/auth/RememberMe";
import SocialButtons from "../../components/auth/SocialButtons";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";
import api from "../../services/api";

interface LoginUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  avatar: string | null;
}

interface LoginData {
  message?: string;
  user?: LoginUser;
  access_token?: string;
  refresh_token?: string;
}

interface LoginResponse {
  success?: boolean;
  data?: LoginData;
  message?: string;
  error?: string;
}

interface ApiError extends Error {
  status?: number;
  data?: {
    success?: boolean;
    statusCode?: number;
    message?: string;
    error?: string;
    data?: {
      message?: string;
    };
  };
}

const Login = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const googleClientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  const completeAuthentication = (
    loginData: LoginData,
    remember: boolean,
  ) => {
    if (!loginData.access_token) {
      setError(
        "Authentication succeeded, but the server did not return an access token.",
      );
      return;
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
    } else {
      localStorage.removeItem("refresh_token");
    }

    if (loginData.user) {
      localStorage.setItem(
        "user",
        JSON.stringify(loginData.user),
      );

      if (loginData.user.role) {
        localStorage.setItem(
          "domyheritage_backend_role",
          loginData.user.role,
        );
      }
    }

    /*
     * Clear the previous session's selected role.
     * The user must choose a role again after login.
     */
    localStorage.removeItem("domyheritage_role");
    localStorage.removeItem("domyheritage_active_role");
    localStorage.removeItem("domyheritage_selected_role");

    localStorage.setItem(
      "remember_me",
      String(remember),
    );

    sessionStorage.removeItem(
      "pending_login_email",
    );

    sessionStorage.removeItem(
      "pending_login_remember_me",
    );

    sessionStorage.removeItem("otp_purpose");

    localStorage.removeItem(
      "domyheritage_pending_email",
    );

    window.dispatchEvent(
      new Event("domyheritage:login"),
    );

    /*
     * Do not route according to the backend role.
     * Let the user select the role for this session.
     */
    navigate("/select-role-two", {
      replace: true,
    });
  };

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setError("");

    const trimmedEmail =
      email.trim().toLowerCase();

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      const response =
        await api<LoginResponse>(
          "/user/login",
          {
            method: "POST",
            body: JSON.stringify({
              email: trimmedEmail,
              password,
            }),
          },
        );

      console.log(
        "Login response:",
        response,
      );

      const loginData =
        response?.data;

      if (!loginData?.access_token) {
        setError(
          "Login succeeded, but the server did not return an access token.",
        );
        return;
      }

      completeAuthentication(
        loginData,
        rememberMe,
      );
    } catch (err) {
      console.error(
        "Login error:",
        err,
      );

      const apiError =
        err as ApiError;

      const backendMessage =
        apiError?.data?.message ||
        apiError?.data?.data?.message ||
        apiError?.data?.error ||
        apiError?.message ||
        "";

      const normalizedMessage =
        backendMessage.toLowerCase();

      const isNotVerified =
        normalizedMessage.includes(
          "not verified",
        ) ||
        normalizedMessage.includes(
          "not_verify",
        ) ||
        normalizedMessage.includes(
          "email not verified",
        ) ||
        normalizedMessage.includes(
          "verify your email",
        ) ||
        normalizedMessage.includes(
          "email verification",
        ) ||
        normalizedMessage.includes(
          "user not verified",
        );

      if (
        apiError?.status === 401 &&
        isNotVerified
      ) {
        try {
          await api(
            "/user/resend-otp",
            {
              method: "POST",
              body: JSON.stringify({
                email: trimmedEmail,
              }),
            },
          );

          sessionStorage.setItem(
            "pending_login_email",
            trimmedEmail,
          );

          sessionStorage.setItem(
            "pending_login_remember_me",
            String(rememberMe),
          );

          sessionStorage.setItem(
            "otp_purpose",
            "login-verification",
          );

          navigate(
            "/verify-otp",
            {
              state: {
                email: trimmedEmail,
                purpose:
                  "login-verification",
              },
            },
          );

          return;
        } catch (resendError) {
          console.error(
            "Resend OTP error:",
            resendError,
          );

          const resendApiError =
            resendError as ApiError;

          setError(
            resendApiError?.data
              ?.message ||
              resendApiError?.data
                ?.data?.message ||
              resendApiError?.data
                ?.error ||
              resendApiError?.message ||
              "Unable to resend verification OTP.",
          );

          return;
        }
      }

      if (apiError?.status === 401) {
        setError(
          backendMessage ||
            "Invalid email or password.",
        );
        return;
      }

      setError(
        backendMessage ||
          "Unable to sign in. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = (
    data: {
      user?: LoginUser;
      access_token?: string;
      refresh_token?: string;
      message?: string;
    },
  ) => {
    setGoogleLoading(false);
    setError("");

    completeAuthentication(
      data,
      rememberMe,
    );
  };

  const handleGoogleError = (
    message: string,
  ) => {
    setGoogleLoading(false);
    setError(message);
  };

  const content = (
    <AuthLayout>
      <div className="w-full max-w-6xl px-5 py-10">
        <AuthHeader />

        <AuthCard>
          <AuthBrandPanel
            title="Welcome Back"
            description="Sign in securely to access your DomyHeritage dashboard."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                Welcome Back
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Sign in to access your DomyHeritage dashboard.
              </p>
            </div>

            <div className="mt-4">
              <SocialButtons
                disabled={
                  loading ||
                  googleLoading
                }
                onGoogleSuccess={
                  handleGoogleSuccess
                }
                onGoogleError={
                  handleGoogleError
                }
                mode="signin"
              />
            </div>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-outline-variant" />
              </div>

              <div className="relative flex justify-center">
                <span className="bg-white px-4 text-xs font-medium tracking-widest text-on-surface-variant">
                  OR CONTINUE WITH
                </span>
              </div>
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
                  setEmail(
                    e.target.value,
                  )
                }
                disabled={
                  loading ||
                  googleLoading
                }
                required
              />

              <PasswordInput
                label="Password"
                placeholder="••••••••"
                value={password}
                onChange={(e) =>
                  setPassword(
                    e.target.value,
                  )
                }
                disabled={
                  loading ||
                  googleLoading
                }
                required
              />

              <RememberMe
                checked={rememberMe}
                onChange={
                  setRememberMe
                }
              />

              <PrimaryButton
                type="submit"
                disabled={
                  loading ||
                  googleLoading
                }
              >
                {loading
                  ? "Signing In..."
                  : "Sign In"}
              </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-on-surface-variant">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-primary hover:underline"
              >
                Get Started
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );

  return googleClientId ? (
    <GoogleOAuthProvider
      clientId={googleClientId}
    >
      {content}
    </GoogleOAuthProvider>
  ) : (
    content
  );
};

export default Login;
