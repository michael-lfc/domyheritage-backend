import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Phone, User } from "lucide-react";
import { GoogleOAuthProvider } from "@react-oauth/google";

import api from "../../services/api";
import {
  getBackendRole,
  saveSelectedRole,
} from "../../utils/roleConfig";
import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import AuthInput from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import PrimaryButton from "../../components/auth/PrimaryButton";
import SocialButtons from "../../components/auth/SocialButtons";
import TermsCheckbox from "../../components/auth/TermsCheckbox";
import TrustBadges from "../../components/auth/TrustBadges";

interface SignupUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  avatar?: string | null;
}

interface SignupResponse {
  success: boolean;
  data: {
    message: string;
    email: string;
    user: SignupUser;
  };
}

interface GoogleAuthData {
  access_token?: string;
  refresh_token?: string;
  user?: SignupUser;
}

interface ApiError extends Error {
  status?: number;
  data?: {
    success?: boolean;
    statusCode?: number;
    message?: string | string[];
    error?: string;
    data?: {
      message?: string | string[];
    };
  };
}

const VALID_SIGNUP_ROLES = [
  "user",
  "agent",
  "landlord",
  "tenant",
  "developer",
  "investor",
] as const;

const ROLE_STORAGE_KEY = "domyheritage_selected_role";

const normalizeRole = (
  role: string | null | undefined,
): string => {
  const normalized = (role ?? "").trim().toLowerCase();

  // Buyer is an experience label; the backend role is "user".
  return getBackendRole(
    normalized === "buyer" ? "user" : normalized,
  ).trim().toLowerCase();
};

const isValidSignupRole = (
  role: string | null | undefined,
): boolean =>
  (VALID_SIGNUP_ROLES as readonly string[]).includes(
    normalizeRole(role),
  );

const isRoleValidationError = (message: string): boolean =>
  /role\s+must\s+be\s+one\s+of\s*:/i.test(message) ||
  (/role/i.test(message) &&
    /must be one of|invalid role|unsupported role/i.test(message));

const getErrorMessage = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return "Unable to create your account. Please try again.";
  }

  const apiError = error as ApiError;
  const message =
    apiError.data?.message ??
    apiError.data?.data?.message ??
    apiError.data?.error ??
    apiError.message;

  return Array.isArray(message) ? message.join(" · ") : message;
};

const routeUserByRole = (
  role: string | null | undefined,
  navigate: ReturnType<typeof useNavigate>,
) => {
  const normalizedRole = normalizeRole(role);

  switch (normalizedRole) {
    case "investor":
      navigate("/invest", { replace: true });
      return;

    case "landlord":
      navigate("/landlord", { replace: true });
      return;

    case "tenant":
      navigate("/tenant-dashboard", { replace: true });
      return;

    case "agent":
      navigate("/agent-collaboration-portal", { replace: true });
      return;

    case "developer":
      navigate("/developer-dashboard", { replace: true });
      return;

    case "user":
      navigate("/dashboard", { replace: true });
      return;

    default:
      localStorage.removeItem(ROLE_STORAGE_KEY);
      navigate("/select-role", { replace: true });
  }
};

const normalizePhone = (raw: string): string => {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) return "";

  if (trimmed.startsWith("+") && digits.startsWith("234")) {
    return `+${digits}`;
  }

  if (digits.startsWith("234")) {
    return `+${digits}`;
  }

  if (digits.startsWith("0")) {
    return `+234${digits.slice(1)}`;
  }

  return `+234${digits}`;
};

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  const roleFromQuery = new URLSearchParams(location.search).get("role");
  const savedRole = localStorage.getItem(ROLE_STORAGE_KEY);

  // A role explicitly supplied in the URL takes priority.
  const selectedRole = normalizeRole(roleFromQuery || savedRole);
  const validSelectedRole = isValidSignupRole(selectedRole);

  useEffect(() => {
    if (!validSelectedRole) {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      navigate("/select-role", { replace: true });
      return;
    }

    // Keep URL, shared role configuration and local storage consistent.
    saveSelectedRole(selectedRole);

    if (roleFromQuery !== selectedRole) {
      const nextSearch = new URLSearchParams(location.search);
      nextSearch.set("role", selectedRole);

      navigate(
        {
          pathname: location.pathname,
          search: `?${nextSearch.toString()}`,
          hash: location.hash,
        },
        { replace: true },
      );
    }
  }, [
    validSelectedRole,
    selectedRole,
    roleFromQuery,
    location.pathname,
    location.search,
    location.hash,
    navigate,
  ]);

  const completeGoogleAuthentication = (
    googleData: GoogleAuthData,
  ) => {
    if (!googleData.access_token) {
      setApiError(
        "Google authentication succeeded, but the server did not return an access token.",
      );
      return;
    }

    const authenticatedRole = normalizeRole(googleData.user?.role);

    // Do not route a successful authentication with an unknown role.
    if (!isValidSignupRole(authenticatedRole)) {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      navigate("/select-role", { replace: true });
      return;
    }

    localStorage.setItem("access_token", googleData.access_token);

    if (googleData.refresh_token) {
      localStorage.setItem("refresh_token", googleData.refresh_token);
    } else {
      localStorage.removeItem("refresh_token");
    }

    if (googleData.user) {
      localStorage.setItem("user", JSON.stringify(googleData.user));
      localStorage.setItem("domyheritage_role", authenticatedRole);
    }

    saveSelectedRole(authenticatedRole);
    localStorage.setItem("remember_me", "true");

    sessionStorage.removeItem("pending_login_email");
    sessionStorage.removeItem("pending_login_remember_me");
    sessionStorage.removeItem("otp_purpose");
    localStorage.removeItem("domyheritage_pending_email");

    routeUserByRole(authenticatedRole, navigate);
  };

  const handleGoogleSuccess = (googleData: GoogleAuthData) => {
    setGoogleLoading(false);
    setApiError("");

    if (!validSelectedRole) {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      navigate("/select-role", { replace: true });
      return;
    }

    completeGoogleAuthentication(googleData);
  };

  const handleGoogleError = (message: string) => {
    setGoogleLoading(false);
    setApiError(message);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError("");

    const backendSignupRole = normalizeRole(selectedRole);

    if (!isValidSignupRole(backendSignupRole)) {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      navigate("/select-role", { replace: true });
      return;
    }

    if (!acceptedTerms) {
      setTermsError("Please accept the Terms & Privacy Policy.");
      return;
    }

    const normalizedPhone = normalizePhone(phone);

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setApiError(
        "Please enter a valid phone number in international format, e.g. +2348012345678.",
      );
      return;
    }

    setTermsError("");
    setIsLoading(true);

    try {
      const signupPayload = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone: normalizedPhone,
        password,
        terms_accepted: true,
        role: backendSignupRole,
        delivery_method: "email",
      };

      const response = await api<SignupResponse>("/user/signup", {
        method: "POST",
        body: JSON.stringify(signupPayload),
      });

      if (
        response?.success !== true ||
        !response.data?.email ||
        !response.data?.user?.id
      ) {
        throw new Error(
          response?.data?.message ||
            "The server did not return a valid registration response.",
        );
      }

      const registeredEmail = response.data.email;
      const registeredRole = normalizeRole(response.data.user.role);

      if (!isValidSignupRole(registeredRole)) {
        localStorage.removeItem(ROLE_STORAGE_KEY);
        navigate("/select-role", { replace: true });
        return;
      }

      saveSelectedRole(registeredRole);
      localStorage.setItem("domyheritage_role", registeredRole);
      localStorage.setItem(
        "domyheritage_pending_email",
        registeredEmail,
      );

      sessionStorage.removeItem("pending_login_email");
      sessionStorage.removeItem("pending_login_remember_me");
      sessionStorage.removeItem("otp_purpose");

      navigate("/verify-otp", {
        state: {
          email: registeredEmail,
          purpose: "register",
          role: registeredRole,
        },
      });
    } catch (error: unknown) {
      console.error("Signup error:", error);

      const apiError = error as ApiError;
      const message = getErrorMessage(error);

      if (isRoleValidationError(message)) {
        localStorage.removeItem(ROLE_STORAGE_KEY);
        navigate("/select-role", { replace: true });
        return;
      }

      if (apiError?.status === 409) {
        setApiError(
          message ||
            "This email address or phone number is already in use.",
        );
        return;
      }

      if (apiError?.status === 400) {
        setApiError(
          message ||
            "Please check your information and accept the Terms & Privacy Policy.",
        );
        return;
      }

      if (apiError?.status === 503) {
        setApiError(
          message ||
            "The registration service is temporarily unavailable. Please try again.",
        );
        return;
      }

      setApiError(
        message || "Unable to create your account. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Avoid rendering or submitting registration with a missing role.
  if (!validSelectedRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <p className="text-sm font-medium text-[#424751]">
          Redirecting you to role selection...
        </p>
      </div>
    );
  }

  const content = (
    <AuthLayout>
      <div className="w-full max-w-6xl px-5 py-10">
        <AuthHeader />

        <AuthCard>
          <AuthBrandPanel
            title="Create Account"
            description="Start investing in premium real estate opportunities with DomyHeritage."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                Create Account
              </h2>
              <p className="mt-2 text-on-surface-variant">
                Secure your financial future today.
              </p>
              <p className="mt-2 text-sm text-on-surface-variant">
                Selected role:{" "}
                <span className="font-semibold text-primary">
                  {selectedRole === "user" ? "Buyer" : selectedRole}
                </span>
              </p>
            </div>

            <div className="mt-4">
              <SocialButtons
                disabled={isLoading || googleLoading}
                onGoogleSuccess={handleGoogleSuccess}
                onGoogleError={handleGoogleError}
                mode="signup"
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

            {apiError && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {apiError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <AuthInput
                label="First Name"
                type="text"
                icon={User}
                placeholder="John"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                disabled={isLoading || googleLoading}
                required
              />

              <AuthInput
                label="Last Name"
                type="text"
                icon={User}
                placeholder="Doe"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                disabled={isLoading || googleLoading}
                required
              />

              <AuthInput
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isLoading || googleLoading}
                required
              />

              <AuthInput
                label="Phone Number"
                type="tel"
                icon={Phone}
                placeholder="+2348012345678"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={isLoading || googleLoading}
                required
              />

              <PasswordInput
                label="Password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isLoading || googleLoading}
                required
              />

              <TermsCheckbox
                checked={acceptedTerms}
                onChange={(checked) => {
                  setAcceptedTerms(checked);
                  if (checked) setTermsError("");
                }}
                error={termsError}
              />

              <PrimaryButton
                type="submit"
                disabled={isLoading || googleLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Creating Account...
                  </span>
                ) : (
                  "Get Started"
                )}
              </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-on-surface-variant">
              Already a member?{" "}
              <Link
                to="/login"
                className="font-semibold text-primary hover:underline"
              >
                Log In
              </Link>
            </p>

            <p className="mt-4 text-center text-sm text-on-surface-variant">
              Wrong role?{" "}
              <Link
                to="/select-role"
                className="font-semibold text-primary hover:underline"
              >
                Change role
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );

  return googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>
      {content}
    </GoogleOAuthProvider>
  ) : (
    content
  );
};

export default Register;
