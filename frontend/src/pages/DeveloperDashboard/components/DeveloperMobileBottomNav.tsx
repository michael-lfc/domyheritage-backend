import {
  AccountBalance,
  AccountBalanceWallet,
  Home,
  Person,
  Search,
} from "@mui/icons-material";
import { NavLink } from "react-router-dom";

const items = [
  {
    label: "Home",
    path: "/dashboard",
    icon: Home,
  },
  {
    label: "Explore",
    path: "/property-search-filters",
    icon: Search,
  },
  {
    label: "Manage",
    path: "/developer-dashboard",
    icon: AccountBalance,
  },
  {
    label: "Wallet",
    path: "/wallet",
    icon: AccountBalanceWallet,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: Person,
  },
];

export default function DeveloperMobileBottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-slate-200 bg-white/95 px-1 pb-2 pt-1 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-lg md:hidden">
      {items.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) =>
            `flex min-w-[58px] flex-col items-center justify-center rounded-full px-3 py-1.5 text-[10px] font-semibold transition-all active:scale-95 ${
              isActive
                ? "bg-[#ffc641] text-[#715300]"
                : "text-slate-500"
            }`
          }
        >
          <Icon sx={{ fontSize: 21 }} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
