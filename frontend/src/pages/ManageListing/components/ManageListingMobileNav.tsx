import {
  Home,
  Search,
  Building2,
  Wallet,
  User,
} from "lucide-react";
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
    path: "/manage-listing",
    icon: Building2,
  },
  {
    label: "Wallet",
    path: "/wallet",
    icon: Wallet,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: User,
  },
];

export default function ManageListingMobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-slate-200 bg-white/90 px-1 pb-2 pt-1 shadow-lg backdrop-blur-lg md:hidden">
      {items.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) =>
            [
              "flex min-w-0 flex-col items-center justify-center rounded-full px-3 py-1.5 transition-all duration-150 active:scale-95",
              isActive
                ? "bg-[#ffc641] text-[#5c4300]"
                : "text-slate-500 hover:text-[#00366c]",
            ].join(" ")
          }
        >
          <Icon size={20} strokeWidth={2} />
          <span className="mt-0.5 text-[10px] font-medium">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
