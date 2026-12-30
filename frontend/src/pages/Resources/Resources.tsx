import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Landmark,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const resourceGroups = [
  {
    icon: Building2,
    title: "Property Marketplace",
    description:
      "Explore residential assets, commercial opportunities, historic estates, and new developments across the DomyHeritage ecosystem.",
    links: [
      { label: "Residential Assets", to: "/property-marketplace" },
      { label: "Investment Opportunities", to: "/investment-opportunities" },
      { label: "Property Search", to: "/property-search-filters" },
    ],
  },
  {
    icon: Landmark,
    title: "Investment & Asset Management",
    description:
      "Tools and information for investors, institutions, and asset stakeholders managing property-backed opportunities and portfolios.",
    links: [
      { label: "Investment", to: "/invest" },
      { label: "Portfolio", to: "/portfolio" },
      { label: "Wallet", to: "/wallet" },
    ],
  },
  {
    icon: FileCheck2,
    title: "Verification & Digital Heritage",
    description:
      "Learn about property verification, digital deeds, document management, registry workflows, and secure ownership records.",
    links: [
      { label: "Document Vault", to: "/document-vault" },
      { label: "Property Verification", to: "/property-verification" },
      { label: "Digital Land Registry", to: "/digital-land-registry" },
    ],
  },
  {
    icon: Sparkles,
    title: "Heritage AI",
    description:
      "Discover intelligent property guidance, recommendations, asset insights, and AI-powered tools across the DomyHeritage platform.",
    links: [
      { label: "AI Assistant", to: "/ai-assistant" },
      { label: "AI Property Tools", to: "/ai-assistant" },
    ],
  },
];

const learningResources = [
  {
    icon: GraduationCap,
    title: "Getting Started",
    description:
      "Understand the DomyHeritage ecosystem, account roles, property discovery, verification, and transaction journey.",
  },
  {
    icon: ShieldCheck,
    title: "Security & Verification",
    description:
      "Learn how identity, property information, documents, transactions, and platform activity are protected.",
  },
  {
    icon: BookOpen,
    title: "Platform Guides",
    description:
      "Practical guidance for investors, property participants, agents, institutions, landlords, tenants, and service providers.",
  },
  {
    icon: HelpCircle,
    title: "Help & Support",
    description:
      "Find assistance for platform access, account workflows, property services, documentation, and transactions.",
  },
];

export default function Resources() {
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-5 lg:px-10">
          <Link
            to="/"
            className="flex items-center gap-3 text-[#00366c] transition-opacity hover:opacity-80"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <BookOpen size={22} />
            </div>

            <span className="text-xl font-bold tracking-tight">
              DomyHeritage
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-[#00366c]"
          >
            <ArrowLeft size={17} />
            Back to Home
          </Link>
        </div>
      </header>

      <main>
        <section className="bg-[#00366c] px-6 py-16 text-white lg:px-10 lg:py-24">
          <div className="mx-auto max-w-[1100px]">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#D4A017]">
              DomyHeritage Knowledge Centre
            </p>

            <h1 className="max-w-4xl text-4xl font-bold tracking-tight md:text-6xl">
              Resources
            </h1>

            <p className="mt-6 max-w-3xl text-lg leading-8 text-blue-100">
              A central gateway to property discovery, investment,
              verification, digital heritage, security, and intelligent
              property technology across the DomyHeritage ecosystem.
            </p>
          </div>
        </section>

        <section className="px-6 py-14 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1100px]">
            <div className="mb-10">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D4A017]">
                Explore the ecosystem
              </p>

              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#00366c]">
                Platform Resources
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {resourceGroups.map((group) => {
                const Icon = group.icon;

                return (
                  <article
                    key={group.title}
                    className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#00366c]">
                      <Icon size={23} />
                    </div>

                    <h3 className="mt-5 text-xl font-bold text-[#00366c]">
                      {group.title}
                    </h3>

                    <p className="mt-3 leading-7 text-slate-600">
                      {group.description}
                    </p>

                    <div className="mt-6 space-y-2">
                      {group.links.map((link) => (
                        <Link
                          key={link.label}
                          to={link.to}
                          className="group flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#00366c]/10 hover:bg-[#00366c]/5 hover:text-[#00366c]"
                        >
                          {link.label}

                          <ArrowUpRight
                            size={16}
                            className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          />
                        </Link>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mb-10 mt-16">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D4A017]">
                Learn & understand
              </p>

              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#00366c]">
                Knowledge & Support
              </h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {learningResources.map((resource) => {
                const Icon = resource.icon;

                return (
                  <article
                    key={resource.title}
                    className="rounded-2xl border border-slate-200 bg-white p-6"
                  >
                    <Icon size={23} className="text-[#00366c]" />

                    <h3 className="mt-5 font-bold text-[#00366c]">
                      {resource.title}
                    </h3>

                    <p className="mt-3 text-sm leading-6 text-slate-600">
                      {resource.description}
                    </p>
                  </article>
                );
              })}
            </div>

            <div className="mt-12 rounded-2xl bg-[#00366c] p-8 text-white md:p-10">
              <div className="max-w-3xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D4A017]">
                  Need assistance?
                </p>

                <h2 className="mt-3 text-2xl font-bold">
                  Find the right place to start.
                </h2>

                <p className="mt-3 leading-7 text-blue-100">
                  Use the platform navigation to discover properties, manage
                  documents, review investments, access intelligent tools, or
                  continue an existing transaction.
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to="/property-marketplace"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#D4A017] px-5 py-3 text-sm font-bold text-[#00366c] hover:opacity-90"
                  >
                    Explore Properties
                    <ArrowUpRight size={16} />
                  </Link>

                  <Link
                    to="/ai-assistant"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    Open AI Assistant
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-10 flex flex-wrap gap-5 text-sm">
              <Link
                to="/privacy"
                className="font-semibold text-[#00366c] hover:text-[#0b4d91]"
              >
                Privacy Policy
              </Link>

              <Link
                to="/terms"
                className="font-semibold text-[#00366c] hover:text-[#0b4d91]"
              >
                Terms of Service
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#00366c] px-6 py-10 text-white lg:px-10">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-4 border-t border-white/10 pt-8 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-white/60">
            © 2026 DomyHeritage Institutional Group. All rights reserved.
          </p>

          <div className="flex gap-5 text-sm text-white/50">
            <span>London</span>
            <span>Dubai</span>
            <span>New York</span>
            <span>Singapore</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
