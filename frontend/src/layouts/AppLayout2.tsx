import { Outlet, useLocation, useNavigate } from "react-router-dom";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const mobileNavigation = [
  {
    label: "Onboarding",
    path: "/agent-onboarding-progress",
    icon: "assignment_ind",
  },
  {
    label: "Training",
    path: "/agent-training-modules",
    icon: "model_training",
  },
  {
    label: "Help",
    path: "/agent-help-support-hub",
    icon: "quiz",
  },
  {
    label: "Settings",
    path: "/settings",
    icon: "settings",
  },
];

export default function AppLayout2() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="pb-24 pt-16 md:ml-20 md:pb-8 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="L2 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around rounded-t-xl border-t border-outline-variant bg-surface-container px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg md:hidden"
      >
        {mobileNavigation.map((item) => {
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={`flex w-16 flex-col items-center justify-center rounded-xl p-2 transition-transform active:scale-95 ${
                active
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-variant hover:bg-surface-container-highest"
              }`}
            >
              <span
                className={`material-symbols-outlined ${
                  active ? "fill" : ""
                }`}
              >
                {item.icon}
              </span>

              <span className="mt-1 text-xs font-medium leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
