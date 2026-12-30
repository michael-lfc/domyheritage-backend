import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  Bell,
  Bolt,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Info,
  MapPin,
  Menu,
  Navigation,
  Settings,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  User,
  X,
  Zap,
} from "lucide-react";

type DecisionStatus = "APPROVED" | "PENDING" | "ESCALATED";

interface Decision {
  action: string;
  detail: string;
  status: DecisionStatus;
  cost: number;
  confidence: number;
  date: string;
}

interface GovernanceRule {
  title: string;
  description: string;
  icon: typeof CheckCircle2;
  enabled: boolean;
}

const initialDecisions: Decision[] = [
  {
    action: "HVAC Filter Replacement",
    detail: "Unit 402 · Routine Maintenance",
    status: "APPROVED",
    cost: 142,
    confidence: 99,
    date: "2h ago",
  },
  {
    action: "Emergency Leak Patch",
    detail: "Basement · Vendor Negotiated",
    status: "APPROVED",
    cost: 485.5,
    confidence: 94,
    date: "Today",
  },
  {
    action: "Smart Lock Recalibration",
    detail: "Common Area · Firmware Update",
    status: "APPROVED",
    cost: 0,
    confidence: 100,
    date: "Yesterday",
  },
  {
    action: "Balcony Railing Repair",
    detail: "Unit 104 · Safety Compliance",
    status: "PENDING",
    cost: 1200,
    confidence: 62,
    date: "Oct 24",
  },
];

const initialRules: GovernanceRule[] = [
  {
    title: "Auto-Vendor Negotiation",
    description:
      "Automatically compare verified vendors and select the strongest value before approval.",
    icon: CheckCircle2,
    enabled: true,
  },
  {
    title: "Safety Override",
    description:
      "Life-safety repairs involving gas, fire, flooding, or structural risk receive immediate escalation.",
    icon: ShieldCheck,
    enabled: true,
  },
  {
    title: "Preventative Routing",
    description:
      "Use maintenance history and property signals to route preventative work before failure occurs.",
    icon: Navigation,
    enabled: true,
  },
];

const formatCurrency = (value: number) =>
  `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function MaintenanceGovernanceRules() {
  const [threshold, setThreshold] = useState(500);
  const [rules, setRules] = useState(initialRules);
  const [showSettings, setShowSettings] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const savings = useMemo(() => 14280.5, []);

  const toggleRule = (index: number) => {
    setRules((current) =>
      current.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, enabled: !rule.enabled } : rule
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] pb-24 md:pb-0">
      {/* Top application bar */}
      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 lg:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              className="rounded-lg p-2 text-[#00366c] transition hover:bg-[#f2f4f7] md:hidden"
            >
              <Menu size={22} />
            </button>

            <Link
              to="/"
              className="text-xl font-extrabold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>

            <span className="hidden h-5 w-px bg-[#c2c6d2] sm:block" />

            <span className="hidden text-sm font-medium text-[#424751] sm:block">
              Maintenance Governance
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              className="rounded-xl p-2.5 text-[#424751] transition hover:bg-[#eceef1]"
            >
              <Bell size={20} />
            </button>

            <button
              type="button"
              aria-label="Settings"
              onClick={() => setShowSettings(true)}
              className="hidden rounded-xl p-2.5 text-[#424751] transition hover:bg-[#eceef1] sm:block"
            >
              <Settings2 size={20} />
            </button>

            <div className="hidden h-8 w-8 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c] sm:flex">
              <User size={17} />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 py-7 sm:py-9 lg:px-12 lg:py-10">
        {/* Page header */}
        <section className="mb-8 lg:mb-10">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                <Sparkles size={15} />
                Operational Overview
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] sm:text-4xl lg:text-[40px]">
                Maintenance Governance
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] sm:text-base">
                Govern autonomous maintenance decisions, approval thresholds,
                vendor routing, and safety overrides across your property
                portfolio.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.98] sm:w-auto"
            >
              <Settings size={18} />
              Policy Settings
            </button>
          </div>
        </section>

        {/* Metrics */}
        <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-12 lg:mb-10">
          {/* Savings */}
          <article className="group relative overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] sm:p-6 md:col-span-4">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#ffc641]/10 blur-3xl transition group-hover:bg-[#ffc641]/20" />

            <div className="relative">
              <div className="mb-5 flex items-start justify-between">
                <div className="rounded-xl bg-[#ffc641] p-2.5 text-[#715300]">
                  <TrendingDown size={21} />
                </div>

                <span className="flex items-center gap-1 text-sm font-bold text-[#795900]">
                  <ArrowUp size={15} />
                  12%
                </span>
              </div>

              <p className="text-sm font-semibold text-[#424751]">
                Savings Gained
              </p>

              <p className="mt-1 text-3xl font-bold tracking-tight text-[#191c1e]">
                {formatCurrency(savings)}
              </p>

              <p className="mt-2 text-sm leading-5 text-[#424751]">
                AI-negotiated vendor rates and preventative routing.
              </p>
            </div>
          </article>

          {/* Confidence */}
          <article className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] sm:p-6 md:col-span-4">
            <div className="mb-5 flex items-start justify-between">
              <div className="rounded-xl bg-[#0b4d91] p-2.5 text-[#d5e3ff]">
                <Sparkles size={21} />
              </div>

              <span className="text-sm font-bold text-[#00366c]">
                Excellent
              </span>
            </div>

            <p className="text-sm font-semibold text-[#424751]">
              Confidence Score
            </p>

            <div className="mt-1 flex items-end gap-2">
              <p className="text-3xl font-bold tracking-tight">98.4</p>
              <span className="mb-1 text-xs text-[#424751]">/ 100</span>
            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eceef1]">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all duration-500"
                style={{ width: "98.4%" }}
              />
            </div>

            <p className="mt-4 text-sm leading-5 text-[#424751]">
              Based on 142 automated actions this quarter.
            </p>
          </article>

          {/* Threshold */}
          <article className="rounded-2xl bg-[#00366c] p-5 text-white shadow-[0_10px_20px_rgba(11,77,145,0.12)] sm:p-6 md:col-span-4">
            <div className="flex h-full flex-col justify-between">
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#d5e3ff]">
                    Auto-Approval Cap
                  </p>

                  <button
                    type="button"
                    title="About approval cap"
                    className="rounded-full p-1 text-[#d5e3ff] hover:bg-white/10"
                  >
                    <Info size={17} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span
                    className={`text-3xl font-bold tracking-tight transition ${
                      threshold > 1500 ? "text-[#ffc641]" : "text-white"
                    }`}
                  >
                    {formatCurrency(threshold)}
                  </span>

                  <Bolt className="text-[#ffc641]" size={30} />
                </div>

                <p className="mt-2 text-sm leading-5 text-[#d5e3ff]">
                  Autonomous repairs below this amount are pre-approved.
                </p>
              </div>

              <div className="mt-7">
                <input
                  aria-label="Auto-approval threshold"
                  type="range"
                  min="0"
                  max="2000"
                  step="50"
                  value={threshold}
                  onChange={(event) =>
                    setThreshold(Number(event.target.value))
                  }
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[#ffc641]"
                />

                <div className="mt-2 flex justify-between text-[11px] text-[#d5e3ff]">
                  <span>$0</span>
                  <span>$1,000</span>
                  <span>$2,000</span>
                </div>
              </div>
            </div>
          </article>
        </section>

        {/* Main content */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Decision history */}
          <article className="overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-[0_10px_20px_rgba(11,77,145,0.05)] lg:col-span-2">
            <div className="flex flex-col gap-3 border-b border-[#c2c6d2] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2 className="text-xl font-bold text-[#191c1e]">
                  Autonomous Decision History
                </h2>
                <p className="mt-1 text-xs text-[#424751]">
                  Recent maintenance actions evaluated by governance rules.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowArchive((value) => !value)}
                className="inline-flex items-center gap-1 self-start text-sm font-bold text-[#00366c] hover:underline sm:self-auto"
              >
                {showArchive ? "Hide Archive" : "View Archive"}
                {showArchive ? (
                  <X size={16} />
                ) : (
                  <ExternalLink size={16} />
                )}
              </button>
            </div>

            {showArchive && (
              <div className="border-b border-[#c2c6d2] bg-[#f2f4f7] px-5 py-3 text-sm text-[#424751] sm:px-6">
                Archive view is ready for historical governance records. Use
                policy settings to adjust how future decisions are handled.
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead>
                  <tr className="bg-[#f2f4f7] text-[11px] font-bold uppercase tracking-[0.14em] text-[#424751]">
                    <th className="px-5 py-4 sm:px-6">Action</th>
                    <th className="px-5 py-4 sm:px-6">Status</th>
                    <th className="px-5 py-4 text-right sm:px-6">Cost</th>
                    <th className="px-5 py-4 sm:px-6">Confidence</th>
                    <th className="px-5 py-4 sm:px-6">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#c2c6d2]">
                  {initialDecisions.map((decision) => (
                    <tr
                      key={decision.action}
                      className="transition hover:bg-[#f7f9fc]"
                    >
                      <td className="px-5 py-5 sm:px-6">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-[#191c1e]">
                            {decision.action}
                          </span>
                          <span className="mt-1 text-xs text-[#424751]">
                            {decision.detail}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-5 sm:px-6">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wide ${
                            decision.status === "APPROVED"
                              ? "bg-[#d5e3ff] text-[#004689]"
                              : decision.status === "PENDING"
                                ? "bg-[#474d5b] text-white"
                                : "bg-[#ffdad6] text-[#93000a]"
                          }`}
                        >
                          {decision.status}
                        </span>
                      </td>

                      <td className="px-5 py-5 text-right text-sm font-semibold sm:px-6">
                        {formatCurrency(decision.cost)}
                      </td>

                      <td className="px-5 py-5 sm:px-6">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[#e0e3e6]">
                            <div
                              className="h-full rounded-full bg-[#00366c]"
                              style={{
                                width: `${decision.confidence}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-[#424751]">
                            {decision.confidence}%
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-5 text-xs text-[#424751] sm:px-6">
                        {decision.date}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          {/* Right column */}
          <aside className="flex flex-col gap-5">
            {/* Governance logic */}
            <article className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">Governance Logic</h2>
                  <p className="mt-1 text-xs text-[#424751]">
                    Active decision rules
                  </p>
                </div>

                <Settings2 size={19} className="text-[#00366c]" />
              </div>

              <div className="space-y-5">
                {rules.map((rule, index) => {
                  const Icon = rule.icon;

                  return (
                    <div
                      key={rule.title}
                      className="flex items-start gap-3"
                    >
                      <div
                        className={`mt-0.5 rounded-full p-1 ${
                          rule.enabled
                            ? "bg-[#d5e3ff] text-[#00366c]"
                            : "bg-[#eceef1] text-[#737782]"
                        }`}
                      >
                        <Icon size={17} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold">
                            {rule.title}
                          </p>

                          <button
                            type="button"
                            onClick={() => toggleRule(index)}
                            aria-label={`Toggle ${rule.title}`}
                            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${
                              rule.enabled
                                ? "bg-[#00366c]"
                                : "bg-[#c2c6d2]"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition ${
                                rule.enabled ? "left-[18px]" : "left-0.5"
                              }`}
                            />
                          </button>
                        </div>

                        <p className="mt-1 text-xs leading-5 text-[#424751]">
                          {rule.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Property map */}
            <article className="relative h-64 overflow-hidden rounded-2xl border border-[#c2c6d2] bg-[#e6e8eb] shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
              <div className="absolute inset-0 opacity-80">
                <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,54,108,0.08)_1px,transparent_1px),linear-gradient(rgba(0,54,108,0.08)_1px,transparent_1px)] bg-[size:28px_28px]" />
                <div className="absolute left-[12%] top-[18%] h-24 w-40 rotate-6 rounded-xl border-2 border-[#00366c]/30 bg-white/50" />
                <div className="absolute right-[12%] top-[30%] h-20 w-32 -rotate-12 rounded-xl border-2 border-[#00366c]/25 bg-white/50" />
                <div className="absolute bottom-[12%] left-[34%] h-16 w-44 rotate-3 rounded-xl border-2 border-[#00366c]/25 bg-white/50" />

                <MapPin
                  className="absolute left-[28%] top-[32%] fill-[#ffc641] text-[#795900]"
                  size={25}
                />
                <MapPin
                  className="absolute right-[29%] top-[47%] fill-[#ffc641] text-[#795900]"
                  size={25}
                />
                <MapPin
                  className="absolute bottom-[23%] left-[49%] fill-[#ffc641] text-[#795900]"
                  size={25}
                />
              </div>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 pt-16 text-white">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">Active Sites</p>
                    <p className="mt-1 text-xs text-white/75">
                      Heritage Estate · West Wing
                    </p>
                  </div>

                  <span className="rounded-full bg-[#00366c]/90 px-3 py-1 text-[9px] font-extrabold tracking-widest">
                    LIVE MAP
                  </span>
                </div>
              </div>

              <div className="absolute right-4 top-4 rounded-lg bg-white/90 p-2 text-[#00366c] shadow-sm backdrop-blur">
                <Navigation size={17} />
              </div>
            </article>

            {/* Review action */}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="flex w-full items-center justify-between rounded-xl bg-[#ffc641] px-5 py-4 text-left text-sm font-bold text-[#715300] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
            >
              <span>Review Pending Repairs</span>
              <ChevronRight size={19} />
            </button>
          </aside>
        </section>

        {/* Governance status footer */}
        <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4">
            <div className="rounded-lg bg-[#d5e3ff] p-2 text-[#00366c]">
              <Zap size={18} />
            </div>
            <div>
              <p className="text-xs text-[#424751]">Automation Status</p>
              <p className="text-sm font-bold text-[#00366c]">Operational</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4">
            <div className="rounded-lg bg-[#ffc641] p-2 text-[#715300]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-xs text-[#424751]">Safety Override</p>
              <p className="text-sm font-bold">Enabled</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-4">
            <div className="rounded-lg bg-[#eceef1] p-2 text-[#00366c]">
              <CircleHelp size={18} />
            </div>
            <div>
              <p className="text-xs text-[#424751]">Rules Active</p>
              <p className="text-sm font-bold">
                {rules.filter((rule) => rule.enabled).length} of {rules.length}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Mobile navigation */}
      

      {/* Quick settings FAB */}
      <button
        type="button"
        aria-label="Open maintenance settings"
        onClick={() => setShowSettings(true)}
        className="fixed bottom-28 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-2xl transition hover:scale-105 active:scale-95 md:bottom-8 md:right-8"
      >
        <Settings2 size={22} />
      </button>

      {/* Settings modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowSettings(false);
            }
          }}
        >
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#00366c]">
                  Governance Controls
                </p>
                <h2 className="mt-1 text-xl font-bold">
                  Policy Settings
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setShowSettings(false)}
                className="rounded-xl p-2 text-[#424751] hover:bg-[#eceef1]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 space-y-5">
              <div className="rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold">Auto-Approval Cap</p>
                    <p className="mt-1 text-xs text-[#424751]">
                      Maximum repair value that can be autonomously approved.
                    </p>
                  </div>

                  <span className="text-lg font-bold text-[#00366c]">
                    {formatCurrency(threshold)}
                  </span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="2000"
                  step="50"
                  value={threshold}
                  onChange={(event) =>
                    setThreshold(Number(event.target.value))
                  }
                  className="mt-5 h-2 w-full cursor-pointer accent-[#00366c]"
                />
              </div>

              <div className="space-y-3">
                {rules.map((rule, index) => (
                  <div
                    key={rule.title}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[#c2c6d2] p-4"
                  >
                    <div>
                      <p className="text-sm font-bold">{rule.title}</p>
                      <p className="mt-1 text-xs text-[#424751]">
                        {rule.enabled ? "Enabled" : "Disabled"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleRule(index)}
                      className={`relative h-6 w-11 rounded-full transition ${
                        rule.enabled ? "bg-[#00366c]" : "bg-[#c2c6d2]"
                      }`}
                    >
                      <span
                        className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                          rule.enabled ? "left-6" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="mt-6 w-full rounded-xl bg-[#00366c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Save Governance Settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
