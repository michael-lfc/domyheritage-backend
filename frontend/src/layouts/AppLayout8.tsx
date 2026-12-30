import { Outlet, useLocation, useNavigate } from "react-router-dom";
import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

const mobileNavItems = [
  {
    label: "Mortgages",
    icon: "account_balance",
    path: "/diaspora-mortgage-support",
  },
  {
    label: "Inventory",
    icon: "domain",
    path: "/developer-inventory-management",
  },
  {
    label: "Legal",
    icon: "gavel",
    path: "/regional-legal-monitoring",
  },
  {
    label: "Profile",
    icon: "person",
    path: "/profile",
  },
];

export default function AppLayout8() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === "/profile") {
      return location.pathname === "/profile";
    }

    return location.pathname === path;
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="pb-24 pt-16 md:ml-20 md:pb-0 lg:ml-20">
        <Outlet />
      </main>

      <nav
        aria-label="L8 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around rounded-t-xl border-t border-outline-variant bg-surface/80 px-4 py-2 shadow-sm backdrop-blur-md md:hidden"
      >
        {mobileNavItems.map((item) => {
          const active = isActive(item.path);

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "flex flex-col items-center justify-center rounded-full bg-secondary-container px-4 py-1 text-on-secondary-container transition-transform duration-200 active:scale-95"
                  : "flex flex-col items-center justify-center text-on-surface-variant opacity-70 transition-transform duration-200 hover:text-primary active:scale-95"
              }
            >
              <span
                className="material-symbols-outlined"
                aria-hidden="true"
              >
                {item.icon}
              </span>

              <span className="mt-1 text-xs font-medium">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
