import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  MessageCircle,
  Handshake,
  FileText,
  CircleUserRound,
} from "lucide-react";

import TopNavbar from "../navigation/TopNavbar";
import DesktopSidebar from "../navigation/DesktopSidebar";

const navigationItems = [
  {
    label: "Messages",
    path: "/messages",
    icon: MessageCircle,
    matches: [
      "/messages",
      "/agent-messaging-hub",
      "/edit-ai-suggestion",
      "/heritage-ai-enhanced-suggestions",
      "/heritage-ai-suggested-responses",
      "/inquiry-management",
      "/inquiry-delegation",
      "/secure-conversation-detail",
      "/shared-documents",
      "/unified-messaging-hub",
    ],
  },
  {
    label: "Negotiations",
    path: "/negotiation-details",
    icon: Handshake,
    matches: [
      "/negotiation-details",
      "/negotiation-audit",
      "/negotiation-compliance-audit",
      "/negotiation-dispute-resolution",
      "/mediation-portal",
    ],
  },
  {
    label: "Documents",
    path: "/document-vault",
    icon: FileText,
    matches: [
      "/document-vault",
      "/shared-documents",
    ],
  },
  {
    label: "Profile",
    path: "/profile",
    icon: CircleUserRound,
    matches: [
      "/profile",
    ],
  },
];

export default function AppLayout4() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (matches: string[]) =>
    matches.some(
      (path) =>
        location.pathname === path ||
        location.pathname.startsWith(`${path}/`),
    );

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <DesktopSidebar />

      <main className="pb-20 pt-0 md:ml-20 lg:ml-20 md:pb-0">
        <Outlet />
      </main>

      <nav
        aria-label="L4 mobile navigation"
        className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-outline-variant bg-surface/80 px-2 py-2 backdrop-blur-md md:hidden"
      >
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.matches);

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
              className={[
                "flex min-w-16 flex-col items-center justify-center rounded-xl px-3 py-1 transition-transform duration-150 active:scale-95",
                active
                  ? "bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant hover:text-primary",
              ].join(" ")}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={active ? 2.5 : 2}
              />

              <span className="mt-0.5 text-[11px] font-medium leading-4">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
