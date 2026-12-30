import { Outlet, useNavigate } from "react-router-dom";
import {
  Home,
  BarChart3,
  Search,
  Wallet,
  User,
} from "lucide-react";

import DesktopSidebar from "../navigation/DesktopSidebar";
import TopNavbar from "../navigation/TopNavbar";

export default function AppLayout3() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Shared desktop/top navigation */}
      <TopNavbar />

      <DesktopSidebar />

      {/* Page content */}
      <main className="min-h-screen pb-20 pt-16 md:ml-20 md:pb-0 lg:ml-20">
        <Outlet />
      </main>

      {/* L3 Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 z-50 w-full rounded-t-xl border-t border-outline-variant bg-surface-container-lowest shadow-md md:hidden">
        <div className="flex w-full items-center justify-around px-2 py-2">
          {/* Home */}
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex flex-col items-center justify-center py-1 text-on-surface-variant transition-transform duration-150 hover:text-primary active:scale-95"
            aria-label="Home"
          >
            <Home className="h-5 w-5" strokeWidth={2} />
            <span className="mt-1 text-[11px] font-medium">
              Home
            </span>
          </button>

          {/* Leaderboard - Active */}
          <button
            type="button"
            onClick={() =>
              navigate("/agent-leaderboard-recognition")
            }
            className="flex flex-col items-center justify-center rounded-xl bg-primary-container px-4 py-1 text-on-primary-container transition-transform duration-150 hover:text-primary active:scale-95"
            aria-label="Leaderboard"
            aria-current="page"
          >
            <BarChart3
              className="h-5 w-5"
              strokeWidth={2.25}
            />
            <span className="mt-1 text-[11px] font-medium">
              Leaderboard
            </span>
          </button>

          {/* Explore */}
          <button
            type="button"
            onClick={() => navigate("/explore-properties")}
            className="flex flex-col items-center justify-center py-1 text-on-surface-variant transition-transform duration-150 hover:text-primary active:scale-95"
            aria-label="Explore"
          >
            <Search className="h-5 w-5" strokeWidth={2} />
            <span className="mt-1 text-[11px] font-medium">
              Explore
            </span>
          </button>

          {/* Wallet */}
          <button
            type="button"
            onClick={() => navigate("/wallet")}
            className="flex flex-col items-center justify-center py-1 text-on-surface-variant transition-transform duration-150 hover:text-primary active:scale-95"
            aria-label="Wallet"
          >
            <Wallet className="h-5 w-5" strokeWidth={2} />
            <span className="mt-1 text-[11px] font-medium">
              Wallet
            </span>
          </button>

          {/* Profile */}
          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex flex-col items-center justify-center py-1 text-on-surface-variant transition-transform duration-150 hover:text-primary active:scale-95"
            aria-label="Profile"
          >
            <User className="h-5 w-5" strokeWidth={2} />
            <span className="mt-1 text-[11px] font-medium">
              Profile
            </span>
          </button>
        </div>

        {/* Spacer for fixed navigation */}
        <div className="h-[8px]" />
      </nav>
    </div>
  );
}

