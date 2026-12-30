import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  FileCheck2,
  Gavel,
  Landmark,
  LockKeyhole,
  Scale,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

const terms = [
  {
    icon: UserCheck,
    title: "1. Account & Eligibility",
    content:
      "You are responsible for providing accurate information when creating or maintaining a DomyHeritage account. Certain services may require identity verification, additional documentation, eligibility checks, or role-specific approval before access is granted.",
  },
  {
    icon: Landmark,
    title: "2. Property & Investment Services",
    content:
      "DomyHeritage provides technology and infrastructure for property discovery, investment workflows, documentation, verification, asset management, and related services. Information displayed through the platform should be evaluated together with applicable property, financial, legal, and transaction documentation.",
  },
  {
    icon: FileCheck2,
    title: "3. Verification & Records",
    content:
      "Digital records, property information, deeds, verification results, transaction records, and other documentation may be used to support platform workflows. Verification features are designed to assist due diligence and do not replace independent professional, legal, financial, or regulatory advice where such advice is required.",
  },
  {
    icon: ShieldCheck,
    title: "4. Acceptable Use",
    content:
      "Users must use DomyHeritage lawfully and responsibly. You may not attempt to circumvent security controls, access another person's account, submit fraudulent information, interfere with platform operations, misuse property or transaction information, or use the platform for unlawful activity.",
  },
  {
    icon: LockKeyhole,
    title: "5. Security",
    content:
      "Users are responsible for maintaining the confidentiality of their credentials and for promptly reporting suspected unauthorized access. DomyHeritage may restrict, suspend, or secure an account when reasonably necessary to protect users, assets, records, or platform infrastructure.",
  },
  {
    icon: Scale,
    title: "6. Disclaimers",
    content:
      "Platform information, estimates, analytics, recommendations, and AI-generated insights are provided to support decision-making and may change as information becomes available. Users remain responsible for their own investment, property, legal, tax, and financial decisions.",
  },
  {
    icon: Gavel,
    title: "7. Changes & Termination",
    content:
      "DomyHeritage may update platform functionality, policies, or these terms as the ecosystem evolves. Access may be limited or terminated where required for security, compliance, operational, or contractual reasons. Continued use following applicable updates constitutes acceptance of the revised terms.",
  },
];

export default function Terms() {
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-5 lg:px-10">
          <Link
            to="/"
            className="flex items-center gap-3 text-[#00366c] transition-opacity hover:opacity-80"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <Scale size={22} />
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
          <div className="mx-auto max-w-[1000px]">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#D4A017]">
              Institutional Framework
            </p>

            <h1 className="max-w-4xl text-4xl font-bold tracking-tight md:text-6xl">
              Terms of Service
            </h1>

            <p className="mt-6 max-w-3xl text-lg leading-8 text-blue-100">
              These terms establish the framework for using DomyHeritage
              services, including property discovery, digital documentation,
              verification, investment infrastructure, and intelligent
              property technology.
            </p>

            <p className="mt-6 text-sm text-blue-200">
              Effective date: September 15, 2026
            </p>
          </div>
        </section>

        <section className="px-6 py-14 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1000px]">
            <div className="mb-10 rounded-2xl border border-[#00366c]/10 bg-white p-7 shadow-sm md:p-9">
              <h2 className="text-xl font-bold text-[#00366c]">
                Agreement to These Terms
              </h2>

              <p className="mt-4 leading-8 text-slate-600">
                By accessing or using DomyHeritage, you agree to comply with
                these Terms of Service and applicable policies governing the
                services you use. If you do not agree with these terms, please
                do not use the relevant DomyHeritage services.
              </p>
            </div>

            <div className="space-y-5">
              {terms.map((term) => {
                const Icon = term.icon;

                return (
                  <article
                    key={term.title}
                    className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm md:p-9"
                  >
                    <div className="flex gap-5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#00366c]">
                        <Icon size={23} />
                      </div>

                      <div>
                        <h2 className="text-xl font-bold text-[#00366c]">
                          {term.title}
                        </h2>

                        <p className="mt-3 leading-8 text-slate-600">
                          {term.content}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-12 border-t border-slate-200 pt-10">
              <p className="text-sm leading-7 text-slate-500">
                These terms should be read together with applicable privacy,
                security, transaction, investment, property, and service
                documentation presented within the DomyHeritage platform.
                Where a specific service has additional terms, those terms may
                apply to that service.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3 text-sm">
                <Link
                  to="/privacy"
                  className="inline-flex items-center gap-1 font-semibold text-[#00366c] hover:text-[#0b4d91]"
                >
                  Privacy Policy
                  <ChevronRight size={15} />
                </Link>

                <span className="text-slate-300">|</span>

                <Link
                  to="/resources"
                  className="inline-flex items-center gap-1 font-semibold text-[#00366c] hover:text-[#0b4d91]"
                >
                  Resources
                  <ChevronRight size={15} />
                </Link>
              </div>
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
