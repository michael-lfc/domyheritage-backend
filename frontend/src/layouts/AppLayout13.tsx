import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  CircleHelp,
  Compass,
  LayoutDashboard,
  ReceiptText,
  Shield,
  TrendingUp,
} from "lucide-react";

const navItem =
  "group/item flex items-center gap-3 rounded-xl border-r-4 border-transparent px-4 py-3 text-sm font-semibold transition-all duration-200";

const activeNavItem =
  "border-primary bg-surface-container-high text-primary shadow-sm";

const inactiveNavItem =
  "text-on-surface-variant hover:bg-surface-container-low hover:text-primary";

export default function AppLayout13() {
  const navigate = useNavigate();
  const location = useLocation();

  const mobileNavigationItems = [
    { label: "Dashboard", icon: "dashboard", path: "/dashboard" },
    { label: "Properties", icon: "domain", path: "/properties" },
    { label: "Investments", icon: "trending_up", path: "/invest" },
    { label: "Transactions", icon: "receipt_long", path: "/transactions" },
  ];

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <div className="flex min-h-screen">
        {/* Desktop L13 Sidebar */}
        <aside
          className="
            group fixed left-0 top-16 bottom-0 z-40 hidden w-20 flex-col
            overflow-hidden border-r border-outline-variant bg-surface
            px-2 py-6 shadow-sm
            transition-[width] duration-300 ease-out
            hover:w-64 md:flex
          "
        >
          {/* DomyHeritage branding */}
          <div className="mb-8 flex min-w-0 items-center gap-3 px-2">
            <div
              className="
                flex h-10 w-10 shrink-0 items-center justify-center
                overflow-hidden rounded-lg bg-white
              "
            >
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCodf09q-_GaOTV77IlwqUmKQUF2BLa-nxmH5ZYVn02YG8hewvPjXjU8ki-Ya9Ly_MhNdhIWiYOeKIZkrwQQRm98cXGXhyjnu_xnqXhmY5whL_vrUdJ6DHDz_Fcx2b_ZWmE9BxinaBkxGcNAF9hopKRof5WI6JMbyI7oCTVxix9zFaoGYdU-oQpz1E_EM1UcvyIh3CKL1ldwscisElmpck5txYL-zZECMBILA-sU9oI-h4Q0l2kj_-HONFba3jrOUaNpKcP-MSKyvs"
                alt="DomyHeritage"
                className="h-10 w-10 object-contain"
              />
            </div>

            <div
              className="
                min-w-0 overflow-hidden whitespace-nowrap
                opacity-0 transition-opacity duration-200
                group-hover:opacity-100
              "
            >
              <h1 className="text-lg font-bold tracking-tight text-primary">
                DomyHeritage
              </h1>

              <p className="text-[9px] font-medium uppercase tracking-[0.18em] text-outline">
                Property Management
              </p>
            </div>
          </div>

          {/* Primary navigation */}
          <nav className="flex min-w-0 flex-1 flex-col gap-1">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <LayoutDashboard className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Dashboard
              </span>
            </NavLink>

            <NavLink
              to="/properties"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <Compass className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Properties
              </span>
            </NavLink>

            <NavLink
              to="/invest"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <TrendingUp className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Investments
              </span>
            </NavLink>

            <NavLink
              to="/transactions"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <ReceiptText className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Transactions
              </span>
            </NavLink>

            <NavLink
              to="/security"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <Shield className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Security
              </span>
            </NavLink>

            <NavLink
              to="/help"
              className={({ isActive }) =>
                `${navItem} ${
                  isActive ? activeNavItem : inactiveNavItem
                }`
              }
            >
              <CircleHelp className="h-5 w-5 shrink-0" />

              <span className="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                Support
              </span>
            </NavLink>
          </nav>

          {/* Investment / subscription status */}
          <div className="mt-6 min-w-0 px-1">
            <div
              className="
                flex w-full min-w-0 flex-col overflow-hidden rounded-2xl
                bg-primary p-2 text-white shadow-lg
                transition-all duration-300
                group-hover:p-4
              "
            >
              <div className="flex min-w-0 items-center justify-center gap-2 group-hover:justify-between">
                <div
                  className="
                    min-w-0 overflow-hidden whitespace-nowrap
                    opacity-0 transition-opacity duration-200
                    group-hover:opacity-100
                  "
                >
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white/70">
                    Investment Status
                  </p>

                  <span className="text-base font-bold">
                    Premium Tier
                  </span>
                </div>

                <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new Event("domyheritage:open-subscription"),
                )
              }
              aria-label="View subscription plans"
              title="View subscription plans"
              className="flex shrink-0 items-center justify-center rounded-lg transition hover:scale-110"
            >
              <Award className="h-5 w-5 text-secondary-container" />
            </button>
              </div>

              <NavLink
                to="/investment-opportunities"
                className="
                  mt-2 flex h-9 w-full shrink-0 items-center justify-center
                  overflow-hidden rounded-lg bg-secondary-container
                  text-xs font-bold text-on-secondary-container
                  transition-all duration-200
                  hover:scale-[1.02] hover:brightness-105
                  active:scale-[0.98]
                  group-hover:mt-3
                "
                aria-label="New Investment"
              >
                <span className="block text-base font-bold group-hover:hidden">
                  +
                </span>

                <span className="hidden whitespace-nowrap group-hover:block">
                  New Investment
                </span>
              </NavLink>
            </div>
          </div>

          {/* Member identity */}
          <div className="mt-3 min-w-0 px-1">
            <NavLink
              to="/profile"
              className="
                flex min-w-0 items-center justify-center gap-3
                overflow-hidden rounded-xl
                border border-outline-variant/60
                bg-surface-container-low p-2
                transition-all duration-200
                group-hover:justify-start
                group-hover:shadow-sm
              "
            >
              <div
                className="
                  flex h-9 w-9 shrink-0 items-center justify-center
                  rounded-full bg-secondary-fixed
                  text-sm font-bold text-on-secondary-fixed
                "
              >
                H
              </div>

              <div
                className="
                  min-w-0 overflow-hidden whitespace-nowrap
                  opacity-0 transition-opacity duration-200
                  group-hover:opacity-100
                "
              >
                <p className="truncate text-xs font-bold text-on-surface">
                  Heritage Member
                </p>

                <p className="truncate text-[9px] uppercase tracking-wide text-outline">
                  Premium Investor
                </p>
              </div>
            </NavLink>
          </div>
        </aside>

        {/* Main content */}
        <main className="min-h-screen w-full pt-16 md:ml-20">
          <Outlet />
        </main>
      </div>


        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/90 px-2 pb-2 pt-2 shadow-lg backdrop-blur-lg md:hidden">
          {mobileNavigationItems.map((item) => {
            const active =
              location.pathname === item.path ||
              (item.path === "/properties" &&
                location.pathname.startsWith("/property"));

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex min-w-16 flex-col items-center justify-center rounded-full px-3 py-1.5 transition-all ${
                  active
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-variant hover:bg-surface-container"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <span
                  className="material-symbols-outlined"
                  style={
                    active
                      ? { fontVariationSettings: "'FILL' 1" }
                      : undefined
                  }
                >
                  {item.icon}
                </span>

                <span
                  className={`text-[10px] ${
                    active ? "font-bold" : "font-medium"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className={`flex min-w-16 flex-col items-center justify-center rounded-full px-3 py-1.5 transition-all ${
              location.pathname === "/profile"
                ? "bg-primary-container text-on-primary-container"
                : "text-on-surface-variant hover:bg-surface-container"
            }`}
            aria-current={
              location.pathname === "/profile" ? "page" : undefined
            }
          >
            <span
              className="material-symbols-outlined"
              style={
                location.pathname === "/profile"
                  ? { fontVariationSettings: "'FILL' 1" }
                  : undefined
              }
            >
              person
            </span>

            <span
              className={`text-[10px] ${
                location.pathname === "/profile"
                  ? "font-bold"
                  : "font-medium"
              }`}
            >
              Profile
            </span>
          </button>
        </nav>
    </div>
  );
}
