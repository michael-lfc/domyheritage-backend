import { useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  Play,
  UserRound,
} from "lucide-react";
import { api } from "../../services/api";

type Module = {
  title: string;
  type: string;
  duration: string;
  progress: number;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  theme: "ai" | "blockchain";
  href: string;
};

const modules: Module[] = [
  {
    title: "Mastering Heritage AI™",
    type: "Video Lesson",
    duration: "45 min",
    progress: 80,
    icon: Play,
    theme: "ai",
    href: "/agent-training-modules/mastering-heritage-ai",
  },
  {
    title: "Blockchain Deed Fundamentals",
    type: "Interactive Article",
    duration: "20 min",
    progress: 25,
    icon: BookOpen,
    theme: "blockchain",
    href: "/agent-training-modules/blockchain-deed-fundamentals",
  },
];

const certifications = [
  {
    title: "Luxury Markets I",
    issued: "Issued Jan 2024",
    icon: Award,
  },
];

type UserProfile = {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  agency_name?: string;
  years_experience?: number;
  license_number?: string;
};

type AgentDashboard = {
  role?: string;
  summary?: {
    total_listings?: number;
    approved_listings?: number;
    pending_listings?: number;
    total_views?: number;
    total_favorites?: number;
  };
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
};

type SidebarItemProps = {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  href: string;
  active?: boolean;
};

function SidebarItem({
  icon: Icon,
  label,
  href,
  active = false,
}: SidebarItemProps) {
  return (
    <Link
      to={href}
      className={[
        "flex items-center gap-3 rounded-xl p-3 text-sm font-semibold transition-all",
        active
          ? "bg-[#d5e3ff] text-[#001b3c] shadow-sm"
          : "text-[#424751] hover:bg-[#f2f4f7]",
      ].join(" ")}
    >
      <Icon
        className="h-5 w-5 shrink-0"
        strokeWidth={active ? 2.5 : 2}
      />
      <span>{label}</span>
    </Link>
  );
}

function ModuleArtwork({
  theme,
  icon: Icon,
}: {
  theme: Module["theme"];
  icon: Module["icon"];
}) {
  return (
    <div
      className={[
        "relative h-48 overflow-hidden",
        theme === "ai"
          ? "bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#99c0ff]"
          : "bg-gradient-to-br from-[#e6e8eb] via-[#f7f9fc] to-[#c2c6d2]",
      ].join(" ")}
    >
      <div className="absolute inset-0">
        {theme === "ai" ? (
          <>
            <div className="absolute left-1/2 top-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-white/10 shadow-[0_0_60px_rgba(213,227,255,0.45)]" />
            <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#d5e3ff]/50 bg-[#d5e3ff]/10" />
            <div className="absolute left-[18%] top-[28%] h-3 w-3 rounded-full bg-white/80 shadow-[0_0_18px_rgba(255,255,255,0.8)]" />
            <div className="absolute right-[18%] top-[38%] h-2.5 w-2.5 rounded-full bg-[#d5e3ff] shadow-[0_0_18px_rgba(213,227,255,0.9)]" />
            <div className="absolute bottom-[20%] left-[32%] h-2 w-2 rounded-full bg-white/70" />
            <div className="absolute bottom-[28%] right-[30%] h-2 w-2 rounded-full bg-white/70" />
          </>
        ) : (
          <>
            <div className="absolute left-[12%] top-1/2 h-px w-[76%] rotate-12 bg-[#00366c]/20" />
            <div className="absolute left-[15%] top-[30%] h-px w-[70%] -rotate-12 bg-[#00366c]/15" />
            <div className="absolute left-[25%] top-[24%] h-10 w-10 rounded-full border border-[#00366c]/20 bg-white/70" />
            <div className="absolute right-[24%] bottom-[22%] h-12 w-12 rounded-full border border-[#00366c]/20 bg-white/70" />
            <div className="absolute left-[48%] top-[46%] h-7 w-7 rounded-full border border-[#795900]/25 bg-[#ffc641]/40" />
          </>
        )}
      </div>

      <div className="absolute inset-0 flex items-center justify-center bg-black/10">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-xl backdrop-blur-sm">
          <Icon
            className={
              theme === "ai"
                ? "h-6 w-6 text-[#00366c]"
                : "h-6 w-6 text-[#795900]"
            }
            strokeWidth={2.5}
          />
        </div>
      </div>
    </div>
  );
}

function AgentTrainingModules() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<AgentDashboard | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadAgentData = async () => {
      try {
        const [userResponse, dashboardResponse] = await Promise.all([
          api<ApiResponse<UserProfile>>("/user/fetch-user"),
          api<ApiResponse<AgentDashboard>>("/dashboard/agent"),
        ]);

        if (!mounted) return;

        setUser(userResponse?.data ?? null);
        setDashboard(dashboardResponse?.data ?? null);
      } catch (error) {
        console.error("Failed to load agent training page data:", error);
      }
    };

    void loadAgentData();

    return () => {
      mounted = false;
    };
  }, []);

  const firstName = user?.first_name || "";
  const lastName = user?.last_name || "";

  const displayName =
    `${firstName} ${lastName}`.trim() || "Real Estate Professional";

  const roleLabel =
    user?.role === "agent"
      ? "Premier Agent Level"
      : user?.role
        ? `${user.role.charAt(0).toUpperCase()}${user.role.slice(1)}`
        : "Premier Agent Level";

  const summary = dashboard?.summary;

  const onboardingComplete = summary
    ? Math.min(
        100,
        Math.round(
          ((summary.approved_listings ?? 0) /
            Math.max(summary.total_listings ?? 1, 1)) *
            100,
        ),
      )
    : 75;

  const avatar = user?.avatar;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      {/* Desktop Navigation */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-80 flex-col gap-2 border-r border-[#c2c6d2] bg-white p-4 shadow-sm md:flex">
        <div className="mb-6 flex items-center gap-3 p-2">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
            {avatar ? (
              <img
                src={avatar}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound className="h-6 w-6" />
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold leading-6 text-[#00366c]">
              {displayName}
            </h2>
            <p className="text-xs font-medium text-[#424751]">
              {roleLabel}
            </p>
            <p className="text-xs font-medium text-[#285fa4]">
              {onboardingComplete}% Onboarding Complete
            </p>
          </div>
        </div>

        <nav className="space-y-1">
          <SidebarItem
            icon={LayoutDashboard}
            label="Dashboard"
            href="/dashboard"
          />

          <SidebarItem
            icon={GraduationCap}
            label="Training"
            href="/agent-training-modules"
            active
          />

          <SidebarItem
            icon={Library}
            label="Resources"
            href="/resources"
          />

          <SidebarItem
            icon={CircleHelp}
            label="Support"
            href="/help"
          />

          <SidebarItem
            icon={UserRound}
            label="Profile"
            href="/profile"
          />
        </nav>

        <div className="mt-auto rounded-xl bg-[#f2f4f7] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#737782]">
            AgentPortal
          </p>

          <p className="mt-1 text-sm leading-5 text-[#424751]">
            Continue your professional development and unlock advanced agent
            tools.
          </p>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/95 px-5 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="rounded-lg p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          >
            {mobileMenuOpen ? (
              <span className="text-xl font-semibold">×</span>
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          <span className="text-lg font-bold text-[#00366c]">
            AgentPortal
          </span>
        </div>

        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
          {avatar ? (
            <img
              src={avatar}
              alt={displayName}
              className="h-full w-full object-cover"
            />
          ) : (
            <UserRound className="h-4 w-4" />
          )}
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#c2c6d2] bg-white p-4 shadow-lg md:hidden">
          <div className="mb-4 flex items-center gap-3 rounded-xl bg-[#f2f4f7] p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
              {avatar ? (
                <img
                  src={avatar}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-5 w-5" />
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#00366c]">
                {displayName}
              </p>

              <p className="text-xs text-[#424751]">
                {roleLabel} · {onboardingComplete}% complete
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <SidebarItem
              icon={LayoutDashboard}
              label="Dashboard"
              href="/dashboard"
            />

            <SidebarItem
              icon={GraduationCap}
              label="Training"
              href="/agent-training-modules"
              active
            />

            <SidebarItem
              icon={Library}
              label="Resources"
              href="/resources"
            />

            <SidebarItem
              icon={CircleHelp}
              label="Support"
              href="/help"
            />

            <SidebarItem
              icon={UserRound}
              label="Profile"
              href="/profile"
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="pb-24 md:ml-80 md:pb-0">
        {/* Desktop Top Bar */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/95 px-6 backdrop-blur md:flex lg:px-12">
          <span className="text-lg font-bold text-[#00366c]">
            AgentPortal
          </span>

          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <UserRound className="h-4 w-4" />
            Agent Profile
          </Link>
        </header>

        <div className="mx-auto max-w-[1280px] space-y-10 px-5 py-8 sm:px-6 md:px-8 md:py-10 lg:px-12 lg:py-12">
          {/* Page Header */}
          <section>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#285fa4]">
                  Agent development
                </p>

                <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl">
                  Professional Training Modules
                </h1>

                <p className="mt-3 max-w-3xl text-base leading-7 text-[#424751] sm:text-lg">
                  Enhance your expertise with our advanced curriculum. Master
                  modern real estate technologies and earn institutional
                  certifications.
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2 rounded-full border border-[#c2c6d2]/50 bg-white px-4 py-2 shadow-sm">
                <GraduationCap className="h-4 w-4 text-[#00366c]" />

                <span className="text-sm font-semibold text-[#424751]">
                  {modules.length} modules available
                </span>
              </div>
            </div>
          </section>

          {/* Agent Summary */}
          {summary && (
            <section
              aria-label="Agent dashboard summary"
              className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
            >
              <div className="rounded-[20px] border border-[#c2c6d2]/30 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Listings
                </p>
                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {summary.total_listings ?? 0}
                </p>
              </div>

              <div className="rounded-[20px] border border-[#c2c6d2]/30 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Approved
                </p>
                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {summary.approved_listings ?? 0}
                </p>
              </div>

              <div className="rounded-[20px] border border-[#c2c6d2]/30 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Pending
                </p>
                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {summary.pending_listings ?? 0}
                </p>
              </div>

              <div className="rounded-[20px] border border-[#c2c6d2]/30 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Views
                </p>
                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {summary.total_views ?? 0}
                </p>
              </div>

              <div className="rounded-[20px] border border-[#c2c6d2]/30 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737782]">
                  Favorites
                </p>
                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {summary.total_favorites ?? 0}
                </p>
              </div>
            </section>
          )}

          {/* Training Modules */}
          <section aria-labelledby="training-modules-heading">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2
                  id="training-modules-heading"
                  className="text-xl font-semibold text-[#191c1e]"
                >
                  Continue Learning
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Pick up where you left off.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {modules.map((module) => {
                const ModuleIcon = module.icon;

                return (
                  <article
                    key={module.title}
                    className="group overflow-hidden rounded-[20px] border border-[#c2c6d2]/30 bg-white shadow-[0_4px_20px_rgba(11,77,145,0.03)] transition-shadow duration-300 hover:shadow-[0_10px_28px_rgba(11,77,145,0.08)]"
                  >
                    <ModuleArtwork
                      theme={module.theme}
                      icon={ModuleIcon}
                    />

                    <div className="flex min-h-[220px] flex-col p-5">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <span
                          className={[
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            module.theme === "ai"
                              ? "bg-[#d5e3ff] text-[#001b3c]"
                              : "bg-[#ffdfa0] text-[#5c4300]",
                          ].join(" ")}
                        >
                          {module.type}
                        </span>

                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-[#737782]">
                          <Clock3 className="h-4 w-4" />
                          {module.duration}
                        </span>
                      </div>

                      <h3 className="text-xl font-semibold leading-7 text-[#191c1e]">
                        {module.title}
                      </h3>

                      <div className="mt-auto pt-6">
                        <div className="mb-2 flex items-center justify-between text-xs font-medium text-[#424751]">
                          <span>Progress</span>
                          <span>{module.progress}%</span>
                        </div>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6e8eb]">
                          <div
                            className="h-full rounded-full bg-[#00366c] transition-all duration-500"
                            style={{ width: `${module.progress}%` }}
                          />
                        </div>

                        <Link
                          to={module.href}
                          className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#00366c] transition hover:text-[#0b4d91]"
                        >
                          {module.progress > 0
                            ? "Continue module"
                            : "Start module"}

                          <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Earned Certifications */}
          <section
            aria-labelledby="certifications-heading"
            className="rounded-[20px] border border-[#c2c6d2]/20 bg-[#f7f9fc] p-5 shadow-sm sm:p-6 lg:p-8"
          >
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
                <Award className="h-6 w-6" />
              </div>

              <div>
                <h2
                  id="certifications-heading"
                  className="text-2xl font-bold text-[#191c1e]"
                >
                  Earned Certifications
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Credentials earned through your AgentPortal training.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {certifications.map((certification) => {
                const CertificationIcon = certification.icon;

                return (
                  <div
                    key={certification.title}
                    className="flex flex-col items-center rounded-xl border border-[#c2c6d2]/30 bg-white p-5 text-center"
                  >
                    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#d4a017]/10">
                      <CertificationIcon
                        className="h-8 w-8 text-[#d4a017]"
                        strokeWidth={2}
                      />
                    </div>

                    <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-[#191c1e]">
                      <CheckCircle2 className="h-4 w-4 text-[#00366c]" />
                      {certification.title}
                    </div>

                    <p className="text-xs font-medium text-[#737782]">
                      {certification.issued}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default AgentTrainingModules;
