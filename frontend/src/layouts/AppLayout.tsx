import { Outlet, useLocation, useNavigate } from "react-router-dom";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const mobileNavigation = [
  {
    label: "Home",
    path: "/dashboard",
    icon: "home",
  },
  {
    label: "Explore",
    path: "/explore-properties",
    icon: "search",
  },
  {
    label: "Invest",
    path: "/investment",
    icon: "account_balance",
  },
  {
    label: "Wallet",
    path: "/wallet",
    icon: "account_balance_wallet",
  },
  {
    label: "Profile",
    path: "/profile",
    icon: "person",
  },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return location.pathname === "/dashboard" || location.pathname === "/welcome";
    }

    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="pb-24 pt-16 md:ml-20 md:pb-8 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="L1 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-2 py-2 shadow-lg backdrop-blur-lg md:hidden"
      >
        {mobileNavigation.map((item) => {
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center px-4 py-1 transition-transform duration-150 active:scale-95 ${
                active
                  ? "rounded-full bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              <span
                className="material-symbols-outlined"
                style={
                  active
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>

              <span className="text-[10px] font-medium leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
