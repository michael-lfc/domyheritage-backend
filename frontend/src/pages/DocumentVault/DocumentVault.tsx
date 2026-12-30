import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileLock2,
  Home,
  Menu,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import DocumentAttachment from "../../components/DocumentVault/DocumentAttachment";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: Home },
  {
    label: "Explore properties",
    href: "/property-search-filters",
    icon: Search,
  },
  {
    label: "Document Vault",
    href: "/document-vault",
    icon: FileCheck2,
  },
  { label: "Wallet", href: "/wallet", icon: Wallet },
];

const mobileNavigation = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Explore", href: "/property-search-filters", icon: Search },
  { label: "Vault", href: "/document-vault", icon: FileCheck2 },
  { label: "Wallet", href: "/wallet", icon: Wallet },
  { label: "Profile", href: "/profile", icon: ShieldCheck },
];

export default function DocumentVault() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-[calc(5.5rem+env(safe-area-inset-bottom))] font-sans text-slate-800 md:pb-8">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex size-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] md:hidden"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="document-vault-mobile-menu"
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2 font-bold tracking-tight text-[#00366c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] focus-visible:ring-offset-2"
              aria-label="DomyHeritage dashboard"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-[#00366c] text-sm font-extrabold text-white">
                D
              </span>
              <span className="text-lg">DomyHeritage</span>
            </Link>
          </div>

          <nav
            className="hidden items-center gap-2 md:flex"
            aria-label="Main navigation"
          >
            {navigation.slice(0, 3).map((item) => {
              const Icon = item.icon;
              const active = item.href === "/document-vault";

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] ${
                    active
                      ? "bg-blue-50 text-[#00366c]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#00366c]"
                  }`}
                >
                  <Icon size={17} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            to="/profile"
            aria-label="Your profile"
            className="flex size-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#00366c] transition-colors hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c]"
          >
            <ShieldCheck size={20} />
          </Link>
        </div>

        {menuOpen && (
          <nav
            id="document-vault-mobile-menu"
            className="border-t border-slate-100 bg-white p-3 md:hidden"
            aria-label="Mobile navigation"
          >
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/document-vault";

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] ${
                    active
                      ? "bg-blue-50 text-[#00366c]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#00366c]"
                  }`}
                >
                  <Icon size={19} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#00366c] px-6 py-8 text-white shadow-lg shadow-blue-950/10 sm:px-9 sm:py-10 lg:px-12">
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-20 -z-10 size-72 rounded-full border-[36px] border-white/5"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-32 right-32 -z-10 size-64 rounded-full bg-[#D4A017]/10 blur-2xl"
          />

          <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-[0.16em] text-blue-100">
                <ShieldCheck size={15} />
                SECURE ASSET RECORDS
              </span>

              <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
                Document Vault
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100 sm:text-base">
                Keep property documents and transaction records in one secure
                place. Access private downloads and share QR codes to check
                document verification status.
              </p>
            </div>

            <a
              href="#my-documents"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D4A017] px-5 py-3.5 text-sm font-bold text-[#172b45] shadow-sm transition-colors hover:bg-[#e6b52c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-200/40"
            >
              <Upload size={18} />
              Manage documents
              <ArrowRight size={17} />
            </a>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-white/15 pt-6 sm:grid-cols-3 sm:gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <FileLock2 size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">Private storage</p>
                <p className="mt-0.5 text-xs text-blue-200">
                  Protected file access
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <ShieldCheck size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">Admin verification</p>
                <p className="mt-0.5 text-xs text-blue-200">
                  Clear document status
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">QR verification</p>
                <p className="mt-0.5 text-xs text-blue-200">
                  Shareable status checks
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          id="my-documents"
          className="scroll-mt-24 space-y-4"
          aria-labelledby="documents-heading"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-[#9a7300]">
                YOUR SECURE RECORDS
              </p>
              <h2
                id="documents-heading"
                className="mt-1 text-2xl font-bold tracking-tight text-[#00366c]"
              >
                My documents
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Upload, open, verify, or manage documents you have permission
                to access.
              </p>
            </div>
          </div>

          <div className="mb-4 flex justify-end">
            <Link to="/shared-documents" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-slate-50">
              <FileCheck2 size={16} />
              Shared documents
            </Link>
          </div>
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-7">
            <DocumentAttachment
              title="My documents"
              category="transaction"
              allowUpload
              allowDelete
            />
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <FileCheck2 size={24} />
              </span>

              <div className="min-w-0">
                <h2 className="font-bold text-[#00366c]">
                  Property and land documents
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Title deeds, survey plans, certificates of occupancy and
                  other official property records can be attached from a
                  property page.
                </p>
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  Upload access is determined by your role and relationship
                  with the property.
                </p>
                <Link
                  to="/property-search-filters"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c] transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c]"
                >
                  Find a property
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <ShieldCheck size={24} />
              </span>

              <div className="min-w-0">
                <h2 className="font-bold text-slate-900">
                  Understand document status
                </h2>

                <ul className="mt-3 space-y-2.5 text-sm leading-5 text-slate-700">
                  <li className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-500"
                    />
                    <span>
                      <strong>Pending:</strong> Awaiting admin review.
                    </span>
                  </li>

                  <li className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-600"
                    />
                    <span>
                      <strong>Verified:</strong> Approved by an admin.
                    </span>
                  </li>

                  <li className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-red-500"
                    />
                    <span>
                      <strong>Rejected or revoked:</strong> Do not rely on the
                      document as verified.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </article>
        </section>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur md:hidden"
        aria-label="Bottom navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {mobileNavigation.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/document-vault";

            return (
              <Link
                key={item.href}
                to={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00366c] ${
                  active
                    ? "bg-blue-50 text-[#00366c]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-[#00366c]"
                }`}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
