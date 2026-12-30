import { Outlet, useLocation, useNavigate } from "react-router-dom";

import TopNavbar from "../navigation/TopNavbar";

const navigationItems = [
  {
    label: "Home",
    icon: "home",
    path: "/dashboard",
  },
  {
    label: "Status",
    icon: "build",
    path: "/maintenance-ticket",
  },
  {
    label: "Rent",
    icon: "account_balance_wallet",
    path: "/rent-payment",
  },
  {
    label: "Profile",
    icon: "person",
    path: "/profile",
  },
];

export default function AppLayout15() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      {/* ======================================================
          L15 — Maintenance Ticket Detail / Status
          Mobile contextual navigation
          ====================================================== */}
      <main className="min-h-[calc(100vh-4rem)] pb-20 pt-16">
        <Outlet />
      </main>

      {/* L15 mobile navigation */}
      <nav
        aria-label="Maintenance navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-outline-variant bg-surface px-1 py-1 md:hidden"
      >
        {navigationItems.map((item) => {
          const isActive = location.pathname === item.path;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              className={[
                "flex flex-col items-center justify-center px-4 py-1 transition-colors active:scale-95",
                isActive
                  ? "rounded-full bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:bg-surface-container-high",
              ].join(" ")}
            >
              <span
                className="material-symbols-outlined"
                style={
                  isActive
                    ? { fontVariationSettings: "'FILL' 1" }
                    : undefined
                }
              >
                {item.icon}
              </span>

              <span className="mt-1 text-label-sm font-label-sm">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
