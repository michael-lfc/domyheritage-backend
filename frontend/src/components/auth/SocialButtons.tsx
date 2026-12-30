// src/components/auth/SocialButtons.tsx
//
// Presentation-only restyle of the WORKING Google sign-in.
//
// The sign-in logic is unchanged: GoogleLogin still returns the credential and
// this component still exchanges it via POST /user/google before calling the
// page handlers. Only the visuals changed - our own "Google" button is painted
// ON TOP of Google's real button, which stays visible underneath and keeps
// receiving the click. The top layer uses pointer-events:none so clicks fall
// through to Google's button.

import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { Globe, Apple } from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  "https://domy-heritage-backend-cnux.vercel.app/api/v1";

// GoogleLogin throws when rendered outside GoogleOAuthProvider, and the pages
// only mount the provider when the client id exists. Guard so a missing id can
// never crash the page in any environment.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

interface SocialButtonsProps {
  /** Receives the backend's /user/google payload. */
  onGoogleSuccess?: (data: any) => void;
  /** Receives a human-readable failure message. */
  onGoogleError?: (message: string) => void;
  /** Dims and blocks the button while a request is in flight. */
  disabled?: boolean;
  /** Google's own label wording. */
  mode?: "signin" | "signup";
}

const SocialButtons = ({
  onGoogleSuccess,
  onGoogleError,
  disabled = false,
  mode = "signin",
}: SocialButtonsProps) => {
  const [busy, setBusy] = useState(false);

  if (!CLIENT_ID) return null;

  const blocked = disabled || busy;

  // ---- sign-in logic: unchanged ------------------------------------------
  const handleCredential = async (credentialResponse: { credential?: string }) => {
    const token = credentialResponse?.credential;
    if (!token) {
      onGoogleError?.("Google Sign-In did not return a valid ID token.");
      return;
    }
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE.replace(/\/$/, "")}/user/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: token }),
      });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const m = json?.message;
        onGoogleError?.(
          Array.isArray(m)
            ? m.join(", ")
            : m || `Google sign-in failed (${res.status}).`
        );
        return;
      }
      onGoogleSuccess?.(json?.data ?? json);
    } catch (e) {
      onGoogleError?.(
        e instanceof Error
          ? e.message
          : "Unable to reach the server. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };
  // ---- end sign-in logic --------------------------------------------------

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* ------------------------- Google ------------------------- */}
      <div className="relative">
        {/* sizer: gives the box the same height as the Apple ID button */}
        <div
          aria-hidden="true"
          className="invisible flex w-full items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 py-3 font-medium"
        >
          <Globe size={20} />
          <span>Google</span>
        </div>

        {/* Google's real button: visible underneath, receives the click */}
        <div
          className={
            "google-gsi-underlay" +
            (blocked ? " pointer-events-none opacity-60" : "")
          }
        >
          <GoogleLogin
            onSuccess={handleCredential}
            onError={() =>
              onGoogleError?.("Google sign-in was cancelled or failed.")
            }
            theme="outline"
            size="large"
            shape="rectangular"
            logo_alignment="left"
            text={mode === "signup" ? "signup_with" : "signin_with"}
            width="360"
          />
        </div>

        {/* our design on top; clicks pass through to Google's button */}
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-xl border border-outline-variant bg-white px-4 py-3 font-medium text-on-surface">
          <Globe size={20} className="text-[#4285F4]" />
          <span>Google</span>
        </div>
      </div>

      {/* ------------------------- Apple ID ------------------------ */}
      <button
        type="button"
        className="flex items-center justify-center gap-2 rounded-xl border border-outline-variant bg-white px-4 py-3 font-medium text-on-surface transition-colors hover:bg-surface-container-low active:scale-[0.98]"
      >
        <Apple size={20} />
        <span>Apple ID</span>
      </button>

      {busy ? (
        <p className="col-span-2 text-center text-sm text-on-surface-variant">
          Signing in with Google...
        </p>
      ) : null}
    </div>
  );
};

export default SocialButtons;
