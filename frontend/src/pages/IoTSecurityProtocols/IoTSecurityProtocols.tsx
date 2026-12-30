import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Camera,
  CheckCircle2,
  Clock3,
  Download,
  Fingerprint,
  History,
  KeyRound,
  Lock,
  LockKeyhole,
  Menu,
  Radio,
  Shield,
  ShieldCheck,
  Siren,
  Thermometer,
  User,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import api from "../../services/api";

type AccessEvent = {
  actor: string;
  detail: string;
  time: string;
  status: string;
  statusClass: string;
  icon: typeof User;
  iconClass: string;
  avatarClass: string;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
};

type UserProfileResponse = {
  success?: boolean;
  data?: UserProfile;
};

const accessEvents: AccessEvent[] = [
  {
    actor: "Resident 01 (Primary)",
    detail: "Biometric identity verified",
    time: "14:22:01",
    status: "ENTRY_GRANTED",
    statusClass: "text-emerald-600",
    icon: User,
    iconClass: "text-primary",
    avatarClass: "bg-blue-100",
  },
  {
    actor: "Maintenance AI",
    detail: "Authorized service token accepted",
    time: "11:05:44",
    status: "SYS_SERVICE",
    statusClass: "text-slate-500",
    icon: Wrench,
    iconClass: "text-slate-600",
    avatarClass: "bg-slate-100",
  },
  {
    actor: "Unknown Attempt",
    detail: "Authentication pattern mismatch",
    time: "04:12:19",
    status: "BLOCKED",
    statusClass: "text-red-600",
    icon: LockKeyhole,
    iconClass: "text-red-600",
    avatarClass: "bg-red-100",
  },
];

const auditEvents = [
  {
    title: "Security policy verification",
    description: "System integrity verified",
    time: "Today, 08:00 AM",
    active: true,
  },
  {
    title: "Full hardware diagnostics",
    description: "186 sensors scanned",
    time: "Yesterday",
    active: false,
  },
  {
    title: "Credential rotation",
    description: "RSA-4096 credentials refreshed",
    time: "Nov 12",
    active: false,
  },
  {
    title: "Firewall stress test",
    description: "Peak load resilience confirmed",
    time: "Nov 10",
    active: false,
  },
];

export default function IoTSecurityProtocols() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [lockdown, setLockdown] = useState(false);
  const [protocolActive, setProtocolActive] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    let mounted = true;

    const fetchUser = async () => {
      try {
        const response = await api<UserProfileResponse>("/user/fetch-user");

        if (mounted && response?.data) {
          setUser(response.data);
        }
      } catch (error) {
        console.error("Failed to fetch user profile:", error);
      }
    };

    fetchUser();

    return () => {
      mounted = false;
    };
  }, []);

  const handleLockdown = () => {
    setLockdown((current) => !current);
  };

  const handleProtocol = () => {
    setProtocolActive((current) => !current);
  };

  const userName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    "Profile";

  const userInitials =
    [user?.first_name, user?.last_name]
      .filter(Boolean)
      .map((name) => name?.charAt(0).toUpperCase())
      .join("")
      .slice(0, 2) || "";

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(148,163,184,0.22) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <header className="sticky top-0 z-50 border-b border-slate-200 bg-slate-50/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMenuOpen((current) => !current)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-200 lg:hidden"
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <Link
              to="/"
              className="flex items-center gap-2 text-xl font-bold tracking-tight text-[#00366c]"
            >
              <ShieldCheck size={25} />
              DomyHeritage
            </Link>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="rounded-full p-2 text-slate-600 transition hover:bg-slate-200"
            >
              <Activity size={19} />
            </Link>

            <Link
              to="/profile"
              aria-label={userName}
              title={user?.email || userName}
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-white"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={userName}
                  className="h-full w-full object-cover"
                />
              ) : userInitials ? (
                <span className="text-xs font-bold text-[#00366c]">
                  {userInitials}
                </span>
              ) : (
                <User size={18} className="text-slate-600" />
              )}
            </Link>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 lg:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <Link
                to="/"
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              />

              <Link
                to="/explore-properties"
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                Explore
              </Link>

              <Link
                to="/investment"
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                Invest
              </Link>

              <Link
                to="/profile"
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6 pb-32 md:px-8 md:py-10">
        <div className="mb-6">
          <Link
            to="/smart-living"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#00366c]"
          >
            <ArrowLeft size={16} />
            Smart Living
          </Link>
        </div>

        <section className="relative mb-8 overflow-hidden rounded-3xl bg-[#0b4d91] p-6 text-white shadow-xl md:p-10">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-300/10 blur-2xl" />
          <div className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-blue-950/30 blur-3xl" />

          <div className="relative z-10 grid items-center gap-8 md:grid-cols-2">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#ffc641] px-3 py-1.5 text-xs font-bold tracking-wider text-[#5c4300]">
                <Lock size={13} />
                SECURE_NODE_09X
              </div>

              <h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight md:text-5xl">
                Smart Home Security Protocols
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-6 text-blue-100 md:text-base">
                Real-time surveillance, device integrity monitoring, and
                cryptographic protection for connected property infrastructure.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleProtocol}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50 active:scale-[0.98]"
                >
                  {protocolActive ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <Shield size={17} />
                  )}
                  {protocolActive ? "Protocol Active" : "Initiate Protocol"}
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10 active:scale-[0.98]"
                >
                  <Download size={17} />
                  Audit Report
                </button>
              </div>
            </div>

            <div className="flex min-h-56 items-center justify-center md:min-h-72">
              <div className="relative flex h-48 w-48 items-center justify-center rounded-full bg-blue-300/10 ring-1 ring-white/10 md:h-64 md:w-64">
                <div className="absolute inset-5 rounded-full border border-white/10" />
                <div className="absolute inset-10 rounded-full border border-white/10" />

                <Shield
                  size={112}
                  strokeWidth={1.25}
                  className="relative text-[#ffc641] drop-shadow-2xl md:h-36 md:w-36"
                  fill="currentColor"
                />

                <div className="absolute right-0 top-3 rounded-lg border border-white/20 bg-white/10 px-2.5 py-2 text-[10px] font-mono backdrop-blur-md">
                  AES-256 ACTIVE
                </div>

                <div className="absolute bottom-2 left-0 rounded-lg border border-white/20 bg-white/10 px-2.5 py-2 text-[10px] font-mono backdrop-blur-md">
                  HASH: 0x82A...FD2
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_0_40px_rgba(11,77,145,0.08)] md:col-span-4">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#00366c]">
                <KeyRound size={21} />
              </div>

              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                Encryption Layer
              </h2>
            </div>

            <p className="text-2xl font-bold text-[#00366c]">AES-256-GCM</p>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Authenticated encryption protects confidentiality and integrity
              across connected IoT peripherals.
            </p>

            <div className="mt-8">
              <div className="mb-2 flex justify-between text-xs font-semibold">
                <span className="text-slate-500">Cipher Strength</span>
                <span className="text-[#00366c]">100%</span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full w-full rounded-full bg-[#0b4d91]" />
              </div>
            </div>
          </article>

          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_0_40px_rgba(11,77,145,0.08)] md:col-span-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-amber-50 p-2.5 text-[#795900]">
                  <Radio size={21} />
                </div>

                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                  Active Health Monitoring
                </h2>
              </div>

              <span className="inline-flex w-fit items-center gap-2 text-xs font-bold text-emerald-600">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                LIVE_SYSTEM
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <Camera className="mx-auto mb-2 text-[#00366c]" size={22} />
                <p className="text-xs text-slate-500">Visual Node</p>
                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  OPTIMAL
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <Thermometer
                  className="mx-auto mb-2 text-[#00366c]"
                  size={22}
                />
                <p className="text-xs text-slate-500">Thermal Env</p>
                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  STABLE
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <LockKeyhole
                  className="mx-auto mb-2 text-[#00366c]"
                  size={22}
                />
                <p className="text-xs text-slate-500">Perimeter</p>
                <p className="mt-1 text-sm font-bold text-[#00366c]">
                  SECURED
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <BatteryCharging
                  className="mx-auto mb-2 text-red-500"
                  size={22}
                />
                <p className="text-xs text-slate-500">UPS System</p>
                <p className="mt-1 text-sm font-bold text-red-600">
                  CHARGING
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_0_40px_rgba(11,77,145,0.08)] md:col-span-7">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#00366c]">
                <Fingerprint size={21} />
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Biometric Auth Log
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Recent identity and access events
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {accessEvents.map((event) => {
                const Icon = event.icon;

                return (
                  <div
                    key={`${event.actor}-${event.time}`}
                    className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${event.avatarClass}`}
                      >
                        <Icon size={20} className={event.iconClass} />
                      </div>

                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {event.actor}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {event.detail}
                        </p>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-slate-800">
                        {event.time}
                      </p>

                      <p
                        className={`mt-1 text-xs font-bold ${event.statusClass}`}
                      >
                        {event.status}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="relative overflow-hidden rounded-3xl bg-slate-800 p-6 text-white shadow-[0_0_40px_rgba(11,77,145,0.12)] md:col-span-5">
            <History
              className="absolute right-5 top-5 text-white/10"
              size={78}
            />

            <div className="relative">
              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-xl bg-white/10 p-2.5">
                  <ShieldCheck size={21} />
                </div>

                <div>
                  <h2 className="text-xl font-bold">Security Audit</h2>

                  <p className="mt-1 text-xs text-slate-300">
                    Protocol and infrastructure history
                  </p>
                </div>
              </div>

              <div className="ml-2 border-l border-white/15">
                {auditEvents.map((event) => (
                  <div
                    key={`${event.title}-${event.time}`}
                    className="relative pb-7 pl-7 last:pb-0"
                  >
                    <span
                      className={`absolute -left-[6px] top-1.5 h-3 w-3 rounded-full ${
                        event.active ? "bg-[#ffc641]" : "bg-white/30"
                      }`}
                    />

                    <p className="text-sm font-semibold text-white">
                      {event.title}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {event.time} • {event.description}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 py-3 text-sm font-bold transition hover:bg-white/15"
              >
                <Download size={17} />
                Download PDF Report
              </button>
            </div>
          </article>

          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_0_40px_rgba(11,77,145,0.08)] md:col-span-12">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="flex items-start gap-4">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                  <CheckCircle2 size={22} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Intrusion Protection
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Automated blocking is active for unauthorized access
                    attempts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                  <Zap size={22} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Encrypted Telemetry
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Device communication is protected with authenticated
                    encryption.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="rounded-xl bg-amber-50 p-3 text-[#795900]">
                  <Clock3 size={22} />
                </div>

                <div>
                  <p className="text-sm font-bold">
                    Continuous Monitoring
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Security nodes continuously report health and integrity
                    status.
                  </p>
                </div>
              </div>
            </div>
          </article>
        </section>
      </main>

      <button
        type="button"
        onClick={handleLockdown}
        aria-label={
          lockdown ? "Release lockdown" : "Lock down unit"
        }
        className={`group fixed bottom-24 right-5 z-40 flex items-center gap-2 rounded-full p-3 text-white shadow-2xl transition hover:scale-105 active:scale-95 md:bottom-8 md:right-8 ${
          lockdown ? "bg-emerald-600" : "bg-red-600"
        }`}
      >
        {lockdown ? (
          <CheckCircle2 size={21} />
        ) : (
          <Siren size={21} />
        )}

        <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold transition-all duration-300 group-hover:max-w-32">
          {lockdown ? "Release Lockdown" : "Lockdown Unit"}
        </span>
      </button>

      {lockdown && (
        <div className="fixed bottom-40 left-1/2 z-40 -translate-x-1/2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 shadow-lg md:bottom-24">
          Unit security lockdown is active
        </div>
      )}

      <div className="sr-only">
        <AlertTriangle />
      </div>
    </div>
  );
}
