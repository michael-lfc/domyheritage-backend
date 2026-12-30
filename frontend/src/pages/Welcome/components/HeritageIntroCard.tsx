import { Link } from "react-router-dom";

export default function HeritageIntroCard() {
  return (
    <section className="px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
      <div className="mx-auto grid max-w-[1280px] gap-6 lg:grid-cols-12">
        {/* Main property card */}
        <div className="group overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white lg:col-span-8">
          <div className="relative h-64 overflow-hidden sm:h-80">
            <img
              src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85"
              alt="Contemporary residential property"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

            <div className="absolute left-5 top-5">
              <span className="rounded-full bg-[#00366c] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
                Property Discovery
              </span>
            </div>

            <div className="absolute bottom-5 left-5 right-5">
              <p className="text-xs font-medium uppercase tracking-[0.15em] text-white/80">
                Discover your next property
              </p>

              <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Find spaces that fit your future.
              </h2>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <h3 className="text-xl font-bold text-[#00366c] sm:text-2xl">
              Explore a smarter way to discover property
            </h3>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#424751] sm:text-base">
              Browse properties with the information you need to make better
              decisions. Move from discovery to ownership with a connected
              digital experience.
            </p>

            <Link
              to="/explore-properties"
              className="mt-6 inline-flex items-center gap-1 text-sm font-bold text-[#00366c] transition-colors hover:text-[#0b4d91]"
            >
              Explore Properties

              <span className="material-symbols-outlined text-[19px] transition-transform group-hover:translate-x-1">
                chevron_right
              </span>
            </Link>
          </div>
        </div>

        {/* Digital wallet */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#c2c6d2] bg-white p-6 sm:p-8 lg:col-span-4">
          <div>
            <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-xl bg-[#f2f4f7]">
              <span className="material-symbols-outlined text-[25px] text-[#00366c]">
                account_balance_wallet
              </span>
            </div>

            <h3 className="text-xl font-bold text-[#00366c] sm:text-2xl">
              Digital Wallet
            </h3>

            <p className="mt-3 text-sm leading-6 text-[#424751]">
              Keep your property-related finances, transactions, and portfolio
              activity organized in one secure digital workspace.
            </p>
          </div>

          <div className="mt-8 rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#424751]">
                Portfolio overview
              </span>

              <span className="material-symbols-outlined text-[18px] text-[#00366c]">
                trending_up
              </span>
            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
              <div className="h-full w-[72%] rounded-full bg-[#00366c]" />
            </div>

            <p className="mt-3 text-xs text-[#737782]">
              Track your assets and activity from one place.
            </p>
          </div>

          <Link
            to="/wallet"
            className="mt-6 inline-flex items-center gap-1 text-sm font-bold text-[#00366c]"
          >
            Open Wallet
            <span className="material-symbols-outlined text-[19px]">
              chevron_right
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
