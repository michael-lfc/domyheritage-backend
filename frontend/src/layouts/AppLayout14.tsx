import { Outlet, useLocation, useNavigate } from "react-router-dom";

import TopNavbar from "../navigation/TopNavbar";
import MobileBottomNav from "../navigation/MobileBottomNav";

const navigationItems = [
  {
    label: "Chats",
    icon: "forum",
    path: "/messages",
  },
  {
    label: "Offers",
    icon: "handshake",
    path: "/manage-offer",
  },
  {
    label: "Docs",
    icon: "description",
    path: "/document-vault",
  },
  {
    label: "Insights",
    icon: "analytics",
    path: "/asset-performance",
  },
];

export default function AppLayout14() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      {/* ======================================================
          L14 — Manage Offer / Offers
          Desktop contextual sidebar
          ====================================================== */}
      <nav
        aria-label="Offer management navigation"
        className="fixed left-0 top-16 z-30 hidden h-[calc(100vh-4rem)] w-20 flex-col border-r border-outline-variant bg-surface-container-low py-6 md:flex"
      >
        <div className="flex flex-col items-center gap-8">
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
                  "flex flex-col items-center justify-center rounded-xl p-3 transition-colors",
                  isActive
                    ? "bg-primary-container/10 text-primary"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-primary",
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

                <span
                  className={[
                    "mt-1 text-[10px]",
                    isActive ? "font-bold" : "font-medium",
                  ].join(" ")}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="min-h-[calc(100vh-4rem)] pb-20 pt-16 md:ml-20 md:pb-0">
        <Outlet />
      </main>

      <MobileBottomNav />
    </div>
  );
}
