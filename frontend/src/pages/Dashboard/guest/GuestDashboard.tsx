import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  ChevronRight,
  Compass,
  Home,
  LogIn,
  Loader2,
  Map,
  Search,
  Sparkles,
  UserPlus,
  WandSparkles,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import api from "../../../services/api";

interface GuestAction {
  title: string;
  description: string;
  route: string;
  icon: typeof Home;
}

interface GuestSection {
  title: string;
  description: string;
  actions: GuestAction[];
}

interface AuthUser {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
}

interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

interface RoleUpdateResponse {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  avatar?: string | null;
}

const GUEST_ROLE = "guest";
const USER_ROLE = "user";

const ROLE_STORAGE_KEY =
  "domyheritage_role";

const USER_STORAGE_KEY = "user";

const ACCESS_TOKEN_STORAGE_KEY =
  "access_token";

const REFRESH_TOKEN_STORAGE_KEY =
  "refresh_token";

const USER_ROLE_TRANSITION_AT =
  "domyheritage_user_role_transition_at";

const USER_ROLE_TRANSITION_TARGET =
  "domyheritage_user_role_transition_target";

const ROLE_TRANSITION_DURATION_MS =
  60 * 60 * 1000;

const PAYMENT_ACTIVITY_EVENT =
  "domyheritage:payment-activity";

const AUTH_CHANGE_EVENT =
  "domyheritage:auth-change";

const guestSections: GuestSection[] = [
  {
    title: "Property Discovery",
    description:
      "Discover properties, search listings, explore locations, and compare opportunities.",
    actions: [
      {
        title: "Property Marketplace",
        description:
          "Browse the public DomyHeritage property marketplace.",
        route: "/property-marketplace",
        icon: Building2,
      },
      {
        title: "Property Search",
        description:
          "Search and refine properties using detailed filters.",
        route: "/property-search-filters",
        icon: Search,
      },
      {
        title: "Global Search",
        description:
          "Search across the DomyHeritage discovery experience.",
        route: "/search",
        icon: Compass,
      },
      {
        title: "Explore Properties",
        description:
          "Explore available properties through the discovery interface.",
        route: "/explore-properties",
        icon: Map,
      },
      {
        title: "Compare Properties",
        description:
          "Compare multiple properties side by side.",
        route: "/compare-properties",
        icon: ChevronRight,
      },
    ],
  },
  {
    title: "Immersive Property Experience",
    description:
      "Experience properties through immersive visualization, AR, and 3D tours.",
    actions: [
      {
        title: "AR Preview",
        description:
          "Start an augmented-reality property preview.",
        route: "/ar-preview",
        icon: WandSparkles,
      },
      {
        title: "3D Home Tour",
        description:
          "Explore supported properties through immersive 3D experiences.",
        route: "/3d-home-tour",
        icon: Home,
      },
    ],
  },
  {
    title: "Heritage AI",
    description:
      "Use DomyHeritage AI to search, discover, understand, and explore properties.",
    actions: [
      {
        title: "Heritage AI Assistant",
        description:
          "Ask questions and discover properties using the AI assistant.",
        route: "/ai-assistant",
        icon: Bot,
      },
      {
        title: "AI Smart Search",
        description:
          "Use intelligent search and property suggestions.",
        route: "/heritage-ai-smart-search",
        icon: Sparkles,
      },
    ],
  },
];

const ROLE_DASHBOARD_ROUTES: Record<
  string,
  string
> = {
  admin: "/admin",
  agent: "/agent-collaboration-portal",
  developer: "/developer-dashboard",
  investor: "/investor-portfolio",
  landlord: "/landlord",
  tenant: "/tenant-dashboard",
  buyer: "/main-dashboard",
  user: "/main-dashboard",
  guest: "/dashboard",
};

function getStoredAccessToken() {
  return localStorage.getItem(
    ACCESS_TOKEN_STORAGE_KEY,
  );
}

function getStoredRefreshToken() {
  return localStorage.getItem(
    REFRESH_TOKEN_STORAGE_KEY,
  );
}

function getStoredRole() {
  return localStorage.getItem(
    ROLE_STORAGE_KEY,
  );
}

function getDashboardRoute(role?: string) {
  if (!role) {
    return "/dashboard";
  }

  return (
    ROLE_DASHBOARD_ROUTES[
      role.toLowerCase()
    ] || "/dashboard"
  );
}

function extractUser(
  response:
    | ApiEnvelope<AuthUser>
    | AuthUser
    | ApiEnvelope<RoleUpdateResponse>
    | RoleUpdateResponse,
): AuthUser | null {
  let candidate:
    | AuthUser
    | RoleUpdateResponse
    | undefined;

  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    response.data &&
    typeof response.data === "object"
  ) {
    candidate = response.data;
  } else if (
    response &&
    typeof response === "object" &&
    "id" in response
  ) {
    candidate = response;
  }

  if (!candidate?.id) {
    return null;
  }

  return {
    id: candidate.id,
    first_name: candidate.first_name,
    last_name: candidate.last_name,
    email: candidate.email,
    role: candidate.role,
    status: candidate.status,
    is_verified: candidate.is_verified,
    avatar: candidate.avatar,
  };
}

function getRoleTransitionAt(): number | null {
  const value = localStorage.getItem(
    USER_ROLE_TRANSITION_AT,
  );

  if (!value) {
    return null;
  }

  const timestamp = Number(value);

  if (!Number.isFinite(timestamp)) {
    localStorage.removeItem(
      USER_ROLE_TRANSITION_AT,
    );

    localStorage.removeItem(
      USER_ROLE_TRANSITION_TARGET,
    );

    return null;
  }

  return timestamp;
}

function getRoleTransitionTarget() {
  return localStorage.getItem(
    USER_ROLE_TRANSITION_TARGET,
  );
}

function isUserRoleTransitionActive() {
  const target =
    getRoleTransitionTarget();

  const transitionAt =
    getRoleTransitionAt();

  if (
    target !== USER_ROLE ||
    transitionAt === null
  ) {
    return false;
  }

  return Date.now() < transitionAt;
}

function clearUserRoleTransition() {
  localStorage.removeItem(
    USER_ROLE_TRANSITION_AT,
  );

  localStorage.removeItem(
    USER_ROLE_TRANSITION_TARGET,
  );
}

function dispatchAuthChange() {
  window.dispatchEvent(
    new CustomEvent(AUTH_CHANGE_EVENT),
  );
}

function startUserRoleTransition() {
  const existingTarget =
    getRoleTransitionTarget();

  const existingTransitionAt =
    getRoleTransitionAt();

  /*
   * The timer starts immediately when the guest
   * enters the dashboard.
   *
   * If a valid transition already exists, preserve
   * its original deadline so navigation and refreshes
   * do not restart the one-hour period.
   */
  if (
    existingTarget === USER_ROLE &&
    existingTransitionAt !== null
  ) {
    return existingTransitionAt;
  }

  const transitionAt =
    Date.now() +
    ROLE_TRANSITION_DURATION_MS;

  localStorage.setItem(
    USER_ROLE_TRANSITION_AT,
    String(transitionAt),
  );

  localStorage.setItem(
    USER_ROLE_TRANSITION_TARGET,
    USER_ROLE,
  );

  return transitionAt;
}

function clearAuthenticationStorage() {
  localStorage.removeItem(
    ACCESS_TOKEN_STORAGE_KEY,
  );

  localStorage.removeItem(
    REFRESH_TOKEN_STORAGE_KEY,
  );

  localStorage.removeItem(
    ROLE_STORAGE_KEY,
  );

  localStorage.removeItem(
    USER_STORAGE_KEY,
  );

  clearUserRoleTransition();

  dispatchAuthChange();
}

function saveAuthenticationTokens(
  accessToken: string,
  refreshToken: string,
  user?: AuthUser,
) {
  localStorage.setItem(
    ACCESS_TOKEN_STORAGE_KEY,
    accessToken,
  );

  localStorage.setItem(
    REFRESH_TOKEN_STORAGE_KEY,
    refreshToken,
  );

  const transitionActive =
    isUserRoleTransitionActive();

  if (transitionActive) {
    localStorage.setItem(
      ROLE_STORAGE_KEY,
      USER_ROLE,
    );
  } else if (user?.role) {
    localStorage.setItem(
      ROLE_STORAGE_KEY,
      user.role,
    );
  }

  if (user) {
    const storedRole =
      transitionActive
        ? USER_ROLE
        : user.role;

    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        ...user,
        ...(storedRole
          ? { role: storedRole }
          : {}),
      }),
    );
  }

  dispatchAuthChange();
}

async function refreshAuthenticationSession() {
  const refreshToken =
    getStoredRefreshToken();

  if (!refreshToken) {
    throw new Error(
      "No refresh token available.",
    );
  }

  const response = await api<
    ApiEnvelope<{
      message?: string;
      access_token?: string;
      refresh_token?: string;
    }>
  >("/user/refresh-token", {
    method: "POST",
    body: JSON.stringify({
      refresh_token: refreshToken,
    }),
  });

  const data = response?.data;

  if (
    !data?.access_token ||
    !data?.refresh_token
  ) {
    throw new Error(
      "The server did not return refreshed authentication tokens.",
    );
  }

  saveAuthenticationTokens(
    data.access_token,
    data.refresh_token,
  );

  return data.access_token;
}

async function changeBackendRoleToUser(
  currentUser: AuthUser | null,
) {
  /*
   * Swagger:
   *
   * PATCH /api/v1/user/update-me
   *
   * The backend account is permanently changed
   * to the user role when the one-hour timer expires
   * or payment-related activity occurs.
   */
  const response = await api<
    | ApiEnvelope<RoleUpdateResponse>
    | RoleUpdateResponse
  >("/user/update-me", {
    method: "PATCH",
    body: JSON.stringify({
      role: USER_ROLE,
    }),
  });

  const updatedUser =
    extractUser(response);

  const finalUser: AuthUser = {
    id:
      updatedUser?.id ||
      currentUser?.id ||
      "",
    first_name:
      updatedUser?.first_name ||
      currentUser?.first_name,
    last_name:
      updatedUser?.last_name ||
      currentUser?.last_name,
    email:
      updatedUser?.email ||
      currentUser?.email,
    status:
      updatedUser?.status ||
      currentUser?.status,
    is_verified:
      updatedUser?.is_verified ??
      currentUser?.is_verified,
    avatar:
      updatedUser?.avatar ??
      currentUser?.avatar,
    role: USER_ROLE,
  };

  localStorage.setItem(
    ROLE_STORAGE_KEY,
    USER_ROLE,
  );

  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify(finalUser),
  );

  clearUserRoleTransition();

  dispatchAuthChange();

  return finalUser;
}

function GuestActionCard({
  action,
}: {
  action: GuestAction;
}) {
  const navigate = useNavigate();
  const Icon = action.icon;

  return (
    <button
      type="button"
      onClick={() =>
        navigate(action.route)
      }
      className="group flex w-full items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#00366c]/20 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#00366c]/20"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c] transition-colors group-hover:bg-[#00366c] group-hover:text-white">
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            {action.title}
          </h3>

          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#00366c]" />
        </div>

        <p className="text-sm leading-6 text-slate-500">
          {action.description}
        </p>
      </div>
    </button>
  );
}

export default function GuestDashboard() {
  const navigate = useNavigate();

  const [user, setUser] =
    useState<AuthUser | null>(null);

  const [checkingSession, setCheckingSession] =
    useState(true);

  const [roleTransitionPending, setRoleTransitionPending] =
    useState(false);

  const [roleTransitionError, setRoleTransitionError] =
    useState<string | null>(null);

  const [roleTransitionCompleted, setRoleTransitionCompleted] =
    useState(false);

  const [transitionRemainingMs, setTransitionRemainingMs] =
    useState<number | null>(null);

  const totalDiscoveryActions = useMemo(
    () =>
      guestSections.reduce(
        (total, section) =>
          total + section.actions.length,
        0,
      ),
    [],
  );

  const completeUserRoleTransition =
    useCallback(
      async (
        currentUser: AuthUser | null,
      ) => {
        const transitionAt =
          getRoleTransitionAt();

        const target =
          getRoleTransitionTarget();

        if (
          target !== USER_ROLE ||
          transitionAt === null
        ) {
          return;
        }

        if (Date.now() < transitionAt) {
          setRoleTransitionPending(true);

          setTransitionRemainingMs(
            transitionAt - Date.now(),
          );

          return;
        }

        setRoleTransitionPending(true);
        setTransitionRemainingMs(0);
        setRoleTransitionError(null);

        try {
          const updatedUser =
            await changeBackendRoleToUser(
              currentUser,
            );

          setUser(updatedUser);
          setRoleTransitionPending(false);
          setRoleTransitionCompleted(true);
          setTransitionRemainingMs(0);
          setRoleTransitionError(null);
        } catch (error) {
          console.error(
            "Unable to change account role to user:",
            error,
          );

          /*
           * Keep the transition marker so the
           * backend update can be retried.
           */
          setRoleTransitionPending(false);

          setRoleTransitionError(
            error instanceof Error
              ? error.message
              : "Unable to update your account role.",
          );
        }
      },
      [],
    );

  const handlePaymentActivity =
    useCallback(async () => {
      /*
       * Payment activity is an immediate conversion
       * trigger. The one-hour timer is no longer
       * required once payment activity occurs.
       */
      if (roleTransitionCompleted) {
        return;
      }

      const accessToken =
        getStoredAccessToken();

      if (!accessToken) {
        return;
      }

      const currentRole =
        getStoredRole();

      if (
        currentRole &&
        currentRole.toLowerCase() !==
          GUEST_ROLE &&
        currentRole.toLowerCase() !==
          USER_ROLE
      ) {
        return;
      }

      setRoleTransitionPending(true);
      setRoleTransitionError(null);

      try {
        const updatedUser =
          await changeBackendRoleToUser(
            user,
          );

        setUser(updatedUser);
        setRoleTransitionPending(false);
        setRoleTransitionCompleted(true);
        setTransitionRemainingMs(0);
        setRoleTransitionError(null);
      } catch (error) {
        console.error(
          "Unable to change account role after payment activity:",
          error,
        );

        setRoleTransitionPending(false);

        setRoleTransitionError(
          error instanceof Error
            ? error.message
            : "Unable to update your account role after payment activity.",
        );
      }
    }, [
      roleTransitionCompleted,
      user,
    ]);

  const loadAuthenticatedUser =
    useCallback(async () => {
      const accessToken =
        getStoredAccessToken();

      if (!accessToken) {
        setUser(null);
        setCheckingSession(false);
        return;
      }

      setCheckingSession(true);

      try {
        const response =
          await api<
            ApiEnvelope<AuthUser> |
              AuthUser
          >("/user/fetch-user");

        const authenticatedUser =
          extractUser(response);

        if (!authenticatedUser) {
          throw new Error(
            "Unable to resolve the authenticated user.",
          );
        }

        const storedRole =
          getStoredRole();

        const transitionTarget =
          getRoleTransitionTarget();

        const transitionAt =
          getRoleTransitionAt();

        const transitionExists =
          transitionTarget === USER_ROLE &&
          transitionAt !== null;

        const transitionActive =
          transitionExists &&
          Date.now() < transitionAt!;

        /*
         * If the backend has already become user,
         * permanently clear the temporary timer.
         */
        if (
          authenticatedUser.role?.toLowerCase() ===
          USER_ROLE
        ) {
          clearUserRoleTransition();

          const resolvedUser = {
            ...authenticatedUser,
            role: USER_ROLE,
          };

          localStorage.setItem(
            ROLE_STORAGE_KEY,
            USER_ROLE,
          );

          localStorage.setItem(
            USER_STORAGE_KEY,
            JSON.stringify(resolvedUser),
          );

          setUser(resolvedUser);
          setRoleTransitionCompleted(true);
          setRoleTransitionPending(false);
          setTransitionRemainingMs(0);

          return;
        }

        if (transitionActive) {
          const localUser = {
            ...authenticatedUser,
            role:
              storedRole === USER_ROLE
                ? USER_ROLE
                : authenticatedUser.role ||
                  GUEST_ROLE,
          };

          /*
           * During the one-hour waiting period,
           * preserve the backend guest role. The
           * transition itself remains persisted in
           * localStorage.
           */
          localStorage.setItem(
            ROLE_STORAGE_KEY,
            authenticatedUser.role ||
              GUEST_ROLE,
          );

          localStorage.setItem(
            USER_STORAGE_KEY,
            JSON.stringify(localUser),
          );

          setUser(localUser);
          setRoleTransitionPending(true);

          setTransitionRemainingMs(
            transitionAt! - Date.now(),
          );

          return;
        }

        if (authenticatedUser.role) {
          localStorage.setItem(
            ROLE_STORAGE_KEY,
            authenticatedUser.role,
          );
        }

        localStorage.setItem(
          USER_STORAGE_KEY,
          JSON.stringify(
            authenticatedUser,
          ),
        );

        setUser(authenticatedUser);
      } catch (error) {
        const apiError =
          error as ApiError;

        if (
          apiError.status === 401 &&
          getStoredRefreshToken()
        ) {
          try {
            await refreshAuthenticationSession();

            const retryResponse =
              await api<
                ApiEnvelope<AuthUser> |
                  AuthUser
              >("/user/fetch-user");

            const refreshedUser =
              extractUser(
                retryResponse,
              );

            if (!refreshedUser) {
              throw new Error(
                "Unable to resolve the refreshed user session.",
              );
            }

            const transitionAt =
              getRoleTransitionAt();

            const transitionTarget =
              getRoleTransitionTarget();

            const transitionActive =
              transitionTarget ===
                USER_ROLE &&
              transitionAt !== null &&
              Date.now() < transitionAt;

            const resolvedUser =
              transitionActive
                ? {
                    ...refreshedUser,
                    role:
                      refreshedUser.role ||
                      GUEST_ROLE,
                  }
                : refreshedUser;

            if (
              refreshedUser.role?.toLowerCase() ===
              USER_ROLE
            ) {
              clearUserRoleTransition();

              localStorage.setItem(
                ROLE_STORAGE_KEY,
                USER_ROLE,
              );

              setRoleTransitionCompleted(
                true,
              );
            } else if (
              refreshedUser.role
            ) {
              localStorage.setItem(
                ROLE_STORAGE_KEY,
                refreshedUser.role,
              );
            }

            localStorage.setItem(
              USER_STORAGE_KEY,
              JSON.stringify(
                resolvedUser,
              ),
            );

            setUser(resolvedUser);
          } catch {
            clearAuthenticationStorage();
            setUser(null);
          }
        } else if (
          apiError.status === 401
        ) {
          clearAuthenticationStorage();
          setUser(null);
        }
      } finally {
        setCheckingSession(false);
      }
    }, []);

  /*
   * Load the authenticated guest account.
   */
  useEffect(() => {
    void loadAuthenticatedUser();

    const handleAuthChange = () => {
      void loadAuthenticatedUser();
    };

    const handleStorageChange = (
      event: StorageEvent,
    ) => {
      if (
        event.key ===
          ACCESS_TOKEN_STORAGE_KEY ||
        event.key ===
          REFRESH_TOKEN_STORAGE_KEY ||
        event.key === ROLE_STORAGE_KEY ||
        event.key === USER_STORAGE_KEY ||
        event.key ===
          USER_ROLE_TRANSITION_AT ||
        event.key ===
          USER_ROLE_TRANSITION_TARGET
      ) {
        void loadAuthenticatedUser();
      }
    };

    const handleWindowFocus = () => {
      void loadAuthenticatedUser();
    };

    const handlePageShow = () => {
      void loadAuthenticatedUser();
    };

    window.addEventListener(
      AUTH_CHANGE_EVENT,
      handleAuthChange,
    );

    window.addEventListener(
      "storage",
      handleStorageChange,
    );

    window.addEventListener(
      "focus",
      handleWindowFocus,
    );

    window.addEventListener(
      "pageshow",
      handlePageShow,
    );

    return () => {
      window.removeEventListener(
        AUTH_CHANGE_EVENT,
        handleAuthChange,
      );

      window.removeEventListener(
        "storage",
        handleStorageChange,
      );

      window.removeEventListener(
        "focus",
        handleWindowFocus,
      );

      window.removeEventListener(
        "pageshow",
        handlePageShow,
      );
    };
  }, [loadAuthenticatedUser]);

  /*
   * START THE ONE-HOUR TIMER IMMEDIATELY WHEN THE
   * GUEST DASHBOARD IS ENTERED.
   *
   * There is no button and no user interaction
   * required to start the timer.
   */
  useEffect(() => {
    if (!user) {
      return;
    }

    const role =
      user.role?.toLowerCase() ||
      getStoredRole()?.toLowerCase();

    if (role !== GUEST_ROLE) {
      return;
    }

    const transitionAt =
      startUserRoleTransition();

    const updateRemainingTime = () => {
      const remaining =
        transitionAt - Date.now();

      if (remaining <= 0) {
        setTransitionRemainingMs(0);

        void completeUserRoleTransition(
          user,
        );

        return;
      }

      setTransitionRemainingMs(
        remaining,
      );

      setRoleTransitionPending(true);
    };

    updateRemainingTime();

    const interval =
      window.setInterval(
        updateRemainingTime,
        1000,
      );

    return () => {
      window.clearInterval(interval);
    };
  }, [
    user,
    completeUserRoleTransition,
  ]);

  /*
   * Payment activity is an immediate role-conversion
   * trigger.
   *
   * Any payment-related page can trigger this with:
   *
   * window.dispatchEvent(
   *   new CustomEvent(
   *     "domyheritage:payment-activity",
   *   ),
   * );
   */
  useEffect(() => {
    const handlePayment =
      () => {
        void handlePaymentActivity();
      };

    window.addEventListener(
      PAYMENT_ACTIVITY_EVENT,
      handlePayment,
    );

    return () => {
      window.removeEventListener(
        PAYMENT_ACTIVITY_EVENT,
        handlePayment,
      );
    };
  }, [handlePaymentActivity]);

  /*
   * Retry an expired role transition whenever the
   * application becomes active or connectivity returns.
   */
  useEffect(() => {
    const retryExpiredTransition =
      () => {
        const transitionAt =
          getRoleTransitionAt();

        const transitionTarget =
          getRoleTransitionTarget();

        if (
          transitionTarget ===
            USER_ROLE &&
          transitionAt !== null &&
          Date.now() >= transitionAt
        ) {
          void completeUserRoleTransition(
            user,
          );
        }
      };

    window.addEventListener(
      "focus",
      retryExpiredTransition,
    );

    window.addEventListener(
      "online",
      retryExpiredTransition,
    );

    return () => {
      window.removeEventListener(
        "focus",
        retryExpiredTransition,
      );

      window.removeEventListener(
        "online",
        retryExpiredTransition,
      );
    };
  }, [
    completeUserRoleTransition,
    user,
  ]);

  const isAuthenticated =
    Boolean(user);

  const storedRole =
    getStoredRole();

  const effectiveRole =
    user?.role ||
    storedRole ||
    GUEST_ROLE;

  const displayName =
    user?.first_name ||
    user?.last_name ||
    user?.email ||
    "DomyHeritage User";

  const roleLabel =
    effectiveRole.charAt(0).toUpperCase() +
    effectiveRole.slice(1);

  const dashboardRoute =
    getDashboardRoute(
      effectiveRole,
    );

  const transitionMinutes =
    transitionRemainingMs !== null
      ? Math.max(
          0,
          Math.ceil(
            transitionRemainingMs /
              60000,
          ),
        )
      : null;

  const showGuestTimer =
    isAuthenticated &&
    effectiveRole.toLowerCase() ===
      GUEST_ROLE &&
    !roleTransitionCompleted &&
    transitionRemainingMs !== null;

  return (
    <div className="min-h-screen w-full bg-[#f7f9fc]">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#00366c]/10 px-3 py-1.5 text-xs font-semibold text-[#00366c]">
                <Sparkles className="h-3.5 w-3.5" />

                {checkingSession
                  ? "Guest Discovery"
                  : isAuthenticated
                    ? `${roleLabel} Session`
                    : "Guest Discovery"}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                {isAuthenticated
                  ? `Welcome back, ${displayName}`
                  : "Welcome to DomyHeritage"}
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Discover properties, explore locations,
                compare opportunities, experience immersive
                tours, and use Heritage AI before creating
                your account.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {isAuthenticated ? (
                effectiveRole.toLowerCase() !==
                GUEST_ROLE ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        dashboardRoute,
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30 focus:ring-offset-2"
                  >
                    <CheckCircle2 className="h-4 w-4" />

                    {`Open ${roleLabel} Dashboard`}
                  </button>
                ) : null
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      navigate("/login")
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c]/20 bg-white px-5 py-3 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-[#00366c]/5 focus:outline-none focus:ring-2 focus:ring-[#00366c]/20 focus:ring-offset-2"
                  >
                    <LogIn className="h-4 w-4" />
                    Log In
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/register")
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30 focus:ring-offset-2"
                  >
                    <UserPlus className="h-4 w-4" />
                    Create Your Account
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Authenticated session status */}
          {isAuthenticated && (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-emerald-900">
                    You are signed in
                  </p>

                  <p className="text-xs text-emerald-700">
                    {user?.email ||
                      "Authenticated DomyHeritage account"}{" "}
                    • {roleLabel}
                  </p>
                </div>
              </div>

              {effectiveRole.toLowerCase() !==
                GUEST_ROLE && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      dashboardRoute,
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 self-start rounded-lg px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 sm:self-auto"
                >
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* One-hour guest conversion timer */}
          {showGuestTimer && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#00366c]/15 bg-[#00366c]/5 px-4 py-3">
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#00366c]" />

              <div>
                <p className="text-sm font-semibold text-[#00366c]">
                  Your DomyHeritage guest session is active
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Your account will automatically become a{" "}
                  <strong>user</strong> after{" "}
                  <strong>
                    {transitionMinutes}{" "}
                    {transitionMinutes === 1
                      ? "minute"
                      : "minutes"}
                  </strong>
                  . Any payment-related activity can
                  complete the account conversion immediately.
                </p>
              </div>
            </div>
          )}

          {/* Role update in progress */}
          {roleTransitionPending &&
            transitionRemainingMs === 0 &&
            !roleTransitionCompleted && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#00366c]/15 bg-[#00366c]/5 px-4 py-3">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#00366c]" />

                <div>
                  <p className="text-sm font-semibold text-[#00366c]">
                    Completing your account conversion
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    DomyHeritage is updating your account
                    role to <strong>user</strong>.
                  </p>
                </div>
              </div>
            )}

          {/* Role update error */}
          {roleTransitionError && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm font-semibold text-amber-900">
                Account conversion is pending
              </p>

              <p className="mt-1 text-xs leading-5 text-amber-800">
                DomyHeritage could not complete the role
                update yet. The conversion will be retried
                when the application becomes active or the
                connection is restored.
              </p>
            </div>
          )}

          {/* Successful conversion */}
          {roleTransitionCompleted && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />

              <div>
                <p className="text-sm font-semibold text-emerald-900">
                  Your account is now a user account
                </p>

                <p className="mt-1 text-xs leading-5 text-emerald-700">
                  Your DomyHeritage account role has been
                  successfully updated.
                </p>
              </div>
            </div>
          )}
        </header>

        {/* Discovery hero */}
        <section className="mb-8 overflow-hidden rounded-3xl bg-[#00366c] shadow-sm">
          <div className="relative p-6 sm:p-8 lg:p-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-white/5 blur-3xl" />

            <div className="relative max-w-3xl">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white">
                <Building2 className="h-6 w-6" />
              </div>

              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Explore the DomyHeritage ecosystem
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">
                Start with public property discovery and
                move naturally from exploration to immersive
                experiences, AI-assisted discovery, and
                account creation.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      "/property-marketplace",
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-100"
                >
                  Explore Properties
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/heritage-ai-personalized-matching")
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  <Bot className="h-4 w-4" />
                  Ask Heritage AI
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Sections */}
        <main className="space-y-8">
          {guestSections.map((section) => (
            <section key={section.title}>
              <div className="mb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  {section.title}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {section.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {section.actions.map(
                  (action) => (
                    <GuestActionCard
                      key={`${section.title}-${action.title}`}
                      action={action}
                    />
                  ),
                )}
              </div>
            </section>
          ))}

          {/* Conversion */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#D4A017]/10 px-3 py-1.5 text-xs font-semibold text-[#9a7100]">
                  <UserPlus className="h-3.5 w-3.5" />

                  {isAuthenticated
                    ? "Your DomyHeritage Account"
                    : "Continue Your Journey"}
                </div>

                <h2 className="text-xl font-bold text-slate-950">
                  {isAuthenticated
                    ? "Continue exploring DomyHeritage"
                    : "Ready to make DomyHeritage your own?"}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {isAuthenticated
                    ? "Your session is active. Continue exploring the DomyHeritage discovery experience."
                    : "Create your account and select the role that matches how you want to participate in the DomyHeritage ecosystem."}
                </p>
              </div>

              {isAuthenticated ? (
                effectiveRole.toLowerCase() !==
                GUEST_ROLE ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        dashboardRoute,
                      )
                    }
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                  >
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    navigate("/register")
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  Create Your Account
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </section>
        </main>

        {/* Footer status */}
        <footer className="mt-8 flex flex-col gap-2 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>
            DomyHeritage Guest Discovery
          </span>

          <span>
            {totalDiscoveryActions} discovery experiences available
          </span>
        </footer>
      </div>
    </div>
  );
}
