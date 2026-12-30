import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Fingerprint,
  Home,
  KeyRound,
  Link2,
  LockKeyhole,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { api } from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
};

type UserProfileResponse = {
  success?: boolean;
  data?: UserProfile;
};

type SecurityLayer = {
  title: string;
  description: string;
  icon: LucideIcon;
};

type AccessEvent = {
  title: string;
  time: string;
  status: "Authorized" | "System";
  icon: LucideIcon;
};

const securityLayers: SecurityLayer[] = [
  {
    title: "Biometric Handshake",
    description: "Verified via primary device enclave.",
    icon: Fingerprint,
  },
  {
    title: "AES-256 Tunnel",
    description: "End-to-end encrypted packet stream.",
    icon: LockKeyhole,
  },
  {
    title: "Blockchain Auth",
    description: "Immutable ledger verification.",
    icon: Link2,
  },
];

const accessEvents: AccessEvent[] = [
  {
    title: "Main Entrance Unlocked",
    time: "Today, 08:45 AM",
    status: "Authorized",
    icon: KeyRound,
  },
  {
    title: "Suite 402 Accessed",
    time: "Today, 08:50 AM",
    status: "Authorized",
    icon: Home,
  },
  {
    title: "Key Refreshed",
    time: "Yesterday, 11:30 PM",
    status: "System",
    icon: RefreshCw,
  },
];

function SecurityStatus() {
  return (
    <div className="relative overflow-hidden rounded-[20px] border border-[#dbe7f3] bg-white p-6 shadow-sm">
      <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full border border-[#dbe7f3]" />
      <div className="absolute -right-5 -top-5 h-24 w-24 rounded-full border border-[#dbe7f3]" />

      <div className="relative flex flex-col items-center justify-center py-6 text-center">
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center">
          <div className="absolute inset-0 animate-pulse rounded-full border border-[#0b4d91]/20" />
          <div className="absolute inset-3 rounded-full border border-[#0b4d91]/30" />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-lg">
            <LockKeyhole size={26} strokeWidth={2} />
          </div>
        </div>

        <div className="mb-1 flex items-center gap-2">
          <CheckCircle2
            size={18}
            className="text-emerald-600"
            strokeWidth={2.5}
          />
          <span className="text-sm font-bold text-emerald-700">
            Secure Connection
          </span>
        </div>

        <h2 className="text-xl font-bold text-[#00366c]">
          Encryption Active
        </h2>

        <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
          Your digital key is protected with an active encrypted connection.
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-full bg-[#f0f6fb] px-4 py-2 text-xs font-semibold text-[#00366c]">
          <LockKeyhole size={14} />
          Digital key protected
        </div>
      </div>
    </div>
  );
}

function SecurityLayerCard({
  layer,
}: {
  layer: SecurityLayer;
}) {
  const Icon = layer.icon;

  return (
    <div className="rounded-[18px] border border-[#dbe7f3] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf5fb] text-[#00366c]">
          <Icon size={21} strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#00366c]">
              {layer.title}
            </h3>

            <CheckCircle2
              size={17}
              className="shrink-0 text-emerald-600"
              strokeWidth={2.5}
            />
          </div>

          <p className="mt-1 text-xs leading-5 text-slate-500">
            {layer.description}
          </p>
        </div>
      </div>
    </div>
  );
}

function AccessEventRow({
  event,
}: {
  event: AccessEvent;
}) {
  const Icon = event.icon;

  return (
    <div className="flex items-center gap-4 border-b border-[#edf1f5] py-4 last:border-b-0">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2f6fa] text-[#00366c]">
        <Icon size={18} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-800">
          {event.title}
        </p>

        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarDays size={13} />
          <span>{event.time}</span>
        </div>
      </div>

      <span
        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
          event.status === "Authorized"
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        {event.status}
      </span>
    </div>
  );
}

function MobileBottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dbe7f3] bg-white/95 px-2 py-2 backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        <Link
          to="/dashboard"
          className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
        >
          <Home size={19} />
          <span className="text-[10px] font-semibold">Home</span>
        </Link>

        <Link
          to="/book-stay"
          className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
        >
          <CalendarDays size={19} />
          <span className="text-[10px] font-semibold">Bookings</span>
        </Link>

        <Link
          to="/iot-security-protocols-detail-view"
          className="flex flex-col items-center gap-1 rounded-xl bg-[#edf5fb] px-2 py-2 text-[#00366c]"
        >
          <KeyRound size={19} />
          <span className="text-[10px] font-semibold">Keys</span>
        </Link>

        <Link
          to="/help"
          className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
        >
          <CircleHelp size={19} />
          <span className="text-[10px] font-semibold">Support</span>
        </Link>
      </div>
    </nav>
  );
}

export default function IoTSecurityProtocolsDetailView() {
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    let mounted = true;

    const fetchUser = async () => {
      try {
        const response =
          await api<UserProfileResponse>("/user/fetch-user");

        if (mounted && response?.data) {
          setUser(response.data);
        }
      } catch (error) {
        console.error(
          "Failed to fetch logged-in user profile:",
          error,
        );
      }
    };

    fetchUser();

    return () => {
      mounted = false;
    };
  }, []);

  const userName =
    [user?.first_name, user?.last_name]
      .filter(Boolean)
      .join(" ") || "DomyHeritage User";

  const avatar =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      userName,
    )}&background=00366c&color=ffffff&bold=true`;

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-slate-900 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-[#dbe7f3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/smart-living"
              aria-label="Back to Smart Living"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#00366c] transition hover:bg-[#edf5fb]"
            >
              <ArrowLeft size={21} />
            </Link>

            <Link
              to="/dashboard"
              className="truncate text-lg font-extrabold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-[#edf5fb] hover:text-[#00366c]"
            >
              <Bell size={20} />
            </Link>

            <Link
              to="/profile"
              aria-label="Profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#e3edf5] bg-[#00366c]"
            >
              <img
                src={avatar}
                alt={userName}
                className="h-full w-full object-cover"
              />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            to="/smart-living"
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91] hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Smart Living
          </Link>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0b4d91]">
              Smart Home Security
            </p>

            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#00366c] sm:text-3xl">
              IoT Security Protocols
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Real-time encryption status for your digital key.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <SecurityStatus />

          <section className="rounded-[20px] border border-[#dbe7f3] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Active Security Layers
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  3 layers active
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf5fb] text-[#00366c]">
                <LockKeyhole size={19} />
              </div>
            </div>

            <div className="space-y-3">
              {securityLayers.map((layer) => (
                <SecurityLayerCard
                  key={layer.title}
                  layer={layer}
                />
              ))}
            </div>
          </section>
        </div>

        <section className="mt-6 rounded-[20px] border border-[#dbe7f3] bg-white p-5 shadow-sm">
          <div className="mb-2">
            <h2 className="text-lg font-bold text-[#00366c]">
              Recent Access Events
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Recent activity associated with your digital key.
            </p>
          </div>

          <div>
            {accessEvents.map((event) => (
              <AccessEventRow
                key={`${event.title}-${event.time}`}
                event={event}
              />
            ))}
          </div>
        </section>

        <section className="mt-6 overflow-hidden rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <KeyRound size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold">
                  Your digital key is protected
                </h2>

                <p className="mt-1 max-w-xl text-sm leading-6 text-blue-100">
                  Your access credentials are secured through encrypted
                  authentication and protected communication layers.
                </p>
              </div>
            </div>

            <Link
              to="/security"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
            >
              Security settings
            </Link>
          </div>
        </section>
      </main>

      <MobileBottomNav />
    </div>
  );
}

