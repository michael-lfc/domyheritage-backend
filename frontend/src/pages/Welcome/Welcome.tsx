import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

import WelcomeHero from "./components/WelcomeHero";
import HeritageIntroCard from "./components/HeritageIntroCard";
import WelcomeFeatureGrid from "./components/WelcomeFeatureGrid";
import DigitalWalletPreview from "./components/DigitalWalletPreview";

export default function Welcome() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    /*
     * The Welcome page is considered logged-in when
     * an authenticated access token exists.
     */
    const accessToken =
      localStorage.getItem("access_token");

    setIsLoggedIn(Boolean(accessToken));
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] text-[#191c1e]">
      {/* Navigation */}
      {isLoggedIn ? (
        <header className="sticky top-0 z-50 border-b border-[#c2c6d2]/70 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
            <Link
              to="/dashboard"
              className="text-[18px] font-bold tracking-[-0.01em] text-[#00366c]"
            >
              DomyHeritage
            </Link>

            <nav className="flex items-center gap-3 sm:gap-6">
              <Link
                to="/explore-properties"
                className="text-sm font-semibold text-[#424751] transition-colors hover:text-[#00366c]"
              >
                Explore Properties
              </Link>

              <Link
                to="/dashboard"
                className="rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0b4d91]"
              >
                Dashboard
              </Link>
            </nav>
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-50 border-b border-[#c2c6d2]/70 bg-[#f7f9fc]/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
            <Link
              to="/"
              className="text-[18px] font-bold tracking-[-0.01em] text-[#00366c]"
            >
              DomyHeritage
            </Link>

            <nav className="flex items-center gap-3 sm:gap-6">
              <Link
                to="/help"
                className="text-sm font-semibold text-[#424751] transition-colors hover:text-[#00366c]"
              >
                Support
              </Link>

              <Link
                to="/login"
                className="rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0b4d91]"
              >
                Log In
              </Link>
            </nav>
          </div>
        </header>
      )}

      <main>
        <WelcomeHero />

        <HeritageIntroCard />

        <WelcomeFeatureGrid />

        <DigitalWalletPreview />

        {/* Final CTA */}
        <section className="px-5 pb-24 pt-4 sm:px-8 lg:px-12 lg:pb-28">
          <div className="mx-auto max-w-[1280px] overflow-hidden rounded-3xl bg-[#00366c] px-6 py-12 sm:px-10 lg:px-16 lg:py-16">
            <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#ffdfa0]">
                  Start your journey
                </p>

                <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Your next property decision starts here.
                </h2>

                <p className="mt-4 max-w-xl text-sm leading-6 text-[#d5e3ff] sm:text-base">
                  Explore properties, discover opportunities, and
                  build a clearer digital relationship with your real
                  estate assets.
                </p>
              </div>

              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link
                  to="/explore-properties"
                  className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-6 text-sm font-bold text-[#00366c] transition-colors hover:bg-[#f2f4f7]"
                >
                  Explore Properties
                </Link>

                {isLoggedIn ? (
                  <Link
                    to="/dashboard"
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-white/40 px-6 text-sm font-bold text-white transition-colors hover:bg-white/10"
                  >
                    Continue to Dashboard
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-white/40 px-6 text-sm font-bold text-white transition-colors hover:bg-white/10"
                  >
                    Create Account
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#c2c6d2] bg-white px-5 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#00366c]">
              DomyHeritage
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              Your Heritage, Digitalized.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-medium text-[#424751]">
            <Link
              to="/about"
              className="transition-colors hover:text-[#00366c]"
            >
              About
            </Link>

            <Link
              to="/help"
              className="transition-colors hover:text-[#00366c]"
            >
              Help
            </Link>

            <Link
              to="/security"
              className="transition-colors hover:text-[#00366c]"
            >
              Security
            </Link>
          </div>

          <p className="text-xs text-[#737782]">
            © {new Date().getFullYear()} DomyHeritage
          </p>
        </div>
      </footer>
    </div>
  );
}
