import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LockKeyhole, ShieldCheck, ArrowRight } from "lucide-react";

import AuthLayout from "../../containers/desktop/AuthLayout";
import AuthCard from "../../components/auth/AuthCard";
import AuthBrandPanel from "../../components/auth/AuthBrandPanel";
import AuthHeader from "../../components/auth/AuthHeader";
import PasswordInput from "../../components/auth/PasswordInput";
import PrimaryButton from "../../components/auth/PrimaryButton";
import TrustBadges from "../../components/auth/TrustBadges";
import api from "../../services/api";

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

interface ChangePasswordResponse {
  success?: boolean;
  data?: {
    message?: string | string[];
  };
  message?: string | string[];
}

const getErrorMessage = (
  message?: string | string[],
): string => {
  if (Array.isArray(message)) {
    return message.join(", ");
  }

  return message || "";
};

const AdminChangePassword = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const passwordChangePrompt = Boolean(
    (location.state as { passwordChangePrompt?: boolean } | null)
      ?.passwordChangePrompt,
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const goToAdmin = () => {
    navigate("/admin", { replace: true });
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!localStorage.getItem("access_token")) {
      navigate("/admin/login", { replace: true });
      return;
    }

    if (!currentPassword) {
      setError("Please enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Your new password must be at least 8 characters long.");
      return;
    }

    if (newPassword === currentPassword) {
      setError(
        "Your new password must be different from your current password.",
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await api<ChangePasswordResponse>(
        "/user/change-password",
        {
          method: "PATCH",
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
          }),
        },
      );

      const responseMessage =
        getErrorMessage(response?.data?.message) ||
        getErrorMessage(response?.message);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(
        responseMessage ||
          "Your administrator password has been changed successfully.",
      );

      window.setTimeout(() => {
        navigate("/admin", { replace: true });
      }, 1200);
    } catch (err) {
      const apiError = err as ApiError;

      const backendMessage =
        getErrorMessage(apiError?.data?.message) ||
        getErrorMessage(apiError?.data?.data?.message) ||
        apiError?.data?.error ||
        apiError?.message ||
        "";

      if (apiError.status === 401) {
        setError(
          backendMessage ||
            "Your session has expired or your current password is incorrect.",
        );
        return;
      }

      if (apiError.status === 400) {
        setError(
          backendMessage ||
            "The password could not be changed. Check your current password and new password.",
        );
        return;
      }

      if (apiError.status === 403) {
        setError(
          backendMessage ||
            "You are not authorized to change this password.",
        );
        return;
      }

      setError(
        backendMessage || "Unable to change your password. Please try again.",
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
            title="Administrator Security"
            description="Protect your DomyHeritage administration account with a secure password."
          />

          <div className="flex flex-col justify-center bg-white p-8 md:p-10">
            <div className="mb-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck size={26} aria-hidden="true" />
              </div>

              <h2 className="text-3xl font-bold text-primary">
                {passwordChangePrompt
                  ? "Secure Your Admin Account"
                  : "Change Password"}
              </h2>

              <p className="mt-2 text-on-surface-variant">
                {passwordChangePrompt
                  ? "You have signed in successfully. You can update your password now or proceed to the administration dashboard."
                  : "Update your administrator password to keep your account secure."}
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

            {success && (
              <div
                role="status"
                className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <PasswordInput
                label="Current Password"
                placeholder="Enter your current password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                disabled={loading}
                required
              />

              <PasswordInput
                label="New Password"
                placeholder="Enter your new password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                disabled={loading}
                required
              />

              <PasswordInput
                label="Confirm New Password"
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={loading}
                required
              />

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex gap-3">
                  <LockKeyhole
                    size={20}
                    className="mt-0.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />

                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Password requirements
                    </p>

                    <ul className="mt-2 space-y-1 text-xs text-slate-600">
                      <li>• At least 8 characters</li>
                      <li>• Different from your current password</li>
                      <li>• Confirmation must match your new password</li>
                    </ul>
                  </div>
                </div>
              </div>

              <PrimaryButton type="submit" disabled={loading}>
                {loading ? "Changing Password..." : "Change Password"}
              </PrimaryButton>
            </form>

            {passwordChangePrompt && (
              <button
                type="button"
                onClick={goToAdmin}
                disabled={loading}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-3 font-semibold text-[#00366c] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Skip for now
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}

            <div className="mt-8 text-center">
              <Link
                to="/admin"
                className="font-semibold text-primary hover:underline"
              >
                Back to Admin Portal
              </Link>
            </div>
          </div>
        </AuthCard>

        <TrustBadges />
      </div>
    </AuthLayout>
  );
};

export default AdminChangePassword;
