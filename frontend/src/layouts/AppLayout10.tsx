import { Outlet, useLocation, useNavigate } from "react-router-dom";
import TopNavbar from "../navigation/TopNavbar";
import {
  LayoutDashboard,
  Building2,
  FileText,
  ReceiptText,
} from "lucide-react";

const vaultNavigation = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Properties",
    path: "/properties",
    icon: Building2,
  },
  {
    label: "Document Vault",
    path: "/document-vault",
    icon: FileText,
  },
  {
    label: "Transactions",
    path: "/transactions",
    icon: ReceiptText,
  },
];

export default function AppLayout10() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <TopNavbar />

      <aside className="fixed left-0 top-16 z-40 hidden h-[calc(100vh-4rem)] w-64 border-r border-outline-variant bg-surface lg:block">
        <div className="flex h-full flex-col p-5">
          <div className="mb-6">
            <p className="px-3 text-xs font-bold uppercase tracking-[0.18em] text-secondary">
              Heritage Workspace
            </p>

            <h2 className="mt-2 px-3 text-lg font-bold text-primary">
              Document Vault
            </h2>
          </div>

          <nav className="space-y-2" aria-label="Vault navigation">
            {vaultNavigation.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={[
                    "flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors",
                    active
                      ? "bg-primary-container font-bold text-on-primary-container"
                      : "text-on-surface-variant hover:bg-surface-container-highest",
                  ].join(" ")}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon
                    className="h-5 w-5 shrink-0"
                    strokeWidth={active ? 2.5 : 2}
                  />

                  <span className="font-medium">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-xl border border-outline-variant bg-surface-container p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-secondary">
              Secure Access
            </p>

            <p className="mt-2 text-sm leading-5 text-on-surface-variant">
              Your property documents and transaction records
              are securely organized in the DomyHeritage Vault.
            </p>
          </div>
        </div>
      </aside>

      <main className="min-h-[calc(100vh-4rem)] pb-20 pt-16 lg:ml-64 lg:pb-0">
        <Outlet />
      </main>

      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-outline-variant bg-surface/95 px-2 py-2 backdrop-blur-md lg:hidden"
        aria-label="Vault mobile navigation"
      >
        <div className="mx-auto flex max-w-lg items-center justify-around gap-1">
          {vaultNavigation.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={[
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 transition-colors",
                  active
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-variant hover:bg-surface-container",
                ].join(" ")}
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  className="h-5 w-5"
                  strokeWidth={active ? 2.5 : 2}
                />

                <span className="truncate text-[10px] font-bold">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
