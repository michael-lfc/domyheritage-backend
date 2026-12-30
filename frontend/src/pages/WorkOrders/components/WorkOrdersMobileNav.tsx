import { useNavigate } from "react-router-dom";

const navigation = [
  { label: "Home", icon: "home", path: "/dashboard" },
  { label: "Explore", icon: "search", path: "/property-search-filters" },
  { label: "Tickets", icon: "receipt_long", path: "/work-orders" },
  { label: "Wallet", icon: "account_balance_wallet", path: "/wallet" },
  { label: "Profile", icon: "person", path: "/profile" },
];

export default function WorkOrdersMobileNav() {
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-slate-300 bg-white/90 px-1 pb-2 pt-1 shadow-lg backdrop-blur-lg md:hidden">
      {navigation.map((item) => {
        const active = item.path === "/work-orders";

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`flex min-w-0 flex-col items-center justify-center rounded-full px-3 py-1 transition ${
              active
                ? "bg-amber-400 text-amber-950"
                : "text-slate-500 hover:text-[#00366c]"
            }`}
          >
            <span className="material-symbols-outlined text-[22px]">
              {item.icon}
            </span>
            <span className="text-[10px] font-semibold">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
