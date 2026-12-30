import {
  ArrowRight,
  BarChart3,
  Building2,
  History,
  List,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface SecondaryMarketProperty {
  id: string;
}

interface SecondaryMarketCardProps {
  properties?: SecondaryMarketProperty[];
}

export default function SecondaryMarketCard({
  properties = [],
}: SecondaryMarketCardProps) {
  const navigate = useNavigate();

  const links = [
    {
      label: "Active Listings",
      icon: List,
    },
    {
      label: "Recent Sales",
      icon: BarChart3,
    },
    {
      label: "Trade History",
      icon: History,
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-[20px] bg-[#0b4d91] p-6 text-white sm:p-8">
      <div className="relative z-10">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-200">
          Marketplace
        </p>

        <h3 className="text-2xl font-bold">
          Secondary Market
        </h3>

        <p className="mt-2 max-w-sm text-sm leading-6 text-blue-100">
          Manage your property activity and explore
          available opportunities on the marketplace.
        </p>

        <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
            <Building2 size={20} />
          </div>

          <div>
            <p className="text-2xl font-bold">
              {properties.length}
            </p>

            <p className="text-xs text-blue-100">
              Properties on your account
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {links.map(
            ({ label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                className="group flex w-full items-center justify-between rounded-xl border border-white/20 bg-white/10 p-4 text-left transition-all hover:bg-white/20"
                onClick={() =>
                  navigate("/transactions")
                }
              >
                <span className="flex items-center gap-3 text-sm font-semibold">
                  <Icon size={18} />
                  {label}
                </span>

                <ArrowRight
                  size={18}
                  className="transition-transform group-hover:translate-x-1"
                />
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            navigate("/explore-properties")
          }
          className="mt-7 w-full rounded-xl bg-[#ffc641] py-3.5 text-sm font-bold text-[#261a00] shadow-lg transition-all hover:scale-[1.02] active:scale-95"
        >
          Go to Marketplace
        </button>
      </div>

      <div className="absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
    </section>
  );
}
