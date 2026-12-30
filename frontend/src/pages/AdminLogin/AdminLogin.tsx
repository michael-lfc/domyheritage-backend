import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ShieldCheck } from "lucide-react";

import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import AuthInput from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import RememberMe from "../../components/auth/RememberMe";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";
import api from "../../services/api";

interface AdminLoginUser {
  id: string;
  first_name?: string;
  last_name?: string;
  email: string;
  role: string;
  avatar?: string | null;
}

interface AdminLoginData {
  message?: string | string[];
  user?: AdminLoginUser;
  access_token?: string;
  refresh_token?: string;
  data?: AdminLoginData;
}

interface AdminLoginResponse {
  success?: boolean;
  data?: AdminLoginData;
  user?: AdminLoginUser;
  access_token?: string;
  refresh_token?: string;
  message?: string | string[];
  error?: string;
}

interface ApiError extends Error {
  status?: number;
  data?: {
    message?: string | string[];
    error?: string;
    data?: {
      message?: string | string[];
    };
  };
}

const getErrorMessage = (
  message?: string | string[],
): string => {
  if (Array.isArray(message)) {
    return message.join(", ");
  }

  return message || "";
};

const clearAdminAuthentication = () => {
  [
    "access_token",
    "refresh_token",
    "user",
    "role",
    "domyheritage_backend_role",
    "domyheritage_role",
    "domyheritage_active_role",
    "domyheritage_selected_role",
  ].forEach((key) => localStorage.removeItem(key));
};

const AdminLogin = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const completeAdminAuthentication = (
    response: AdminLoginResponse,
  ) => {
    const loginData = response?.data?.data ?? response?.data;

    const user =
      loginData?.user ??
      response?.user;

    const accessToken =
      loginData?.access_token ??
      response?.access_token;

    const refreshToken =
      loginData?.refresh_token ??
      response?.refresh_token;

    if (!accessToken || !user) {
      setError(
        "The server did not return a complete authentication session. Please verify the login response with the backend.",
      );
      return;
    }

    if (
      String(user.role || "").trim().toLowerCase() !== "admin"
    ) {
      clearAdminAuthentication();

      setError(
        "This account is not authorized to access the administration portal.",
      );
      return;
    }

    localStorage.setItem("access_token", accessToken);

    if (refreshToken) {
      localStorage.setItem("refresh_token", refreshToken);
    } else {
      localStorage.removeItem("refresh_token");
    }

    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("role", "admin");
    localStorage.setItem("domyheritage_backend_role", "admin");
    localStorage.setItem("remember_me", String(rememberMe));

    localStorage.removeItem("domyheritage_role");
    localStorage.removeItem("domyheritage_active_role");
    localStorage.removeItem("domyheritage_selected_role");
    localStorage.removeItem("domyheritage_pending_email");

    sessionStorage.removeItem("pending_login_email");
    sessionStorage.removeItem("pending_login_password");
    sessionStorage.removeItem("pending_login_remember_me");
    sessionStorage.removeItem("otp_purpose");

    window.dispatchEvent(new Event("domyheritage:login"));

    // Make password change available immediately after authentication.
    navigate("/admin/change-password", {
      replace: true,
      state: {
        passwordChangePrompt: true,
      },
    });
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail) {
      setError("Please enter your administrator email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      const response = await api<AdminLoginResponse>(
        "/user/login",
        {
          method: "POST",
          body: JSON.stringify({
            email: trimmedEmail,
            password,
          }),
        },
      );

      completeAdminAuthentication(response);
    } catch (err) {
      const apiError = err as ApiError;

      const backendMessage =
        getErrorMessage(apiError?.data?.message) ||
        getErrorMessage(apiError?.data?.data?.message) ||
        apiError?.data?.error ||
        apiError?.message ||
        "";

      const normalizedMessage = backendMessage.toLowerCase();

      const isNotVerified =
        normalizedMessage.includes("not verified") ||
        normalizedMessage.includes("not_verify") ||
        normalizedMessage.includes("verify your email") ||
        normalizedMessage.includes("verify your phone") ||
        normalizedMessage.includes("email verification") ||
        normalizedMessage.includes("phone verification");

      if (apiError.status === 401 && isNotVerified) {
        try {
          await api("/user/resend-otp", {
            method: "POST",
            body: JSON.stringify({
              email: trimmedEmail,
              delivery_method: "email",
            }),
          });

          sessionStorage.setItem("pending_login_email", trimmedEmail);
          sessionStorage.setItem("pending_login_password", password);
          sessionStorage.setItem(
            "pending_login_remember_me",
            String(rememberMe),
          );
          sessionStorage.setItem("otp_purpose", "login-verification");

          navigate("/verify-otp", {
            state: {
              email: trimmedEmail,
              purpose: "login-verification",
              adminLogin: true,
            },
          });

          return;
        } catch (resendError) {
          const resendApiError = resendError as ApiError;

          setError(
            getErrorMessage(resendApiError?.data?.message) ||
              getErrorMessage(resendApiError?.data?.data?.message) ||
              resendApiError?.data?.error ||
              resendApiError?.message ||
              "Unable to resend verification OTP.",
          );

          return;
        }
      }

      if (apiError.status === 401) {
        setError(backendMessage || "Invalid email or password.");
        return;
      }

      if (apiError.status === 403) {
        setError(
          backendMessage ||
            "This account does not have administrator privileges.",
        );
        return;
      }

      setError(
        backendMessage ||
          "Unable to sign in to the administration portal. Please try again.",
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
            title="Admin Portal"
            description="Sign in securely to manage DomyHeritage administration."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck size={26} aria-hidden="true" />
              </div>

              <h2 className="text-3xl font-bold text-primary">
                Administrator Login
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Sign in with your authorized administrator account.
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

            <form onSubmit={handleSubmit} className="space-y-5">
              <AuthInput
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="admin@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={loading}
                required
              />

              <PasswordInput
                label="Password"
                placeholder="Enter your administrator password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
                required
              />

              <RememberMe
                checked={rememberMe}
                onChange={setRememberMe}
              />

              <PrimaryButton type="submit" disabled={loading}>
                {loading ? "Signing In..." : "Sign In"}
              </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-on-surface-variant">
              Need a normal account?{" "}
              <Link
                to="/login"
                className="font-semibold text-primary hover:underline"
              >
                Normal Login
              </Link>
            </p>

            <p className="mt-3 text-center text-sm text-on-surface-variant">
              Administrator accounts must have the{" "}
              <strong>admin</strong> role.
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );
};

export default AdminLogin;
