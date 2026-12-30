import { useEffect, useMemo, useState } from "react";
import { Bell, Search, Menu, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import api from "../services/api";

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
}

interface Notification {
  id: string | number;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

function extractUser(response: any): UserProfile {
  return (
    response?.data?.data?.data ??
    response?.data?.data ??
    response?.data ??
    {}
  );
}

function extractNotifications(response: any): Notification[] {
  const data =
    response?.data?.data?.data ??
    response?.data?.data ??
    response?.data ??
    [];

  return Array.isArray(data) ? data : [];
}

const TopNavbar = () => {
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);

  useEffect(() => {
    const accessToken = localStorage.getItem("access_token");

    if (!accessToken) {
      setLoadingUser(false);
      return;
    }

    let cancelled = false;

    const loadNavbarData = async () => {
      try {
        const [userResponse, notificationResponse] =
          await Promise.allSettled([
            api("/user/fetch-user", {
              method: "GET",
            }),
            api("/user/my-notifications", {
              method: "GET",
            }),
          ]);

        if (cancelled) {
          return;
        }

        if (userResponse.status === "fulfilled") {
          const fetchedUser = extractUser(userResponse.value);

          if (
            fetchedUser &&
            Object.keys(fetchedUser).length > 0
          ) {
            setUser(fetchedUser);

            localStorage.setItem(
              "user",
              JSON.stringify(fetchedUser)
            );
          }
        } else {
          try {
            const cachedUser = localStorage.getItem("user");

            if (cachedUser) {
              setUser(JSON.parse(cachedUser));
            }
          } catch {
            // Ignore malformed cached user.
          }
        }

        if (notificationResponse.status === "fulfilled") {
          const fetchedNotifications =
            extractNotifications(notificationResponse.value);

          setNotifications(fetchedNotifications);
        }
      } catch (error) {
        console.error(
          "Failed to load navbar data:",
          error
        );

        try {
          const cachedUser = localStorage.getItem("user");

          if (cachedUser && !cancelled) {
            setUser(JSON.parse(cachedUser));
          }
        } catch {
          // Ignore malformed cache.
        }
      } finally {
        if (!cancelled) {
          setLoadingUser(false);
        }
      }
    };

    loadNavbarData();

    return () => {
      cancelled = true;
    };
  }, []);

  const fullName = useMemo(() => {
    const name = [
      user?.first_name,
      user?.last_name,
    ]
      .filter(Boolean)
      .join(" ");

    return name || "DomyHeritage User";
  }, [user]);

  const initials = useMemo(() => {
    const first = user?.first_name?.charAt(0) || "";
    const last = user?.last_name?.charAt(0) || "";

    return (
      `${first}${last}`.toUpperCase() || "DH"
    );
  }, [user]);

  const avatar =
    user?.avatar ||
    user?.profile_image ||
    user?.profile_picture ||
    "";

  const unreadCount = useMemo(() => {
    return notifications.filter(
      (notification) =>
        notification.is_read === false
    ).length;
  }, [notifications]);

  const handleProfileClick = () => {
    navigate("/profile");
  };

  const handleNotificationsClick = () => {
    navigate("/notifications");
  };

  const closeMobileMenu = () => {
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-outline-variant bg-surface/80 backdrop-blur-md">
      <div className="flex min-h-16 items-center justify-between px-5 py-2 md:px-12">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex shrink-0 items-center gap-4"
          aria-label="DomyHeritage home"
        >
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-primary">
            <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCodf09q-_GaOTV77IlwqUmKQUF2BLa-nxmH5ZYVn02YG8hewvPjXjU8ki-Ya9Ly_MhNdhIWiYOeKIZkrwQQRm98cXGXhyjnu_xnqXhmY5whL_vrUdJ6DHDz_Fcx2b_ZWmE9BxinaBkxGcNAF9hopKRof5WI6JMbyI7oCTVxix9zFaoGYdU-oQpz1E_EM1UcvyIh3CKL1ldwscisElmpck5txYL-zZECMBILA-sU9oI-h4Q0l2kj_-HONFba3jrOUaNpKcP-MSKyvs"
            alt="DomyHeritage"
            className="h-10 w-10 object-contain"
          />
          </div>

          <h1 className="text-xl font-bold tracking-tight text-primary md:text-2xl">
            DomyHeritage
          </h1>
        </button>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 lg:flex">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="font-medium text-on-surface-variant transition-colors hover:text-primary"
          >
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => navigate("/institution-portfolio")}
            className="font-medium text-on-surface-variant transition-colors hover:text-primary"
          >
            Portfolio
          </button>

          <button
            type="button"
            onClick={() =>
              navigate("/property-marketplace")
            }
            className="font-medium text-on-surface-variant transition-colors hover:text-primary"
          >
            Markets
          </button>

          <button
            type="button"
            onClick={() =>
              navigate("/governance-voting-portal")
            }
            className="font-medium text-on-surface-variant transition-colors hover:text-primary"
          >
            Governance
          </button>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-4 lg:flex">
          <button
            type="button"
            onClick={() =>
              navigate("/search")
            }
            className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary"
            aria-label="Search properties"
          >
            <Search
              className="h-5 w-5"
              strokeWidth={2}
            />
          </button>

          <button
            type="button"
            onClick={handleNotificationsClick}
            className="relative rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary"
            aria-label={
              unreadCount > 0
                ? `${unreadCount} unread notifications`
                : "Notifications"
            }
          >
            <Bell
              className="h-5 w-5"
              strokeWidth={2}
            />

            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
            )}
          </button>

          <div className="h-6 w-px bg-outline-variant" />

          <button
            type="button"
            onClick={handleProfileClick}
            className="flex items-center gap-3 pl-1"
            aria-label={`Profile: ${fullName}`}
          >
            <div className="text-right">
              <p className="text-sm font-medium leading-none text-on-surface">
                {loadingUser
                  ? "Loading..."
                  : fullName}
              </p>

              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-secondary">
                Heritage Platinum
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary-container bg-primary/10">
              {avatar ? (
                <img
                  src={avatar}
                  alt={fullName}
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display =
                      "none";
                  }}
                />
              ) : (
                <span className="text-sm font-bold text-primary">
                  {initials}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={() =>
              navigate("/property-search-filters")
            }
            className="rounded-full p-2 text-primary transition-colors hover:bg-surface-container"
            aria-label="Search properties"
          >
            <Search
              className="h-5 w-5"
              strokeWidth={2}
            />
          </button>

          <button
            type="button"
            onClick={handleNotificationsClick}
            className="relative rounded-full p-2 text-primary transition-colors hover:bg-surface-container"
            aria-label="Notifications"
          >
            <Bell
              className="h-5 w-5"
              strokeWidth={2}
            />

            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpen((previous) => !previous)}
            className="rounded-lg p-2 text-primary transition-colors hover:bg-surface-container"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="border-t border-outline-variant bg-surface lg:hidden">
          <nav className="flex flex-col gap-1 p-4">
            <button
              type="button"
              onClick={() => {
                navigate("/dashboard");
                closeMobileMenu();
              }}
              className="rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/institution-portfolio");
                closeMobileMenu();
              }}
              className="rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              Portfolio
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/property-marketplace");
                closeMobileMenu();
              }}
              className="rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              Markets
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/governance-voting-portal");
                closeMobileMenu();
              }}
              className="rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              Governance
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/property-search-filters");
                closeMobileMenu();
              }}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              <Search className="h-5 w-5 text-primary" />
              Search Properties
            </button>

            <button
              type="button"
              onClick={() => {
                navigate("/notifications");
                closeMobileMenu();
              }}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
            >
              <div className="relative">
                <Bell className="h-5 w-5 text-primary" />

                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                )}
              </div>

              <span>Notifications</span>

              {unreadCount > 0 && (
                <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-bold text-white">
                  {unreadCount > 99
                    ? "99+"
                    : unreadCount}
                </span>
              )}
            </button>

            <hr className="my-2 border-outline-variant" />

            <button
              type="button"
              onClick={() => {
                navigate("/profile");
                closeMobileMenu();
              }}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-surface-container"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary-container bg-primary/10">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-primary">
                    {initials}
                  </span>
                )}
              </div>

              <div>
                <p className="font-medium text-on-surface">
                  {fullName}
                </p>

                <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                  Heritage Platinum
                </p>
              </div>
            </button>

            {!loadingUser && !user && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    navigate("/login");
                    closeMobileMenu();
                  }}
                  className="rounded-xl px-4 py-3 text-left font-medium text-on-surface transition-colors hover:bg-surface-container"
                >
                  Sign In
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigate("/register");
                    closeMobileMenu();
                  }}
                  className="mt-2 rounded-full bg-primary px-5 py-3 text-center font-semibold text-on-primary transition-opacity hover:opacity-90"
                >
                  Get Started
                </button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

export default TopNavbar;
