import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Phone, User } from "lucide-react";
import { GoogleOAuthProvider } from "@react-oauth/google";

import api from "../../services/api";
import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import AuthInput from "../../components/auth/AuthInput";
import PasswordInput from "../../components/auth/PasswordInput";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TermsCheckbox from "../../components/auth/TermsCheckbox";
import TrustBadges from "../../components/auth/TrustBadges";

interface SignupData {
  message?: string;
  email?: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    avatar?: string | null;
  };
}

interface SignupResponse {
  success?: boolean;
  data?: SignupData;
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

const normalizePhone = (raw: string): string => {
  const digits = raw.replace(/\D/g, "");

  if (!digits) return "";
  if (digits.startsWith("234")) return `+${digits}`;
  if (digits.startsWith("0")) return `+234${digits.slice(1)}`;

  return `+234${digits}`;
};

const RegisterTwo = () => {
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
  const [apiError, setApiError] = useState("");

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  useEffect(() => {
    const invitationVerified =
      sessionStorage.getItem("admin_invitation_verified") ===
      "true";

    const invitationEmail =
      sessionStorage.getItem("admin_invitation_email") || "";

    const stateEmail =
      (
        location.state as
          | {
              email?: string;
              adminInvitationVerified?: boolean;
            }
          | null
      )?.email || "";

    if (!invitationVerified) {
      navigate("/admin/register", { replace: true });
      return;
    }

    const verifiedEmail =
      invitationEmail || stateEmail;

    if (!verifiedEmail) {
      sessionStorage.removeItem(
        "admin_invitation_verified",
      );
      sessionStorage.removeItem(
        "admin_invitation_email",
      );
      sessionStorage.removeItem(
        "admin_registration_role",
      );

      navigate("/admin/register", { replace: true });
      return;
    }

    setEmail(verifiedEmail);
  }, [location.state, navigate]);

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setApiError("");

    if (!acceptedTerms) {
      setTermsError(
        "Please accept the Terms & Privacy Policy.",
      );
      return;
    }

    const normalizedPhone = normalizePhone(phone);

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setApiError(
        "Please enter a valid phone number in E.164 format, e.g. +2348012345678.",
      );
      return;
    }

    const invitationVerified =
      sessionStorage.getItem(
        "admin_invitation_verified",
      ) === "true";

    const registrationRole =
      sessionStorage.getItem(
        "admin_registration_role",
      );

    const invitationEmail =
      sessionStorage.getItem(
        "admin_invitation_email",
      ) || "";

    if (
      !invitationVerified ||
      registrationRole !== "admin" ||
      !invitationEmail
    ) {
      setApiError(
        "Your administrator invitation could not be validated. Please start again.",
      );
      return;
    }

    const normalizedEmail =
      email.trim().toLowerCase();

    if (normalizedEmail !== invitationEmail.toLowerCase()) {
      setApiError(
        "The email address must match the administrator invitation.",
      );
      return;
    }

    setTermsError("");
    setIsLoading(true);

    try {
      /*
       * Admin registration uses the normal signup endpoint,
       * but explicitly sends role: "admin".
       *
       * The invitation has already been verified by
       * AdminRegister.tsx.
       */
      const signupPayload = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        password,
        terms_accepted: acceptedTerms,
        delivery_method: "email",
        role: "admin",
      };

      console.log("Admin signup payload:", {
        ...signupPayload,
        password: "[HIDDEN]",
      });

      const response =
        await api<SignupResponse>(
          "/user/signup",
          {
            method: "POST",
            body: JSON.stringify(
              signupPayload,
            ),
          },
        );

      console.log(
        "Admin signup response:",
        response,
      );

      const registeredEmail =
        response?.data?.email ||
        normalizedEmail;

      /*
       * Preserve the email for the existing VerifyOTP flow.
       */
      localStorage.setItem(
        "domyheritage_pending_email",
        registeredEmail,
      );

      sessionStorage.removeItem(
        "pending_login_email",
      );

      sessionStorage.removeItem(
        "pending_login_remember_me",
      );

      sessionStorage.removeItem(
        "otp_purpose",
      );

      /*
       * Keep the admin role available until registration
       * verification is completed.
       */
      sessionStorage.setItem(
        "admin_registration_role",
        "admin",
      );

      navigate("/verify-otp", {
        state: {
          email: registeredEmail,
          purpose: "register",
          role: "admin",
          adminRegistration: true,
        },
      });
    } catch (error: unknown) {
      console.error(
        "Admin signup error:",
        error,
      );

      const apiError =
        error as ApiError;

      const rawMessage = (
        apiError?.data?.message ||
        apiError?.data?.data?.message ||
        apiError?.data?.error ||
        apiError?.message ||
        ""
      ) as string | string[];

      const backendMessage =
        Array.isArray(rawMessage)
          ? rawMessage.join(" · ")
          : rawMessage;

      if (apiError?.status === 409) {
        setApiError(
          backendMessage ||
            "This email address is already in use.",
        );
        return;
      }

      if (apiError?.status === 400) {
        setApiError(
          backendMessage ||
            "Please check your information and make sure you have accepted the Terms & Privacy Policy.",
        );
        return;
      }

      setApiError(
        backendMessage ||
          "Unable to create your administrator account. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const content = (
    <AuthLayout>
      <div className="w-full max-w-6xl px-5 py-10">
        <AuthHeader />

        <AuthCard>
          <AuthBrandPanel
            title="Create Admin Account"
            description="Complete your administrator account registration."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-primary">
                Create Admin Account
              </h2>

              <p className="mt-2 text-on-surface-variant">
                Your administrator invitation has been
                verified. Complete your account details below.
              </p>
            </div>

            <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              Administrator invitation verified.
            </div>

            {apiError && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {apiError}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              <AuthInput
                label="First Name"
                type="text"
                icon={User}
                placeholder="John"
                value={firstName}
                onChange={(e) =>
                  setFirstName(e.target.value)
                }
                disabled={isLoading}
                required
              />

              <AuthInput
                label="Last Name"
                type="text"
                icon={User}
                placeholder="Doe"
                value={lastName}
                onChange={(e) =>
                  setLastName(e.target.value)
                }
                disabled={isLoading}
                required
              />

              <AuthInput
                label="Admin Email"
                type="email"
                icon={Mail}
                placeholder="name@example.com"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                disabled
                required
              />

              <AuthInput
                label="Phone Number"
                type="tel"
                icon={Phone}
                placeholder="+2348012345678"
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value)
                }
                disabled={isLoading}
                required
              />

              <PasswordInput
                label="Password"
                placeholder="••••••••"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                disabled={isLoading}
                required
              />

              <TermsCheckbox
                checked={acceptedTerms}
                onChange={(checked) => {
                  setAcceptedTerms(checked);

                  if (checked) {
                    setTermsError("");
                  }
                }}
                error={termsError}
              />

              <PrimaryButton
                type="submit"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Creating Admin Account...
                  </span>
                ) : (
                  "Create Admin Account"
                )}
              </PrimaryButton>
            </form>

            <p className="mt-8 text-center text-on-surface-variant">
              Already have an admin account?{" "}
              <Link
                to="/admin/login"
                className="font-semibold text-primary hover:underline"
              >
                Admin Login
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );

  /*
   * Google authentication is intentionally not included here.
   *
   * Admin accounts must use the verified administrator
   * invitation + email/password registration flow.
   */
  return googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>
      {content}
    </GoogleOAuthProvider>
  ) : (
    content
  );
};

export default RegisterTwo;
