import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../services/api";

interface GoogleUser {
  id: string; first_name: string; last_name: string;
  email: string; role: string; avatar: string | null;
}
interface GoogleData {
  message?: string; user?: GoogleUser;
  access_token?: string; refresh_token?: string;
}
interface GoogleResponse {
  success?: boolean; data?: GoogleData; message?: string; error?: string;
}
interface ApiError extends Error {
  status?: number;
  data?: {
    success?: boolean; statusCode?: number; message?: string; error?: string;
    data?: { message?: string };
  };
}
interface GoogleAuthButtonProps {
  onSuccess: (data: GoogleData) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

const GSI_SRC = "https://accounts.google.com/gsi/client";

const LAYER_CSS = `
.goog-btn { position: relative; width: 100%; }
.goog-btn__face { position: relative; z-index: 1; }
.goog-btn__gsi {
  position: absolute; inset: 0; z-index: 5; opacity: 0;
  cursor: pointer; overflow: visible;
}
.goog-btn__gsi > div {
  position: absolute !important; inset: 0 !important;
  width: 100% !important; height: 100% !important;
}
.goog-btn__gsi iframe {
  position: absolute !important; inset: 0 !important;
  width: 100% !important; height: 100% !important; border: 0 !important;
}
.goog-btn:focus-within .goog-btn__face {
  outline: 2px solid #4285F4; outline-offset: 2px;
}
.goog-btn[data-fallback="true"] .goog-btn__face { display: none; }
.goog-btn[data-fallback="true"] .goog-btn__gsi { position: relative; opacity: 1; }
.goog-btn[data-fallback="true"] .goog-btn__gsi iframe {
  position: relative !important; inset: auto !important;
  width: 100% !important; height: 44px !important;
}
`;

let scriptPromise: Promise<void> | null = null;
let initializedFor: string | null = null;

function loadGsi(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const w = window as any;
    if (w.google?.accounts?.id) return resolve();
    const existing = document.getElementById("gsi-client-script");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("GSI load failed")));
      return;
    }
    const s = document.createElement("script");
    s.id = "gsi-client-script";
    s.src = GSI_SRC; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Google script failed to load"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

const GoogleAuthButton = ({ onSuccess, onError, disabled = false }: GoogleAuthButtonProps) => {
  const [loading, setLoading] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const successRef = useRef<(r: { credential?: string }) => void>(() => {});
  const mountRef = useRef<HTMLDivElement | null>(null);

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

  const handleGoogleSuccess = useCallback(
    async (credentialResponse: { credential?: string }) => {
      if (!credentialResponse.credential) {
        onError("Google Sign-In did not return a valid ID token.");
        return;
      }
      try {
        setLoading(true);
        const response = await api<GoogleResponse>("/user/google", {
          method: "POST",
          body: JSON.stringify({ id_token: credentialResponse.credential }),
        });
        const googleData = response?.data;
        if (!googleData?.access_token) {
          onError("Google authentication succeeded, but the server did not return an access token.");
          return;
        }
        onSuccess(googleData);
      } catch (error: unknown) {
        const e = error as ApiError;
        const msg =
          e?.data?.message || e?.data?.data?.message || e?.data?.error || e?.message || "";
        onError(msg || (e?.status === 401
          ? "Google authentication failed. Please try again."
          : "Unable to continue with Google. Please try again."));
      } finally {
        setLoading(false);
      }
    },
    [onError, onSuccess],
  );

  successRef.current = handleGoogleSuccess;

  useEffect(() => {
    if (!clientId) {
      setNotice("VITE_GOOGLE_CLIENT_ID is missing from .env");
      return;
    }
    if (clientId.length < 50 || !clientId.endsWith(".apps.googleusercontent.com")) {
      setNotice("VITE_GOOGLE_CLIENT_ID looks invalid. Restart with: npm run dev");
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    (async () => {
      try {
        await loadGsi();
        if (cancelled) return;

        const w = window as any;
        const gsi = w.google?.accounts?.id;
        const mount = mountRef.current;
        if (!gsi || !mount) {
          setFallback(true);
          return;
        }

        if (initializedFor !== clientId) {
          gsi.initialize({
            client_id: clientId,
            callback: (r: { credential?: string }) => successRef.current(r),
            auto_select: false,
            cancel_on_tap_outside: false,
          });
          initializedFor = clientId;
        }

        const measured = Math.round(mount.offsetWidth || 320);
        const width = Math.min(400, Math.max(240, measured));

        mount.innerHTML = "";
        gsi.renderButton(mount, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "left",
          width,
        });

        timers.push(
          window.setTimeout(() => {
            if (cancelled) return;
            if (mount.childElementCount === 0) setFallback(true);
          }, 2500),
        );
      } catch {
        if (!cancelled) setFallback(true);
      }
    })();

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [clientId]);

  return (
    <div className="relative w-full">
      <style>{LAYER_CSS}</style>

      {notice && (
        <div className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          Google sign-in disabled: {notice}
        </div>
      )}

      <div className="goog-btn relative w-full" data-fallback={fallback ? "true" : "false"}>
        <div className="goog-btn__face flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-white px-4 py-3 font-medium text-on-surface transition-colors hover:bg-surface-container-low active:scale-[0.98]">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" className="shrink-0">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span>{loading ? "Signing in..." : "Google"}</span>
        </div>

        <div
          ref={mountRef}
          className={`goog-btn__gsi ${disabled || loading ? "pointer-events-none" : ""}`}
        />
      </div>

      {loading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/80">
          <span className="flex items-center gap-2 text-sm font-medium text-primary">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Signing in with Google...
          </span>
        </div>
      )}
    </div>
  );
};

export default GoogleAuthButton;
