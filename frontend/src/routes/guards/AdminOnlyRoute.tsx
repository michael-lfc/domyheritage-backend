import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Navigate } from "react-router-dom";
import api from "../../services/api";

interface UserResponse {
  data?: {
    role?: string;
  };
  role?: string;
}

interface AdminOnlyRouteProps {
  children: ReactNode;
}

export default function AdminOnlyRoute({
  children,
}: AdminOnlyRouteProps) {
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [redirectTo, setRedirectTo] =
    useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const verifyAdmin = async () => {
      const accessToken =
        localStorage.getItem("access_token");

      if (!accessToken) {
        if (mounted) {
          setRedirectTo("/admin/login");
          setLoading(false);
        }
        return;
      }

      try {
        /*
         * Never trust localStorage role values for
         * authorization. Verify against the backend.
         */
        const result =
          await api<UserResponse>(
            "/user/fetch-user",
          );

        const role = String(
          result?.data?.role ??
            result?.role ??
            "",
        )
          .trim()
          .toLowerCase();

        if (!mounted) return;

        if (role === "admin") {
          localStorage.setItem(
            "role",
            "admin",
          );

          localStorage.setItem(
            "domyheritage_backend_role",
            "admin",
          );

          setAllowed(true);
        } else {
          setRedirectTo("/dashboard");
        }
      } catch (error) {
        console.error(
          "Admin access verification failed:",
          error,
        );

        if (!mounted) return;

        /*
         * Deny access whenever administrator verification
         * fails. api() also clears authentication when
         * token refresh fails.
         */
        setRedirectTo("/admin/login");
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void verifyAdmin();

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#00366c]/20 border-t-[#00366c]" />

          <p className="text-sm font-medium text-[#00366c]">
            Verifying administrator access...
          </p>
        </div>
      </div>
    );
  }

  if (redirectTo) {
    return (
      <Navigate
        to={redirectTo}
        replace
      />
    );
  }

  if (!allowed) {
    return (
      <Navigate
        to="/admin/login"
        replace
      />
    );
  }

  return <>{children}</>;
}
