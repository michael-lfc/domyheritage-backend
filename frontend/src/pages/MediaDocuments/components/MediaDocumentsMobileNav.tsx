import {
  Home,
  Search,
  PlusCircle,
  Wallet,
  User,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

const items = [
  {
    label: "Home",
    icon: Home,
    path: "/dashboard",
  },
  {
    label: "Explore",
    icon: Search,
    path: "/property-search-filters",
  },
  {
    label: "Post",
    icon: PlusCircle,
    path: "/media-documents",
    active: true,
  },
  {
    label: "Wallet",
    icon: Wallet,
    path: "/wallet",
  },
  {
    label: "Profile",
    icon: User,
    path: "/profile",
  },
];

export default function MediaDocumentsMobileNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-[#c2c6d2] bg-white/90 px-1 pb-2 pt-1 backdrop-blur-lg md:hidden">
      {items.map((item) => {
        const Icon = item.icon;

        const isActive =
          item.active || location.pathname === item.path;

        return (
          <button
            key={item.label}
            type="button"
            onClick={() => navigate(item.path)}
            className={[
              "flex min-w-[64px] flex-col items-center justify-center rounded-full px-3 py-1.5 transition-colors",
              isActive
                ? "bg-[#ffc641] text-[#5c4300]"
                : "text-[#424751] hover:bg-[#f2f4f7]",
            ].join(" ")}
          >
            <Icon size={21} strokeWidth={2} />

            <span className="mt-0.5 text-[10px] font-semibold">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
