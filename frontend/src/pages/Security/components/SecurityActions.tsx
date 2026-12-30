import { useState } from "react";
import {
  ShieldCheck,
  Fingerprint,
  KeyRound,
  Smartphone,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";

import api from "../../../services/api";

type Props = {
  onEnable2FA?: () => void;
  onManageDevices?: () => void;
  onChangePassword?: () => void;
  onSecurityReport?: () => void;
};

interface ChangePasswordForm {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

const actions = [
  {
    title: "Enable 2FA",
    description:
      "Protect your account with two-factor authentication.",
    icon: ShieldCheck,
    onClickKey: "onEnable2FA",
    color: "bg-primary/10 text-primary",
  },
  {
    title: "Trusted Devices",
    description:
      "Manage devices currently signed in.",
    icon: Smartphone,
    onClickKey: "onManageDevices",
    color:
      "bg-secondary-container text-on-secondary-container",
  },
  {
    title: "Change Password",
    description:
      "Update your password regularly for better security.",
    icon: KeyRound,
    onClickKey: "onChangePassword",
    color:
      "bg-surface-container-high text-primary",
  },
  {
    title: "Security Report",
    description:
      "View your complete security audit report.",
    icon: Fingerprint,
    onClickKey: "onSecurityReport",
    color:
      "bg-primary-container text-on-primary-container",
  },
] as const;

export default function SecurityActions({
  onEnable2FA,
  onManageDevices,
  onChangePassword,
  onSecurityReport,
}: Props) {
  const [showPasswordModal, setShowPasswordModal] =
    useState(false);

  const [form, setForm] = useState<ChangePasswordForm>({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handlers = {
    onEnable2FA,
    onManageDevices,
    onChangePassword: () => {
      setError("");
      setSuccess("");
      setShowPasswordModal(true);

      onChangePassword?.();
    },
    onSecurityReport,
  };

  const closePasswordModal = () => {
    if (loading) return;

    setShowPasswordModal(false);

    setForm({
      current_password: "",
      new_password: "",
      confirm_password: "",
    });

    setError("");
    setSuccess("");
  };

  const handleChange = (
    field: keyof ChangePasswordForm,
    value: string,
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setError("");
  };

  const handleChangePassword = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.current_password) {
      setError("Enter your current password.");
      return;
    }

    if (!form.new_password) {
      setError("Enter your new password.");
      return;
    }

    if (form.new_password.length < 8) {
      setError(
        "Your new password must be at least 8 characters.",
      );
      return;
    }

    if (
      form.new_password !==
      form.confirm_password
    ) {
      setError("New passwords do not match.");
      return;
    }

    if (
      form.current_password ===
      form.new_password
    ) {
      setError(
        "Your new password must be different from your current password.",
      );
      return;
    }

    setLoading(true);

    try {
      await api("/user/change-password", {
        method: "PATCH",
        body: JSON.stringify({
          current_password:
            form.current_password,
          new_password: form.new_password,
        }),
      });

      setSuccess(
        "Password changed successfully.",
      );

      setForm({
        current_password: "",
        new_password: "",
        confirm_password: "",
      });
    } catch (err) {
      console.error(
        "Change password failed:",
        err,
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to change your password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <section className="space-y-unit-md">
        <div>
          <h2 className="text-base font-bold text-primary">
            Quick Security Actions
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            Manage the most important protection
            features for your account.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-unit-md md:grid-cols-2 xl:grid-cols-4">
          {actions.map((action) => {
            const Icon = action.icon;

            return (
              <button
                key={action.title}
                type="button"
                onClick={
                  handlers[action.onClickKey]
                }
                className="group rounded-[20px] border border-outline-variant bg-surface p-unit-md text-left transition-all hover:-translate-y-1 hover:border-primary hover:shadow-xl"
              >
                <div
                  className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${action.color}`}
                >
                  <Icon className="h-7 w-7" />
                </div>

                <h3 className="text-sm font-semibold text-on-surface">
                  {action.title}
                </h3>

                <p className="mt-2 text-sm text-on-surface-variant">
                  {action.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {showPasswordModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
        >
          <div className="w-full max-w-md rounded-[24px] border border-outline-variant bg-surface p-unit-lg shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="change-password-title"
                  className="text-sm font-bold text-on-surface"
                >
                  Change Password
                </h2>

                <p className="mt-1 text-sm text-on-surface-variant">
                  Enter your current password and
                  choose a new password.
                </p>
              </div>

              <button
                type="button"
                onClick={closePasswordModal}
                disabled={loading}
                className="rounded-full p-2 text-on-surface-variant transition hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {success && (
              <div className="mt-unit-md flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-700">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />

                <p className="text-sm font-medium">
                  {success}
                </p>
              </div>
            )}

            {error && (
              <div className="mt-unit-md rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            <form
              onSubmit={handleChangePassword}
              className="mt-unit-lg space-y-unit-md"
            >
              <div>
                <label
                  htmlFor="current-password"
                  className="mb-2 block text-sm font-medium text-on-surface"
                >
                  Current password
                </label>

                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={
                    form.current_password
                  }
                  onChange={(event) =>
                    handleChange(
                      "current_password",
                      event.target.value,
                    )
                  }
                  disabled={loading}
                  className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                  placeholder="Enter current password"
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="mb-2 block text-sm font-medium text-on-surface"
                >
                  New password
                </label>

                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={
                    form.new_password
                  }
                  onChange={(event) =>
                    handleChange(
                      "new_password",
                      event.target.value,
                    )
                  }
                  disabled={loading}
                  className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                  placeholder="Enter new password"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-2 block text-sm font-medium text-on-surface"
                >
                  Confirm new password
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={
                    form.confirm_password
                  }
                  onChange={(event) =>
                    handleChange(
                      "confirm_password",
                      event.target.value,
                    )
                  }
                  disabled={loading}
                  className="w-full rounded-xl border border-outline-variant bg-surface px-4 py-3 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                  placeholder="Confirm new password"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Changing password...
                  </>
                ) : (
                  "Change Password"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
