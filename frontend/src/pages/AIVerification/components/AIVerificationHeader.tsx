import { Link } from "react-router-dom";

export default function AIVerificationHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-outline-variant bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          to="/"
          className="flex items-center gap-3"
          aria-label="DomyHeritage home"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <span className="material-symbols-outlined text-[22px] text-white">
              account_balance
            </span>
          </div>

          <span className="text-xl font-bold tracking-tight text-primary">
            DomyHeritage
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-full bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary sm:flex">
            <span className="material-symbols-outlined text-[16px]">
              smart_toy
            </span>
            AI Verification
          </div>

          <button
            type="button"
            aria-label="Notifications"
            className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container"
          >
            <span className="material-symbols-outlined">
              notifications
            </span>
          </button>

          <button
            type="button"
            aria-label="Menu"
            className="rounded-full p-2 text-on-surface-variant transition-colors hover:bg-surface-container"
          >
            <span className="material-symbols-outlined">
              menu
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
