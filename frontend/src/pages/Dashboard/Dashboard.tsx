import { useEffect, useState } from "react";
import { useNavigate, useLocation} from "react-router-dom";

import DesktopDashboard from "./desktop/DesktopDashboard";
import MobileDashboard from "./mobile/MobileDashboard";
import GuestDashboard from "./guest/GuestDashboard";

import { api } from "../../services/api";

type UserRole =
  | "user"
  | "guest"
  | "buyer"
  | "investor"
  | "tenant"
  | "landlord"
  | "agent"
  | "developer"
  | "admin";

interface UserProfile {
  role?: UserRole;
}

interface ApiResponse {
  success?: boolean;
  data?: UserProfile;
}

interface ApiResult {
  ok: boolean;
  json: () => Promise<unknown>;
}

const VALID_ROLES: UserRole[] = [
  "user",
  "guest",
  "buyer",
  "investor",
  "tenant",
  "landlord",
  "agent",
  "developer",
  "admin",
];

const GUEST_ROLES: UserRole[] = ["guest", "buyer"];

function getStoredRole(): UserRole | null {
  const storedRole =
    localStorage.getItem("domyheritage_role") ||
    localStorage.getItem("role") ||
    localStorage.getItem("user_role");

  if (!storedRole) {
    return null;
  }

  const normalizedRole = storedRole.trim().toLowerCase() as UserRole;

  return VALID_ROLES.includes(normalizedRole) ? normalizedRole : null;
}

function isGuestRole(role: UserRole | null): boolean {
  return role === null || GUEST_ROLES.includes(role);
}

export default function Dashboard() {
  const navigate = useNavigate();

    const location = useLocation();

  const [checkingRole, setCheckingRole] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    let mounted = true;

    const redirectByRole = async () => {
      const storedRole = getStoredRole();

      /*
       * Immediate local guest handling.
       *
       * This allows an unauthenticated visitor with a stored guest/buyer
       * role to enter the specialized guest dashboard while the backend
       * role check is attempted.
       */
      if (isGuestRole(storedRole)) {
        if (mounted) {
          setIsGuest(true);
          setCheckingRole(false);
        }
      }

      try {
        const response = (await api("/user/fetch-user", {
          method: "GET",
        })) as ApiResult;

        /*
         * No authenticated backend session.
         *
         * Keep the visitor inside the guest experience.
         */
        if (!response.ok) {
          if (mounted) {
            setIsGuest(true);
            setCheckingRole(false);
          }

          return;
        }

        const result = (await response.json()) as ApiResponse;
        const backendRole = result?.data?.role;

        if (!mounted) {
          return;
        }

        /*
         * If the backend returned a valid role, persist it locally.
         *
         * The backend remains the source of truth whenever an
         * authenticated profile exists.
         */
        if (backendRole && VALID_ROLES.includes(backendRole)) {
          localStorage.setItem("domyheritage_role", backendRole);
        }

        switch (backendRole) {
          case "tenant":
            navigate("/tenant-dashboard", {
              replace: true,
            });
            return;

          case "landlord":
            navigate("/landlord", {
              replace: true,
            });
            return;

          case "agent":
            navigate("/agent-collaboration-portal", {
              replace: true,
            });
            return;

          case "developer":
            navigate("/developer-dashboard", {
              replace: true,
            });
            return;

          case "admin":
            navigate("/admin", {
              replace: true,
            });
            return;

          case "investor":
            navigate("/investor-portfolio", {
              replace: true,
            });
            return;

          case "guest":
            setIsGuest(true);
            setCheckingRole(false);
            return;

          case "buyer":
          case "user":
            setIsGuest(false);
            setCheckingRole(false);
            return;

          default:
            setIsGuest(true);
            setCheckingRole(false);
            return;
        }
      } catch (error) {
        console.error(
          "Failed to determine dashboard role:",
          error,
        );

        /*
         * If the API cannot determine an authenticated role,
         * gracefully fall back to the guest experience.
         */
        if (mounted) {
          setIsGuest(true);
          setCheckingRole(false);
        }
      }
    };

    redirectByRole();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (checkingRole && location.pathname !== "/main-dashboard") {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#f7f9fc]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-[#00366c]/20 border-t-[#00366c]" />

          <p className="text-sm font-medium text-[#00366c]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  /*
   * Specialized guest/buyer discovery dashboard.
   */
  if (isGuest && location.pathname !== "/main-dashboard") {
    return <GuestDashboard />;
  }

  /*
   * Existing authenticated dashboard fallback.
   */
  return (
    <div className="min-h-screen w-full">
      {/* Mobile: < 768px */}
      <div className="block md:hidden">
        <MobileDashboard />
      </div>

      {/* Tablet/Desktop: >= 768px */}
      <div className="hidden md:block">
        <DesktopDashboard />
      </div>
    </div>
  );
}
