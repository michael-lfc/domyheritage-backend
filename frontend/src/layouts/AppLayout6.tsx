import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Search,
  Landmark,
  Wallet,
  User,
} from "lucide-react";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const navigationItems = [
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
    label: "Invest",
    path: "/invest",
    icon: Landmark,
  },
  {
    label: "Portfolio",
    path: "/asset-performance",
    icon: Wallet,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: User,
  },
];

export default function AppLayout6() {
  const navigate = useNavigate();
  const location = useLocation();

  const isPortfolioActive =
    location.pathname === "/asset-performance-detail" ||
    location.pathname === "/asset-performance";

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="min-h-screen pb-20 pt-16 md:ml-20 lg:ml-20 md:pb-0">
        <Outlet />
      </main>

      <nav
        aria-label="Portfolio navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-1 pb-2 pt-1 shadow-lg backdrop-blur-lg md:hidden"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;

          const active =
            item.label === "Portfolio"
              ? isPortfolioActive
              : location.pathname === item.path;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "flex min-w-16 flex-col items-center justify-center rounded-full bg-secondary-container px-4 py-1 text-on-secondary-container transition-transform active:scale-95"
                  : "flex min-w-16 flex-col items-center justify-center rounded-xl px-4 py-1 text-on-surface-variant transition-colors hover:bg-surface-container-high"
              }
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.5 : 2}
                fill={active ? "currentColor" : "none"}
              />

              <span className="mt-0.5 text-[10px] font-medium leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
