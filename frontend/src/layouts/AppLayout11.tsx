import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  Brain,
  Landmark,
  User,
} from "lucide-react";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const navItems = [
  {
    label: "Home",
    path: "/dashboard",
    icon: Home,
  },
  {
    label: "AI Advisor",
    path: "/ai-portfolio-advisor",
    icon: Brain,
  },
  {
    label: "Invest",
    path: "/invest",
    icon: Landmark,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: User,
  },
];

export default function AppLayout11() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === "/ai-portfolio-advisor") {
      return location.pathname === path;
    }

    return location.pathname === path;
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="min-h-[calc(100vh-4rem)] pb-20 md:ml-20 md:pb-0 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="AI Advisor mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-2 py-1.5 pb-2 backdrop-blur-lg md:hidden"
      >
        {navItems.map(({ label, path, icon: Icon }) => {
          const active = isActive(path);

          return (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              className={[
                "flex min-w-16 flex-col items-center justify-center px-4 py-1 text-center transition-colors",
                active
                  ? "rounded-full bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:text-primary",
              ].join(" ")}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.5 : 2}
                fill={active ? "currentColor" : "none"}
              />

              <span className="mt-0.5 text-[10px] font-medium leading-tight">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
