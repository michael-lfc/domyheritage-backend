import { Link } from "react-router-dom";

export default function WelcomeHero() {
  return (
    <section className="relative min-h-[calc(100vh-72px)] overflow-hidden">
      {/* Background image */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2200&q=85')",
        }}
      />

      {/* Image overlays */}
      <div className="absolute inset-0 bg-[#001b3c]/35" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#f7f9fc] via-[#f7f9fc]/90 to-[#f7f9fc]/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#f7f9fc] via-transparent to-transparent" />

      {/* Content */}
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-72px)] max-w-[1280px] items-center px-5 py-16 sm:px-8 lg:px-12">
        <div className="w-full max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#f6be39]/40 bg-[#ffdfa0]/90 px-4 py-2">
            <span className="material-symbols-outlined text-[18px] text-[#795900]">
              auto_awesome
            </span>

            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5c4300]">
              Your property ecosystem
            </span>
          </div>

          <h1 className="mb-6 text-4xl font-bold leading-[1.08] tracking-[-0.03em] text-[#00366c] sm:text-5xl lg:text-6xl xl:text-7xl">
            Your Heritage,
            <br />
            <span className="text-[#795900]">Digitalized.</span>
          </h1>

          <p className="mb-8 max-w-xl text-base leading-7 text-[#424751] sm:text-lg">
            Discover, invest in, and manage property through one connected
            digital ecosystem built to make real estate ownership simpler,
            clearer, and more accessible.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to="/explore-properties"
              className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-7 text-sm font-semibold text-white shadow-lg shadow-[#00366c]/15 transition-all duration-200 hover:bg-[#0b4d91] hover:shadow-xl active:scale-[0.98]"
            >
              Explore Properties

              <span className="material-symbols-outlined text-[20px]">
                arrow_forward
              </span>
            </Link>

            <Link
              to="/register"
              className="inline-flex h-14 items-center justify-center rounded-xl border-2 border-[#00366c] bg-white/80 px-7 text-sm font-semibold text-[#00366c] backdrop-blur-sm transition-all duration-200 hover:bg-white active:scale-[0.98]"
            >
              Get Started
            </Link>
          </div>

          {/* Small trust indicators */}
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-[#424751]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                verified
              </span>
              <span>Property discovery</span>
            </div>

            <div className="hidden h-4 w-px bg-[#737782]/40 sm:block" />

            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                shield
              </span>
              <span>Secure digital experience</span>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop floating information card */}
      <div className="absolute bottom-10 right-6 z-20 hidden w-[330px] rounded-2xl border border-white/60 bg-white/75 p-5 shadow-xl backdrop-blur-xl lg:block xl:right-12">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#e6e8eb]">
            <span className="material-symbols-outlined text-[25px] text-[#00366c]">
              home_work
            </span>
          </div>

          <div>
            <p className="text-sm font-bold text-[#00366c]">
              One connected ecosystem
            </p>

            <p className="mt-1 text-xs leading-5 text-[#424751]">
              Properties, investments, assets, and services in one place.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
