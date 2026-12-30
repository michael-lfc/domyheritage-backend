import { useState } from "react";
import { AlertTriangle, Trash2, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

export default function AdminAccountDeletion() {
  const navigate = useNavigate();

  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const deleteEndpoint =
    import.meta.env.VITE_ADMIN_DELETE_ACCOUNT_ENDPOINT || "";

  const handleDelete = async () => {
    setError("");
    setMessage("");

    if (confirmation !== "DELETE MY ACCOUNT") {
      setError('Type "DELETE MY ACCOUNT" exactly to continue.');
      return;
    }

    if (!deleteEndpoint.trim()) {
      setError(
        "Admin account deletion is not configured. Set VITE_ADMIN_DELETE_ACCOUNT_ENDPOINT to the backend DELETE endpoint first."
      );
      return;
    }

    try {
      setLoading(true);

      await api(deleteEndpoint, {
        method: "DELETE",
      });

      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user");
      localStorage.removeItem("role");
      localStorage.removeItem("domyheritage_backend_role");
      localStorage.removeItem("domyheritage_role");
      localStorage.removeItem("remember_me");

      sessionStorage.removeItem("domyheritage_pending_login");

      setMessage("Your admin account has been deleted.");

      window.dispatchEvent(new Event("domyheritage:logout"));

      setTimeout(() => {
        navigate("/", { replace: true });
      }, 1200);
    } catch (err) {
      console.error("Admin account deletion failed:", err);

      const errorMessage =
        err instanceof Error
          ? err.message
          : "Unable to delete the admin account.";

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-red-500/30 bg-slate-900 p-6 shadow-2xl">
          <div className="mb-6 flex items-start gap-4">
            <div className="rounded-xl bg-red-500/10 p-3 text-red-400">
              <ShieldAlert size={28} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">
                Delete Admin Account
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Temporary administrative account deletion feature.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
            <div className="flex gap-3">
              <AlertTriangle
                size={22}
                className="mt-0.5 shrink-0 text-red-400"
              />

              <div className="text-sm text-red-200">
                <p className="font-semibold">
                  This action is permanent.
                </p>

                <p className="mt-1 text-red-200/80">
                  Deleting the admin account will immediately remove the
                  current authentication session from this browser.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <label
              htmlFor="delete-confirmation"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Type <span className="font-bold text-white">DELETE MY ACCOUNT</span>{" "}
              to confirm
            </label>

            <input
              id="delete-confirmation"
              type="text"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              placeholder="DELETE MY ACCOUNT"
              disabled={loading}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-red-500"
            />
          </div>

          {!deleteEndpoint && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-200">
              Backend deletion endpoint is not configured yet.
              Set{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5">
                VITE_ADMIN_DELETE_ACCOUNT_ENDPOINT
              </code>{" "}
              to the real backend DELETE endpoint before using this feature.
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {message && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              {message}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate(-1)}
              disabled={loading}
              className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={
                loading ||
                confirmation !== "DELETE MY ACCOUNT" ||
                !deleteEndpoint
              }
              className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={18} />
              {loading ? "Deleting..." : "Permanently Delete Account"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
