import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  CalendarDays,
  KeyRound,
  CircleHelp,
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
    label: "Bookings",
    path: "/check-in-initiation",
    icon: CalendarDays,
  },
  {
    label: "Keys",
    path: "/digital-key-orientation",
    icon: KeyRound,
  },
  {
    label: "Support",
    path: "/help",
    icon: CircleHelp,
  },
];

export default function AppLayout7() {
  const navigate = useNavigate();
  const location = useLocation();

  const isBookingsActive =
    location.pathname === "/check-in-initiation";

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="min-h-screen pb-20 pt-16 md:ml-20 lg:ml-20 md:pb-0">
        <Outlet />
      </main>

      <nav
        aria-label="Bookings navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around rounded-t-xl border-t border-outline-variant bg-surface/90 py-2 shadow-lg backdrop-blur-md md:hidden"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;

          const active =
            item.label === "Bookings"
              ? isBookingsActive
              : location.pathname === item.path;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "flex min-w-16 flex-col items-center justify-center rounded-full bg-secondary-container px-4 py-1 text-on-secondary-container transition-transform active:scale-90"
                  : "flex min-w-16 flex-col items-center justify-center px-4 py-1 text-on-surface-variant transition-transform hover:text-primary active:scale-90"
              }
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.5 : 2}
              />

              <span className="mt-1 text-[10px] font-medium leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
