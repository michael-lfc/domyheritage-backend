import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  useNavigate,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Database,
  FileText,
  Gavel,
  Link2,
  Menu,
  ShieldCheck,
  ShieldLock,
  X,
} from "lucide-react";

type PolicySection = {
  id: string;
  title: string;
  icon: React.ElementType;
};

const policySections: PolicySection[] = [
  {
    id: "rules-of-conduct",
    title: "Rules of Conduct",
    icon: Gavel,
  },
  {
    id: "terms-of-use",
    title: "Terms of Use",
    icon: FileText,
  },
  {
    id: "privacy-policy",
    title: "Privacy Policy",
    icon: ShieldLock,
  },
  {
    id: "institutional-obligations",
    title: "Institutional Obligations",
    icon: Building2,
  },
];

const GOVERNANCE_ACCEPTED_KEY =
  "domyheritage_governance_policy_accepted";

export default function GovernancePolicyCenter() {
  const navigate = useNavigate();

  const [accepted, setAccepted] = useState(false);
  const [activeSection, setActiveSection] = useState(
    "rules-of-conduct",
  );
  const [readingProgress, setReadingProgress] = useState(0);
  const [mobileContentsOpen, setMobileContentsOpen] =
    useState(false);

  const sections = useMemo(
    () => policySections.map((section) => section.id),
    [],
  );

  /*
   * Restore the user's acknowledgement state.
   */
  useEffect(() => {
    try {
      const storedAcceptance =
        window.localStorage.getItem(
          GOVERNANCE_ACCEPTED_KEY,
        ) === "true";

      setAccepted(storedAcceptance);
    } catch (error) {
      console.error(
        "Unable to restore governance policy acceptance:",
        error,
      );
    }
  }, []);

  /*
   * Track document reading progress.
   */
  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = Math.max(
        0,
        window.scrollY ||
          document.documentElement.scrollTop ||
          document.body.scrollTop,
      );

      const documentHeight =
        document.documentElement.scrollHeight;

      const viewportHeight =
        document.documentElement.clientHeight;

      const scrollableHeight =
        documentHeight - viewportHeight;

      const progress =
        scrollableHeight > 0
          ? Math.min(
              100,
              Math.max(
                0,
                (scrollTop / scrollableHeight) * 100,
              ),
            )
          : 0;

      setReadingProgress(progress);
    };

    updateProgress();

    window.addEventListener(
      "scroll",
      updateProgress,
      { passive: true },
    );

    window.addEventListener(
      "resize",
      updateProgress,
    );

    return () => {
      window.removeEventListener(
        "scroll",
        updateProgress,
      );

      window.removeEventListener(
        "resize",
        updateProgress,
      );
    };
  }, []);

  /*
   * Keep the active contents item synchronized
   * with the section currently being read.
   */
  useEffect(() => {
    const observedSections = sections
      .map((id) =>
        document.getElementById(id),
      )
      .filter(Boolean) as HTMLElement[];

    if (!observedSections.length) {
      return;
    }

    const observer =
      new IntersectionObserver(
        (entries) => {
          const visibleEntries = entries
            .filter(
              (entry) =>
                entry.isIntersecting,
            )
            .sort(
              (a, b) =>
                b.intersectionRatio -
                a.intersectionRatio,
            );

          if (visibleEntries.length > 0) {
            setActiveSection(
              visibleEntries[0].target.id,
            );
          }
        },
        {
          root: null,
          rootMargin:
            "-120px 0px -45% 0px",
          threshold: [
            0.1,
            0.25,
            0.5,
          ],
        },
      );

    observedSections.forEach(
      (section) =>
        observer.observe(section),
    );

    return () =>
      observer.disconnect();
  }, [sections]);

  /*
   * Close the mobile contents menu with Escape.
   */
  useEffect(() => {
    if (!mobileContentsOpen) {
      return;
    }

    const handleKeyDown = (
      event: KeyboardEvent,
    ) => {
      if (event.key === "Escape") {
        setMobileContentsOpen(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () =>
      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
  }, [mobileContentsOpen]);

  /*
   * Prevent the mobile contents menu from
   * remaining open when switching to desktop.
   */
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 640) {
        setMobileContentsOpen(false);
      }
    };

    window.addEventListener(
      "resize",
      handleResize,
    );

    return () =>
      window.removeEventListener(
        "resize",
        handleResize,
      );
  }, []);

  /*
   * Handle acknowledgement and continue.
   *
   * The backend route list provided for this page
   * contains no governance-acceptance endpoint, so
   * acknowledgement remains local to this browser.
   */
  const handleAccept = () => {
    if (!accepted) {
      return;
    }

    try {
      window.localStorage.setItem(
        GOVERNANCE_ACCEPTED_KEY,
        "true",
      );
    } catch (error) {
      console.error(
        "Unable to save governance policy acceptance:",
        error,
      );
    }

    /*
     * Return to the previous page when possible.
     * React Router handles the navigation without
     * requiring a backend API.
     */
    navigate(-1);
  };

  /*
   * Scroll to a selected policy section.
   */
  const handleSectionClick = (
    id: string,
  ) => {
    setActiveSection(id);
    setMobileContentsOpen(false);

    const section =
      document.getElementById(id);

    if (!section) {
      return;
    }

    section.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  /*
   * Render the contents navigation.
   */
  const renderContents = () => (
    <nav
      className="space-y-1"
      aria-label="Policy contents"
    >
      {policySections.map(
        (section) => {
          const Icon = section.icon;
          const isActive =
            activeSection ===
            section.id;

          return (
            <button
              key={section.id}
              type="button"
              onClick={() =>
                handleSectionClick(
                  section.id,
                )
              }
              aria-current={
                isActive
                  ? "location"
                  : undefined
              }
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                isActive
                  ? "bg-[#d5e3ff] font-bold text-[#00366c]"
                  : "text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>
                {section.title}
              </span>
            </button>
          );
        },
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <div
        className="fixed left-0 top-0 z-[80] h-1 w-full bg-[#e0e3e6]"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#f6be39] transition-[width] duration-100 ease-out"
          style={{
            width: `${readingProgress}%`,
          }}
        />
      </div>

      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-[#f7f9fc]/95 backdrop-blur">
        <div className="mx-auto flex min-h-[72px] w-full max-w-[1280px] items-center justify-between gap-4 px-5 py-3 sm:px-6 lg:px-12">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(-1)
              }
              aria-label="Go back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#424751] transition hover:bg-[#e6e8eb] hover:text-[#00366c] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <Link
              to="/"
              className="truncate text-xl font-bold tracking-tight text-[#00366c] sm:text-2xl"
            >
              DomyHeritage
            </Link>
          </div>

          <div className="hidden items-center gap-2 text-sm font-semibold text-[#424751] sm:flex">
            <ShieldCheck className="h-4 w-4 text-[#795900]" />
            Governance Policy Center
          </div>

          <button
            type="button"
            onClick={() =>
              setMobileContentsOpen(
                (current) =>
                  !current,
              )
            }
            aria-label={
              mobileContentsOpen
                ? "Close policy contents"
                : "Open policy contents"
            }
            aria-expanded={
              mobileContentsOpen
            }
            aria-controls="mobile-policy-contents"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#424751] transition hover:bg-[#e6e8eb] hover:text-[#00366c] focus:outline-none focus:ring-2 focus:ring-[#00366c]/30 sm:hidden"
          >
            {mobileContentsOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileContentsOpen && (
          <div
            id="mobile-policy-contents"
            className="border-t border-[#c2c6d2] bg-white px-5 py-4 sm:hidden"
          >
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#737782]">
              Contents
            </p>

            {renderContents()}
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-5 pb-36 pt-8 sm:px-6 sm:pt-10 lg:px-12 lg:pt-12">
        <section className="mx-auto mb-8 max-w-3xl text-center lg:mb-10 lg:text-left">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c2c6d2] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#00366c]">
            <ShieldCheck className="h-4 w-4" />
            Governance & Compliance
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px] lg:leading-[48px]">
            Governance Policy Center
          </h1>

          <p className="mt-4 text-base leading-7 text-[#424751] sm:text-lg sm:leading-7">
            Review the policies,
            responsibilities, privacy
            principles, and governance
            standards that guide the
            DomyHeritage platform.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[#737782] lg:justify-start">
            <span>
              Effective date: October 24,
              2023
            </span>

            <span className="hidden h-1 w-1 rounded-full bg-[#737782] sm:block" />

            <span>
              Last reviewed: September
              2026
            </span>
          </div>
        </section>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="sticky top-24 rounded-xl border border-[#c2c6d2] bg-white p-4">
              <h2 className="mb-4 px-2 text-xs font-bold uppercase tracking-wider text-[#737782]">
                Contents
              </h2>

              {renderContents()}

              <div className="mt-5 border-t border-[#e0e3e6] pt-4">
                <div className="flex items-center justify-between text-xs text-[#737782]">
                  <span>
                    Reading progress
                  </span>

                  <span className="font-semibold text-[#00366c]">
                    {Math.round(
                      readingProgress,
                    )}
                    %
                  </span>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e0e3e6]">
                  <div
                    className="h-full rounded-full bg-[#f6be39] transition-[width] duration-100"
                    style={{
                      width: `${readingProgress}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </aside>

          <article className="min-w-0 flex-1 overflow-hidden rounded-xl border border-[#c2c6d2] bg-white">
            <section
              id="rules-of-conduct"
              className="scroll-mt-24 p-5 sm:p-7 lg:p-10"
            >
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                  <Gavel className="h-5 w-5" />
                </div>

                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#737782]">
                    Section 01
                  </p>

                  <h2 className="text-2xl font-bold text-[#00366c] sm:text-3xl">
                    Rules of Conduct
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-base leading-7 text-[#191c1e]">
                <p>
                  As a verified user of
                  DomyHeritage, you are
                  expected to maintain high
                  standards of professional
                  and responsible conduct.
                  The platform supports
                  property discovery,
                  transactions,
                  investments, governance,
                  and other high-value
                  activities.
                </p>

                <ul className="list-disc space-y-2 pl-5 text-[#424751]">
                  <li>
                    Communications must
                    remain professional,
                    accurate, and relevant
                    to the intended
                    transaction or service.
                  </li>

                  <li>
                    Users must not
                    manipulate market
                    information, falsify
                    documents, or
                    misrepresent ownership,
                    property, or financial
                    information.
                  </li>

                  <li>
                    Users must promptly
                    report suspected
                    security
                    vulnerabilities,
                    fraudulent activity,
                    or unauthorized access.
                  </li>

                  <li>
                    Accounts must not be
                    used for unlawful,
                    abusive, deceptive, or
                    unauthorized activities.
                  </li>
                </ul>
              </div>
            </section>

            <div className="mx-5 h-0.5 bg-gradient-to-r from-transparent via-[#d4a017] to-transparent opacity-60 sm:mx-7 lg:mx-10" />

            <section
              id="terms-of-use"
              className="scroll-mt-24 p-5 sm:p-7 lg:p-10"
            >
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                  <FileText className="h-5 w-5" />
                </div>

                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#737782]">
                    Section 02
                  </p>

                  <h2 className="text-2xl font-bold text-[#00366c] sm:text-3xl">
                    Terms of Use
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-base leading-7 text-[#191c1e]">
                <p>
                  By accessing or using
                  DomyHeritage, you agree to
                  comply with the applicable
                  platform terms, policies,
                  and requirements. Services
                  are provided subject to
                  availability and may evolve
                  as the platform develops.
                </p>

                <p>
                  Information and
                  documentation supplied by
                  users may be processed for
                  account administration,
                  verification, compliance,
                  transaction facilitation,
                  security, and other
                  legitimate platform
                  purposes.
                </p>

                <div className="rounded-lg border border-[#c2c6d2] bg-[#f2f4f7] p-4 sm:p-5">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                    <Check className="h-4 w-4" />
                    Responsible platform use
                  </h3>

                  <p className="text-sm leading-6 text-[#424751]">
                    Users are responsible
                    for maintaining the
                    accuracy of information
                    submitted through their
                    account and for
                    protecting credentials,
                    verification information,
                    and authorized access.
                  </p>
                </div>
              </div>
            </section>

            <div className="mx-5 h-0.5 bg-gradient-to-r from-transparent via-[#d4a017] to-transparent opacity-60 sm:mx-7 lg:mx-10" />

            <section
              id="privacy-policy"
              className="scroll-mt-24 p-5 sm:p-7 lg:p-10"
            >
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                  <ShieldLock className="h-5 w-5" />
                </div>

                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#737782]">
                    Section 03
                  </p>

                  <h2 className="text-2xl font-bold text-[#00366c] sm:text-3xl">
                    Privacy Policy
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-base leading-7 text-[#191c1e]">
                <p>
                  DomyHeritage is committed
                  to responsible handling of
                  personal, property,
                  financial, and
                  institutional information.
                  Information should only be
                  accessed and processed for
                  legitimate platform,
                  security, compliance, and
                  service purposes.
                </p>

                <div className="rounded-lg border border-[#c2c6d2] bg-[#f2f4f7] p-4 sm:p-5">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                    <Database className="h-4 w-4" />
                    Data minimization
                  </h3>

                  <p className="text-sm leading-6 text-[#424751]">
                    We seek to collect and
                    retain information
                    appropriate to the purpose
                    for which it is required,
                    including identity,
                    security, compliance, and
                    essential platform
                    operations. Personal or
                    institutional information
                    should not be sold or
                    disclosed for unrelated
                    purposes.
                  </p>
                </div>

                <div className="rounded-lg border-l-4 border-[#00366c] bg-[#00366c]/5 p-4">
                  <h3 className="mb-2 text-sm font-bold text-[#00366c]">
                    Security and access
                  </h3>

                  <p className="text-sm leading-6 text-[#424751]">
                    Users should protect
                    account credentials and
                    promptly report suspected
                    unauthorized access.
                    Appropriate security
                    controls may be applied
                    to protect sensitive
                    platform information.
                  </p>
                </div>
              </div>
            </section>

            <div className="mx-5 h-0.5 bg-gradient-to-r from-transparent via-[#d4a017] to-transparent opacity-60 sm:mx-7 lg:mx-10" />

            <section
              id="institutional-obligations"
              className="scroll-mt-24 p-5 sm:p-7 lg:p-10"
            >
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                  <Building2 className="h-5 w-5" />
                </div>

                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#737782]">
                    Section 04
                  </p>

                  <h2 className="text-2xl font-bold text-[#00366c] sm:text-3xl">
                    Institutional Obligations
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-base leading-7 text-[#191c1e]">
                <p>
                  Institutions and
                  professional participants
                  operating on DomyHeritage
                  are expected to comply with
                  applicable laws, regulatory
                  requirements, platform
                  controls, and internal
                  governance obligations.
                </p>

                <div className="rounded-lg border-l-4 border-[#00366c] bg-[#00366c]/5 p-4 sm:p-5">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                    <Link2 className="h-4 w-4" />
                    Digital registry and
                    transaction obligations
                  </h3>

                  <p className="text-sm leading-6 text-[#424751]">
                    Where digital registry
                    or immutable transaction
                    records are used,
                    participating
                    institutions are
                    responsible for
                    safeguarding authorized
                    credentials and
                    cryptographic access.
                    Confirmed records may be
                    subject to technical
                    controls that prevent
                    unauthorized alteration
                    or reversal.
                  </p>
                </div>

                <ul className="list-disc space-y-2 pl-5 text-[#424751]">
                  <li>
                    Maintain accurate
                    organizational,
                    ownership, and
                    authorization information.
                  </li>

                  <li>
                    Complete applicable
                    verification and
                    compliance processes.
                  </li>

                  <li>
                    Protect authorized
                    administrative and
                    cryptographic
                    credentials.
                  </li>

                  <li>
                    Notify DomyHeritage of
                    material changes
                    affecting authorization
                    or compliance status.
                  </li>
                </ul>
              </div>
            </section>

            <section className="border-t border-[#e0e3e6] bg-[#f2f4f7] p-5 sm:p-7 lg:p-10">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#00366c]">
                  <ShieldCheck className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-base font-bold text-[#00366c]">
                    Policy acknowledgement
                  </h2>

                  <p className="mt-1 text-sm leading-6 text-[#424751]">
                    Please review the policy
                    sections above before
                    confirming that you
                    understand and agree to
                    the applicable governance
                    requirements.
                  </p>
                </div>
              </div>
            </section>
          </article>
        </div>
      </main>

      <footer className="fixed bottom-0 left-0 z-[60] w-full border-t border-[#c2c6d2] bg-white/95 px-5 py-3 shadow-[0_-4px_12px_-8px_rgba(0,0,0,0.25)] backdrop-blur sm:px-6 lg:px-12">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
          <label
            htmlFor="accept-governance-policy"
            className="flex cursor-pointer items-start gap-3 text-sm leading-5 text-[#424751]"
          >
            <input
              id="accept-governance-policy"
              type="checkbox"
              checked={accepted}
              onChange={(event) =>
                setAccepted(
                  event.target.checked,
                )
              }
              aria-describedby="governance-policy-description"
              className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-[#c2c6d2] text-[#00366c] focus:ring-[#00366c]"
            />

            <span id="governance-policy-description">
              I have read and agree to the
              DomyHeritage governance
              policies, Terms of Use, and
              Privacy Policy.
            </span>
          </label>

          <button
            type="button"
            disabled={!accepted}
            onClick={handleAccept}
            aria-disabled={!accepted}
            className={`flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition sm:w-auto sm:min-w-[190px] ${
              accepted
                ? "cursor-pointer bg-[#d4a017] text-[#261a00] hover:bg-[#c49313] focus:outline-none focus:ring-2 focus:ring-[#d4a017]/40"
                : "cursor-not-allowed bg-[#e0e3e6] text-[#737782] opacity-70"
            }`}
          >
            Accept & Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
}
