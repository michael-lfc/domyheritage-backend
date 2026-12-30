import { Link, useNavigate } from "react-router-dom";
import { Bell, Home, LogIn, UserRound } from "lucide-react";
import type { UserProfile } from "../types";

interface MarketplaceHeaderProps {
  user: UserProfile | null;
  unreadNotifications: number;
}

const MarketplaceHeader = ({
  user,
  unreadNotifications,
}: MarketplaceHeaderProps) => {
  const navigate = useNavigate();

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "Profile";

  const avatar = user?.avatar || user?.profile_image;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2"
          aria-label="DomyHeritage home"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
            <Home size={18} />
          </div>

          <div className="hidden sm:block">
            <p className="text-[11px] font-bold tracking-[0.22em] text-[#00366c]">
              LUXE ASSETS
            </p>
            <p className="text-xs font-medium text-slate-500">
              DomyHeritage
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <Link
            to="/"
            className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
          >
            Home
          </Link>

          <Link
            to="/property-marketplace-official"
            className="text-sm font-semibold text-[#00366c]"
          >
            Explore
          </Link>

          <Link
            to="/investment-opportunities"
            className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
          >
            Invest
          </Link>

          <Link
            to="/wallet"
            className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
          >
            Wallet
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate("/notifications")}
                className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
                aria-label="Notifications"
              >
                <Bell size={20} />

                {unreadNotifications > 0 && (
                  <span className="absolute right-1 top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="flex items-center gap-2 rounded-full p-1.5 transition hover:bg-slate-100"
                aria-label={`Open ${displayName} profile`}
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt={displayName}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-white">
                    <UserRound size={17} />
                  </span>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="flex items-center gap-2 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              <LogIn size={16} />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default MarketplaceHeader;
