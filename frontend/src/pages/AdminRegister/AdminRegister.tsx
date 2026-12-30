import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ShieldCheck } from "lucide-react";
import api from "../../services/api";

interface VerifyInvitationResponse {
  success?: boolean;
  message?: string;
  data?: {
    success?: boolean;
    message?: string;
    data?: {
      message?: string;
    };
  };
}

export default function AdminRegister() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [invitationCode, setInvitationCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();
    const userOtp = invitationCode.trim();

    if (!normalizedEmail || !userOtp) {
      setError("Email and invitation code are required.");
      return;
    }

    if (userOtp.length !== 6) {
      setError("Please enter the 6-digit invitation code.");
      return;
    }

    try {
      setLoading(true);

      /*
       * Use the same invitation/OTP verification endpoint
       * already used by VerifyOTP.tsx.
       *
       * PATCH /user/verify
       *
       * {
       *   email,
       *   userOtp
       * }
       */
      const response =
        await api<VerifyInvitationResponse>(
          "/user/verify",
          {
            method: "PATCH",
            body: JSON.stringify({
              email: normalizedEmail,
              userOtp,
            }),
          },
        );

      const message =
        response?.data?.data?.message ||
        response?.data?.message ||
        response?.message ||
        "Invitation verified successfully.";

      /*
       * Preserve the verified administrator invitation
       * for RegisterTwo.
       */
      sessionStorage.setItem(
        "admin_invitation_email",
        normalizedEmail,
      );

      sessionStorage.setItem(
        "admin_invitation_verified",
        "true",
      );

      sessionStorage.setItem(
        "admin_registration_role",
        "admin",
      );

      setSuccess(
        `${message} Redirecting to registration...`,
      );

      window.setTimeout(() => {
        navigate("/register-two", {
          replace: true,
          state: {
            email: normalizedEmail,
            adminInvitationVerified: true,
          },
        });
      }, 700);
    } catch (err: unknown) {
      console.error(
        "Admin invitation verification failed:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify the invitation code. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center justify-center">
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-400">
              <ShieldCheck size={30} />
            </div>

            <h1 className="text-2xl font-bold">
              Admin Registration
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Verify your administrator invitation before
              creating your account.
            </p>
          </div>

          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-amber-200">
            Enter the email address that received the
            administrator invitation and the 6-digit
            invitation code sent to that email.
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="admin-register-email"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Admin Email
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                />

                <input
                  id="admin-register-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  placeholder="admin@example.com"
                  autoComplete="email"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-invitation-code"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Invitation Code
              </label>

              <div className="relative">
                <ShieldCheck
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                />

                <input
                  id="admin-invitation-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={invitationCode}
                  onChange={(event) => {
                    setInvitationCode(
                      event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6),
                    );
                    setError("");
                  }}
                  placeholder="Enter invitation code"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-4 text-center text-lg tracking-[0.3em] text-white outline-none transition placeholder:tracking-normal placeholder:text-slate-600 focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                !email.trim() ||
                invitationCode.length !== 6
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck size={18} />

              {loading
                ? "Verifying Invitation..."
                : "Verify Invitation"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-400">
            Already have an admin account?{" "}

            <Link
              to="/admin/login"
              className="font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
