import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  FileText,
  Home,
  Mail,
  UserRound,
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
    label: "Messages",
    path: "/messages",
    icon: Mail,
  },
  {
    label: "Policy",
    path: "/governance-policy-center",
    icon: FileText,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: UserRound,
  },
];

export default function AppLayout17() {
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

      <DesktopSidebar />

      <main className="min-h-screen pb-20 pt-16 md:ml-20 md:pb-8 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="L17 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex h-16 w-full items-center justify-around border-t border-outline-variant bg-surface px-4 shadow-lg md:hidden"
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
                "flex flex-col items-center justify-center transition-all duration-150 active:scale-95",
                active
                  ? "rounded-full bg-secondary-container px-4 py-1 text-on-secondary-container"
                  : "text-on-surface-variant hover:text-primary",
              ].join(" ")}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.4 : 2}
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
