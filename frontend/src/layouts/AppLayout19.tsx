import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Search,
  PlusCircle,
  Wallet,
  UserRound,
  LayoutDashboard,
  Building2,
  TrendingUp,
  FileText,
} from "lucide-react";

import TopNavbar from "../navigation/TopNavbar";

const desktopNavigation = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Properties",
    path: "/properties",
    icon: Building2,
  },
  {
    label: "Investments",
    path: "/invest",
    icon: TrendingUp,
  },
  {
    label: "List",
    path: "/review-publish-listing",
    icon: PlusCircle,
  },
  {
    label: "Documents",
    path: "/document-vault",
    icon: FileText,
  },
];

const mobileNavigation = [
  {
    label: "Home",
    path: "/dashboard",
    icon: Home,
  },
  {
    label: "Explore",
    path: "/explore-properties",
    icon: Search,
  },
  {
    label: "List",
    path: "/review-publish-listing",
    icon: PlusCircle,
  },
  {
    label: "Wallet",
    path: "/wallet",
    icon: Wallet,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: UserRound,
  },
];

export default function AppLayout19() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return location.pathname === "/dashboard";
    }

    return (
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      {/* L19 Desktop Navigation */}
      <aside className="fixed left-0 top-16 z-40 hidden h-[calc(100vh-4rem)] w-20 flex-col border-r border-outline-variant bg-surface px-3 py-5 md:flex lg:w-64 lg:px-4">
        <nav
          aria-label="L19 desktop navigation"
          className="flex flex-1 flex-col gap-2"
        >
          {desktopNavigation.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex items-center gap-4 rounded-xl px-4 py-3 text-left transition-colors",
                  active
                    ? "bg-secondary-container font-bold text-on-secondary-container"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-primary",
                ].join(" ")}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  strokeWidth={active ? 2.5 : 2}
                />

                <span className="hidden text-sm font-medium lg:block">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Page Content */}
      <main className="min-h-screen pb-20 pt-16 md:ml-20 md:pb-8 lg:ml-64">
        <Outlet />
      </main>

      {/* L19 Mobile Navigation */}
      <nav
        aria-label="L19 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-2 pb-2 pt-2 shadow-lg backdrop-blur-lg md:hidden"
      >
        {mobileNavigation.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={[
                "flex flex-col items-center justify-center px-3 py-1 transition-all duration-150 active:scale-95",
                active
                  ? "rounded-full bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:text-primary",
              ].join(" ")}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.5 : 2}
                fill={
                  active && item.label === "List"
                    ? "currentColor"
                    : "none"
                }
              />

              <span
                className={[
                  "mt-0.5 text-[11px] leading-4",
                  active ? "font-semibold" : "font-medium",
                ].join(" ")}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
