import { Outlet, useNavigate } from "react-router-dom";

import TopNavbar from "../navigation/TopNavbar";

const mobileNavigation = [
  {
    label: "Home",
    icon: "home",
    path: "/dashboard",
  },
  {
    label: "Explore",
    icon: "search",
    path: "/explore-properties",
  },
  {
    label: "Post",
    icon: "add_circle",
    path: "/media-documents",
  },
  {
    label: "Wallet",
    icon: "account_balance_wallet",
    path: "/wallet",
  },
  {
    label: "Profile",
    icon: "person",
    path: "/profile",
  },
];

export default function AppLayout16() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <main className="min-h-[calc(100vh-4rem)] pb-24 pt-16 md:pb-0">
        <Outlet />
      </main>

      {/* ======================================================
          L16 — Media & Documents / Post
          Mobile contextual navigation
          ====================================================== */}
      <nav
        aria-label="Post navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-1 pb-2 pt-1 backdrop-blur-lg md:hidden"
      >
        {mobileNavigation.map((item) => {
          const isActive = item.label === "Post";

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              className={[
                "flex flex-col items-center justify-center px-3 py-1 transition-colors",
                isActive
                  ? "rounded-full bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:text-primary",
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
