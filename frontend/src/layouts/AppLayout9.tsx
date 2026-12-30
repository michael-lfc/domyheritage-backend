import { Outlet, useLocation, useNavigate } from "react-router-dom";
import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const mobileNavItems = [
  {
    label: "Home",
    path: "/dashboard",
    icon: "home",
  },
  {
    label: "Bookings",
    path: "/check-in-initiation",
    icon: "calendar_month",
  },
  {
    label: "Keys",
    path: "/digital-key-orientation",
    icon: "vpn_key",
  },
  {
    label: "Support",
    path: "/help",
    icon: "contact_support",
  },
];

export default function AppLayout9() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="pb-24 pt-16 md:ml-20 md:pb-0 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around rounded-t-xl border-t border-outline-variant bg-surface/80 py-2 shadow-lg backdrop-blur-md md:hidden"
      >
        {mobileNavItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path === "/digital-key-orientation" &&
              location.pathname === "/digital-key-orientation");

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "flex flex-col items-center justify-center rounded-full bg-secondary-container px-4 py-1 text-on-secondary-container transition-transform active:scale-90"
                  : "flex flex-col items-center justify-center px-4 py-1 text-on-surface-variant transition-transform hover:text-primary active:scale-90"
              }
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
