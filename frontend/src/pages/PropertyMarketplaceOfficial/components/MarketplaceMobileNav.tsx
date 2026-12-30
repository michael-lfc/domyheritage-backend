import {
  Bell,
  Home,
  Search,
  UserRound,
  Wallet,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const MarketplaceMobileNav = () => {
  const location = useLocation();

  const items = [
    {
      label: "Home",
      path: "/",
      icon: Home,
    },
    {
      label: "Explore",
      path: "/property-marketplace-official",
      icon: Search,
    },
    {
      label: "Invest",
      path: "/investment-opportunities",
      icon: Bell,
    },
    {
      label: "Wallet",
      path: "/wallet",
      icon: Wallet,
    },
    {
      label: "Profile",
      path: "/profile",
      icon: UserRound,
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-around">
        {items.map(({ label, path, icon: Icon }) => {
          const active =
            path === "/"
              ? location.pathname === "/"
              : location.pathname === path;

          return (
            <Link
              key={path}
              to={path}
              className={`flex min-w-14 flex-col items-center gap-1 px-2 py-2.5 text-[10px] font-semibold transition ${
                active
                  ? "text-[#00366c]"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MarketplaceMobileNav;
