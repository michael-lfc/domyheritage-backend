import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Database,
  Eye,
  FileCheck2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

const sections = [
  {
    icon: Database,
    title: "Information We Collect",
    content:
      "DomyHeritage collects information required to provide secure property discovery, investment, verification, transaction, document, and account services. This may include account information, identity and verification details, property information, transaction records, communications, and technical information about how the platform is accessed.",
  },
  {
    icon: UserCheck,
    title: "How We Use Information",
    content:
      "Information is used to operate and improve the DomyHeritage platform, authenticate users, support property and transaction workflows, maintain accurate records, provide personalized platform experiences, communicate important service information, and help protect users and the platform from fraud or unauthorized activity.",
  },
  {
    icon: ShieldCheck,
    title: "Security & Protection",
    content:
      "DomyHeritage is designed around institutional-grade security principles. We apply appropriate technical and organizational safeguards to protect information against unauthorized access, alteration, disclosure, or destruction. Access to sensitive information is limited according to operational requirements.",
  },
  {
    icon: Eye,
    title: "Transparency & Control",
    content:
      "We aim to provide clear information about how data is used and to support appropriate user controls. Depending on the service and applicable requirements, you may have rights to access, correct, update, or request deletion of certain personal information.",
  },
  {
    icon: FileCheck2,
    title: "Property & Transaction Records",
    content:
      "Property, verification, deed, investment, and transaction information may need to be retained to support ownership history, compliance, auditing, dispute resolution, security, and other legitimate operational requirements.",
  },
];

export default function Privacy() {
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-5 lg:px-10">
          <Link
            to="/"
            className="flex items-center gap-3 text-[#00366c] transition-opacity hover:opacity-80"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <ShieldCheck size={22} />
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
              Privacy Policy
            </h1>

            <p className="mt-6 max-w-3xl text-lg leading-8 text-blue-100">
              Your trust is foundational to DomyHeritage. This policy explains
              how information is collected, used, protected, and managed across
              our property, investment, verification, and digital heritage
              ecosystem.
            </p>

            <p className="mt-6 text-sm text-blue-200">
              Effective date: September 15, 2026
            </p>
          </div>
        </section>

        <section className="px-6 py-14 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-[1000px]">
            <div className="mb-12 rounded-2xl border border-[#00366c]/10 bg-white p-7 shadow-sm md:p-9">
              <div className="mb-4 flex items-center gap-3 text-[#00366c]">
                <LockKeyhole size={24} />
                <h2 className="text-xl font-bold">
                  Our Privacy Commitment
                </h2>
              </div>

              <p className="leading-8 text-slate-600">
                DomyHeritage combines property technology, digital
                documentation, verification, investment infrastructure, and
                intelligent services. We treat information entrusted to the
                platform as an important part of that infrastructure and seek
                to process it responsibly, securely, and transparently.
              </p>
            </div>

            <div className="space-y-5">
              {sections.map((section) => {
                const Icon = section.icon;

                return (
                  <article
                    key={section.title}
                    className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-shadow hover:shadow-md md:p-9"
                  >
                    <div className="flex gap-5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0b4d91]/10 text-[#00366c]">
                        <Icon size={23} />
                      </div>

                      <div>
                        <h2 className="text-xl font-bold text-[#00366c]">
                          {section.title}
                        </h2>

                        <p className="mt-3 leading-8 text-slate-600">
                          {section.content}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-12 rounded-2xl bg-[#00366c] p-8 text-white">
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-bold">
                    Privacy questions?
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-blue-100">
                    Contact our team for privacy, data-access, or information
                    management enquiries.
                  </p>
                </div>

                <a
                  href="mailto:privacy@domyheritage.com"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D4A017] px-5 py-3 text-sm font-bold text-[#00366c] transition-opacity hover:opacity-90"
                >
                  <Mail size={17} />
                  Contact Privacy Team
                </a>
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-3 text-sm">
              <Link
                to="/terms"
                className="inline-flex items-center gap-1 font-semibold text-[#00366c] hover:text-[#0b4d91]"
              >
                Terms of Service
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
