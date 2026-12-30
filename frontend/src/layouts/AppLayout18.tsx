import {
  Bell,
  FileText,
  Home,
  UserRound,
  WalletCards,
} from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import TopNavbar from "../navigation/TopNavbar";

const navigationItems = [
  {
    label: "Home",
    path: "/dashboard",
    icon: Home,
  },
  {
    label: "Wallet",
    path: "/wallet",
    icon: WalletCards,
  },
  {
    label: "Alerts",
    path: "/notifications",
    icon: Bell,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: UserRound,
  },
];

const desktopNavigationItems = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: Home,
  },
  {
    label: "Properties",
    path: "/properties",
    icon: FileText,
  },
  {
    label: "Investments",
    path: "/invest",
    icon: WalletCards,
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
  },
  {
    label: "Documents",
    path: "/document-vault",
    icon: FileText,
  },
];

export default function AppLayout18() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return location.pathname === path;
    }

    return (
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
    );
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f7f9fc] text-[#191c1e]">
      {/* Shared application header */}
      <header className="sticky top-0 z-50">
        <TopNavbar />
      </header>

      {/* Desktop sidebar */}
      <aside
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 top-16 z-40 hidden w-64 flex-col border-r border-[#e2e7ef] bg-white px-3 py-5 shadow-[2px_0_12px_rgba(0,35,75,0.03)] md:flex"
      >
        <div className="mb-5 px-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#737782]">
            Workspace
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5">
          {desktopNavigationItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={active ? "page" : undefined}
                className={[
                  "group flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-colors duration-200",
                  active
                    ? "bg-[#e8f0fc] font-semibold text-[#00366c]"
                    : "text-[#505967] hover:bg-[#f2f5fa] hover:text-[#00366c]",
                ].join(" ")}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  strokeWidth={active ? 2.4 : 1.9}
                />

                <span className="text-sm">
                  {item.label}
                </span>

                {active && (
                  <span
                    aria-hidden="true"
                    className="ml-auto h-2 w-2 rounded-full bg-[#d4a017]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 rounded-xl border border-[#e2e7ef] bg-[#f7f9fc] p-3">
          <p className="text-xs font-semibold text-[#00366c]">
            DomyHeritage
          </p>
          <p className="mt-1 text-xs leading-5 text-[#737782]">
            Manage your property journey from one place.
          </p>
        </div>
      </aside>

      {/* Page content: reserve the full desktop sidebar width */}
      <main className="min-h-[calc(100vh-4rem)] min-w-0 pb-24 pt-5 md:ml-64 md:pb-8 md:pt-7">
        <div className="mx-auto w-full min-w-0 max-w-[1600px] px-4 sm:px-6 lg:px-8 xl:px-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 flex h-[68px] items-center justify-around border-t border-[#e2e7ef] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-5px_20px_rgba(0,35,75,0.06)] backdrop-blur-md md:hidden"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={[
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition-colors active:scale-95",
                active
                  ? "font-semibold text-[#00366c]"
                  : "text-[#737782] hover:text-[#00366c]",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-8 w-12 items-center justify-center rounded-full transition-colors",
                  active ? "bg-[#e8f0fc]" : "",
                ].join(" ")}
              >
                <Icon
                  className="h-5 w-5"
                  strokeWidth={active ? 2.4 : 1.9}
                />
              </span>

              <span className="truncate text-[11px] leading-4">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}