import {
  Home,
  Search,
  PlusCircle,
  Wallet,
  User,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const navItems = [
  {
    label: "Home",
    icon: Home,
    to: "/dashboard",
  },
  {
    label: "Explore",
    icon: Search,
    to: "/property-search-filters",
  },
  {
    label: "List",
    icon: PlusCircle,
    to: "/review-publish-listing",
    active: true,
  },
  {
    label: "Wallet",
    icon: Wallet,
    to: "/wallet",
  },
  {
    label: "Profile",
    icon: User,
    to: "/profile",
  },
];

export default function ReviewListingMobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-slate-200 bg-white/95 px-1 pb-2 pt-1 shadow-lg backdrop-blur-lg md:hidden">
      {navItems.map(({ label, icon: Icon, to, active }) => (
        <NavLink
          key={label}
          to={to}
          className={`flex min-w-[58px] flex-col items-center justify-center rounded-xl px-2 py-1.5 text-[11px] font-medium transition ${
            active
              ? "bg-[#ffc641] text-[#715300]"
              : "text-slate-500 hover:text-[#00366c]"
          }`}
        >
          <Icon
            size={21}
            strokeWidth={active ? 2.5 : 2}
            fill={active ? "currentColor" : "none"}
          />

          <span className="mt-0.5">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
