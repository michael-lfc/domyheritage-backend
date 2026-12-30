import { useCallback, useEffect, useRef, useState } from "react";
import {
  Home,
  Search,
  Landmark,
  Wallet,
  User,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

const HIDE_DELAY = 4000;

const MobileBottomNav = () => {
  const { pathname } = useLocation();

  const [isVisible, setIsVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeClasses =
    "rounded-full bg-secondary-container text-on-secondary-container scale-110 shadow-md";

  const inactiveClasses =
    "text-on-surface-variant hover:text-primary";

  // Routes that keep Home active.
  const homeRoutes = [
    "/dashboard",
    "/main-dashboard",
    "/property-marketplace",
    "/book-stay",
    "/smart-living",
    "/diaspora-services",
    "/welcome",
    "/agent-collaboration-portal",
    "/notifications",
    "/document-vault",
    "/maintenance-ticket",
    "/tenant-dashboard",
    "/landlord",
    "/developer-dashboard",
    "/facility-dashboard",
    "/construction-tracking",
    "/work-orders",
  ];

  // Routes that keep Explore active.
  const exploreRoutes = [
    "/explore-properties",
    "/search",
    "/search/results",
    "/property-search-filters",
    "/select-listing-type",
    "/property-information",
    "/media-documents",
    "/manage-listing",
    "/review-publish-listing",
    "/property-listing-details",
    "/listing-details",
    "/properties",
    "/property-details",
    "/compare-properties",
    "/properties/",
    "/wishlist",
  ];

  // Routes that keep Invest active.
  const investRoutes = [
    "/invest",
    "/make-an-offer",
    "/investor-portfolio",
    "/institution-portfolio",
    "/asset-performance",
    "/transactions",
    "/investment-checkout",
  ];

  // Routes that keep Wallet active.
  const walletRoutes = [
    "/wallet",
    "/ai-verification",
    "/payment-tracking",
    "/rent-payment",
    "/asset-performance",
    "/transactions",
    "/payment",
  ];

  // Routes that keep Profile active.
  const profileRoutes = [
    "/profile",
    "/agent-performance-dashboard",
    "/investor-rewards-referrals",
    "/member-profile-settings",
  ];


  const matchesRoute = (route: string) => {
    if (route.endsWith("/")) {
      return pathname.startsWith(route);
    }

    return pathname === route || pathname.startsWith(`${route}/`);
  };

  const homeActive = homeRoutes.some(matchesRoute);
  const exploreActive = exploreRoutes.some(matchesRoute);
  const investActive = investRoutes.some(matchesRoute);
  const walletActive = walletRoutes.some(matchesRoute);
  const profileActive = profileRoutes.some(matchesRoute);

  /**
   * Show the navigation and restart the inactivity timer.
   */
  const resetNavVisibility = useCallback(() => {
    setIsVisible(true);

    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }

    hideTimerRef.current = setTimeout(() => {
      setIsVisible(false);
    }, HIDE_DELAY);
  }, []);

  /**
   * Detect user interaction anywhere on the screen.
   */
  useEffect(() => {
    const interactionEvents = [
      "touchstart",
      "touchmove",
      "pointerdown",
      "wheel",
      "scroll",
    ];

    interactionEvents.forEach((event) => {
      window.addEventListener(event, resetNavVisibility, {
        passive: true,
      });
    });

    resetNavVisibility();

    return () => {
      interactionEvents.forEach((event) => {
        window.removeEventListener(event, resetNavVisibility);
      });

      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, [resetNavVisibility]);

  return (
    <nav
      className={`
        fixed bottom-0 left-0 z-50
        flex w-full items-center justify-around
        border-t border-outline-variant
        bg-surface/90
        px-unit-xs pb-unit-sm pt-unit-xs
        shadow-lg backdrop-blur-lg
        md:hidden
        transition-all duration-500 ease-in-out
        ${
          isVisible
            ? "translate-y-0 opacity-100"
            : "translate-y-full opacity-0 pointer-events-none"
        }
      `}
    >
      {/* Home */}
      <NavLink to="/dashboard">
        {() => (
          <div
            className={`flex flex-col items-center justify-center px-4 py-2 transition-all duration-300 ${
              homeActive ? activeClasses : inactiveClasses
            }`}
          >
            <Home
              size={22}
              className={homeActive ? "fill-current" : ""}
            />

            <span className="mt-1 text-[10px] font-medium">
              Home
            </span>
          </div>
        )}
      </NavLink>

      {/* Explore */}
      <NavLink to="/property-search-filters">
        {() => (
          <div
            className={`flex flex-col items-center justify-center px-4 py-2 transition-all duration-300 ${
              exploreActive ? activeClasses : inactiveClasses
            }`}
          >
            <Search
              size={22}
              className={exploreActive ? "fill-current" : ""}
            />

            <span className="mt-1 text-[10px] font-medium">
              Explore
            </span>
          </div>
        )}
      </NavLink>

      {/* Invest */}
      <NavLink to="/investment">
        {() => (
          <div
            className={`flex flex-col items-center justify-center px-4 py-2 transition-all duration-300 ${
              investActive ? activeClasses : inactiveClasses
            }`}
          >
            <Landmark
              size={22}
              className={investActive ? "fill-current" : ""}
            />

            <span className="mt-1 text-[10px] font-medium">
              Invest
            </span>
          </div>
        )}
      </NavLink>

      {/* Wallet */}
      <NavLink to="/wallet">
        {() => (
          <div
            className={`flex flex-col items-center justify-center px-4 py-2 transition-all duration-300 ${
              walletActive ? activeClasses : inactiveClasses
            }`}
          >
            <Wallet
              size={22}
              className={walletActive ? "fill-current" : ""}
            />

            <span className="mt-1 text-[10px] font-medium">
              Wallet
            </span>
          </div>
        )}
      </NavLink>

      {/* Profile */}
      <NavLink to="/profile">
        {() => (
          <div
            className={`flex flex-col items-center justify-center px-4 py-2 transition-all duration-300 ${
              profileActive ? activeClasses : inactiveClasses
            }`}
          >
            <User
              size={22}
              className={profileActive ? "fill-current" : ""}
            />

            <span className="mt-1 text-[10px] font-medium">
              Profile
            </span>
          </div>
        )}
      </NavLink>
    </nav>
  );
};

export default MobileBottomNav;
