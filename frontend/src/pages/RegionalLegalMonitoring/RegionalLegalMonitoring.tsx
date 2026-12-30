import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  FolderLock,
  Gavel,
  Home,
  Menu,
  RefreshCw,
  Scale,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type TerritoryStatus = "Stable" | "Review Pending" | "Alert";

type Territory = {
  name: string;
  code: string;
  region: string;
  status: TerritoryStatus;
  cgTax: string;
  propertyTax: string;
  lastReviewed: string;
  risk: number;
};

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
};

type UserResponse = {
  success?: boolean;
  data?: UserProfile;
};

type VaultDocument = {
  id?: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type DocumentsResponse = {
  success?: boolean;
  data?: {
    data?: VaultDocument[];
    total?: number;
  };
};

const territories: Territory[] = [
  {
    name: "Dubai",
    code: "UAE",
    region: "Middle East",
    status: "Stable",
    cgTax: "0%",
    propertyTax: "Municipality fee — 5% of rent",
    lastReviewed: "Today",
    risk: 18,
  },
  {
    name: "London",
    code: "UK",
    region: "Europe",
    status: "Review Pending",
    cgTax: "18% – 28%",
    propertyTax: "Council Tax — varies by band",
    lastReviewed: "Yesterday",
    risk: 42,
  },
  {
    name: "Abuja",
    code: "Nigeria",
    region: "West Africa",
    status: "Stable",
    cgTax: "10%",
    propertyTax: "Tenement Rate",
    lastReviewed: "3 days ago",
    risk: 24,
  },
  {
    name: "Lagos",
    code: "Nigeria",
    region: "West Africa",
    status: "Stable",
    cgTax: "10%",
    propertyTax: "Land Use Charge",
    lastReviewed: "4 days ago",
    risk: 28,
  },
];

const alerts = [
  {
    severity: "Urgent",
    territory: "Dubai",
    time: "2h ago",
    title: "Foreign Ownership Law Revision",
    description:
      "New regulations affecting selected freehold zones may require updated KYC documentation.",
  },
  {
    severity: "Warning",
    territory: "London",
    time: "1d ago",
    title: "Stamp Duty Surcharge Changes",
    description:
      "A proposed adjustment for non-resident buyers is currently under regulatory review.",
  },
  {
    severity: "Info",
    territory: "Abuja",
    time: "3d ago",
    title: "Title Recertification Deadline",
    description:
      "FCT land information modernization is underway. Review affected title records.",
  },
];

const regulatoryUpdates = [
  {
    category: "Property ownership",
    title: "Cross-border ownership documentation",
    territory: "Dubai",
    status: "Monitor",
    date: "08 Sep 2026",
  },
  {
    category: "Transaction tax",
    title: "Non-resident buyer surcharge review",
    territory: "London",
    status: "Pending",
    date: "07 Sep 2026",
  },
  {
    category: "Land administration",
    title: "FCT title record modernization",
    territory: "Abuja",
    status: "Action",
    date: "05 Sep 2026",
  },
];

function statusClasses(status: TerritoryStatus) {
  if (status === "Alert") {
    return "bg-[#ffdad6] text-[#93000a]";
  }

  if (status === "Review Pending") {
    return "bg-[#ffdfa0] text-[#5c4300]";
  }

  return "bg-[#d5e3ff] text-[#004689]";
}

function riskClasses(risk: number) {
  if (risk >= 60) {
    return "bg-[#ba1a1a]";
  }

  if (risk >= 35) {
    return "bg-[#f6be39]";
  }

  return "bg-[#0b4d91]";
}

export default function RegionalLegalMonitoring() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedTerritory, setSelectedTerritory] = useState("All");
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [documentTotal, setDocumentTotal] = useState(0);
  const [loadingAccountData, setLoadingAccountData] = useState(true);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };

  const loadAccountData = async () => {
    setLoadingAccountData(true);

    try {
      const [userResponse, documentsResponse] = await Promise.all([
        api<UserResponse>("/user/fetch-user"),
        api<DocumentsResponse>("/document-vault/my-documents"),
      ]);

      setUser(userResponse?.data ?? null);

      const vaultData = documentsResponse?.data;

      setDocuments(vaultData?.data ?? []);
      setDocumentTotal(vaultData?.total ?? vaultData?.data?.length ?? 0);
    } catch (error) {
      console.error("Failed to load regional legal monitoring account data:", error);
      showNotice("Some account data could not be loaded.");
    } finally {
      setLoadingAccountData(false);
    }
  };

  useEffect(() => {
    void loadAccountData();
  }, []);

  const filteredTerritories = useMemo(() => {
    if (selectedTerritory === "All") {
      return territories;
    }

    return territories.filter(
      (territory) => territory.name === selectedTerritory,
    );
  }, [selectedTerritory]);

  const handleRefresh = async () => {
    setRefreshing(true);

    await loadAccountData();

    showNotice("Regional legal monitoring data refreshed.");

    window.setTimeout(() => setRefreshing(false), 700);
  };

  const handleExport = () => {
    const report = [
      "DomyHeritage Regional Legal Monitoring Report",
      "",
      `Account: ${
        user
          ? `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() ||
            user.email ||
            "Authenticated User"
          : "Authenticated User"
      }`,
      `Verified: ${user?.is_verified ? "Yes" : "No"}`,
      `KYC Status: ${user?.kyc_status ?? "Unknown"}`,
      `Document Vault Records: ${documentTotal}`,
      "",
      "Territories",
      ...territories.map(
        (territory) =>
          `${territory.name} (${territory.code}) | ${territory.region} | ${territory.status} | Risk ${territory.risk}% | Capital Gains Tax ${territory.cgTax} | Property Charge ${territory.propertyTax} | Last Reviewed ${territory.lastReviewed}`,
      ),
      "",
      "Compliance Alerts",
      ...alerts.map(
        (alert) =>
          `${alert.severity} | ${alert.territory} | ${alert.title} | ${alert.time}`,
      ),
      "",
      "Regulatory Updates",
      ...regulatoryUpdates.map(
        (update) =>
          `${update.category} | ${update.territory} | ${update.title} | ${update.status} | ${update.date}`,
      ),
    ].join("\n");

    const blob = new Blob([report], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "domyheritage-regional-legal-monitoring.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);

    showNotice("Report exported successfully.");
  };

  const accountName =
    user &&
    `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();

  const accountStatus = loadingAccountData
    ? "Checking account..."
    : user?.is_verified
      ? "Verified Account"
      : "Verification Required";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] antialiased">
      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#c2c6d2] bg-white/95 backdrop-blur md:hidden">
        <div className="flex h-16 items-center justify-between px-5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label="Toggle navigation"
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-[#00366c]"
          >
            DomyHeritage
          </Link>

          <Link
            to="/profile"
            aria-label="Open profile"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#d5e3ff] text-[#00366c]"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={accountName || "Profile"}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound size={18} />
            )}
          </Link>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#e6e8eb] bg-white px-5 py-4">
            <div className="flex flex-col gap-1">
              {[
                ["/dashboard", "Dashboard"],
                ["/diaspora-mortgage-support", "Loan Applications"],
                ["/properties", "Property Portfolio"],
                ["/regional-legal-monitoring", "Regional Reports"],
                ["/messages", "Support"],
              ].map(([href, label]) => (
                <Link
                  key={href}
                  to={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-3 text-sm font-semibold transition ${
                    href === "/regional-legal-monitoring"
                      ? "bg-[#0b4d91] text-[#99c0ff]"
                      : "text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="flex min-h-screen">
        {/* Desktop navigation */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-[#e6e8eb] bg-white py-6 shadow-sm md:flex lg:w-80">
          <div className="px-6">
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={accountName || "Profile"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ShieldCheck size={24} />
                )}
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Institutional Access
                </h2>

                <p className="text-xs font-medium text-[#424751]">
                  {accountName || "Premium Diaspora Member"}
                </p>

                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#00366c]">
                  {user?.is_verified ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <ShieldCheck size={13} />
                  )}
                  {accountStatus}
                </p>
              </div>
            </Link>
          </div>

          <nav className="mt-8 flex-1 space-y-1 px-3">
            <Link
              to="/dashboard"
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <Home size={19} />
              Dashboard
            </Link>

            <Link
              to="/diaspora-mortgage-support"
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <FileText size={19} />
              Loan Applications
            </Link>

            <Link
              to="/properties"
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <Building2 size={19} />
              Property Portfolio
            </Link>

            <Link
              to="/regional-legal-monitoring"
              className="flex items-center gap-3 rounded-lg bg-[#0b4d91] px-4 py-3 text-sm font-bold text-[#99c0ff] shadow-sm"
            >
              <Scale size={19} />
              Regional Reports
            </Link>

            <Link
              to="/messages"
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <ShieldCheck size={19} />
              Support
            </Link>
          </nav>

          <div className="mx-5 rounded-xl border border-[#e6e8eb] bg-[#f7f9fc] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#737782]">
              Monitoring coverage
            </p>
            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {territories.length}
            </p>
            <p className="text-xs text-[#737782]">
              active investment territories
            </p>
          </div>
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1 px-5 pb-28 pt-24 sm:px-6 md:px-8 md:pb-10 md:pt-10 lg:px-12">
          <div className="mx-auto max-w-7xl">
            {/* Header */}
            <section className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#d5e3ff] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#00366c]">
                  <Scale size={14} />
                  Legal Intelligence
                </div>

                <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px]">
                  Regional Legal Monitoring
                </h1>

                <p className="mt-2 max-w-2xl text-base leading-7 text-[#424751] sm:text-lg">
                  Real-time regulatory tracking across key investment
                  territories, helping diaspora investors identify changes
                  that may affect property ownership and transactions.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#00366c] bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#f2f4f7]"
                >
                  <Download size={17} />
                  Export Report
                </button>

                <Link
                  to="/shared-documents"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                >
                  <FolderLock size={17} />
                  Document Vault
                </Link>
              </div>
            </section>

            {/* KPI strip */}
            <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: "Territories",
                  value: String(territories.length),
                  note: "actively monitored",
                  icon: Building2,
                },
                {
                  label: "New alerts",
                  value: String(alerts.length),
                  note: "requiring review",
                  icon: AlertTriangle,
                },
                {
                  label: "Stable markets",
                  value: String(
                    territories.filter(
                      (territory) => territory.status === "Stable",
                    ).length,
                  ),
                  note: "low current risk",
                  icon: CheckCircle2,
                },
                {
                  label: "Documents",
                  value: loadingAccountData ? "—" : String(documentTotal),
                  note: "in document vault",
                  icon: FolderLock,
                },
              ].map((metric) => {
                const Icon = metric.icon;

                return (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-[#e6e8eb] bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-[#737782]">
                        {metric.label}
                      </p>
                      <Icon size={17} className="text-[#00366c]" />
                    </div>

                    <p className="mt-2 text-2xl font-bold text-[#00366c]">
                      {metric.value}
                    </p>

                    <p className="mt-1 text-xs text-[#737782]">
                      {metric.note}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Territory overview + alerts */}
            <section className="grid gap-6 xl:grid-cols-[1.7fr_0.9fr]">
              <div className="rounded-2xl border border-[#e6e8eb] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-col gap-4 border-b border-[#c2c6d2] pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-[#191c1e]">
                      Active Territories
                    </h2>
                    <p className="mt-1 text-sm text-[#737782]">
                      Monitor legal and regulatory exposure by territory.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {["All", "Dubai", "London", "Abuja", "Lagos"].map(
                      (territory) => (
                        <button
                          key={territory}
                          type="button"
                          onClick={() => setSelectedTerritory(territory)}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                            selectedTerritory === territory
                              ? "bg-[#0b4d91] text-white"
                              : "bg-[#f2f4f7] text-[#424751] hover:bg-[#e6e8eb]"
                          }`}
                        >
                          {territory}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {filteredTerritories.map((territory) => (
                    <button
                      key={territory.name}
                      type="button"
                      onClick={() => {
                        setSelectedTerritory(territory.name);
                        showNotice(
                          `${territory.name} legal profile selected.`,
                        );
                      }}
                      className="group rounded-xl border border-[#e6e8eb] bg-[#f7f9fc] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#99c0ff] hover:bg-white hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
                            <Building2 size={21} />
                          </div>

                          <div>
                            <h3 className="font-bold text-[#191c1e]">
                              {territory.name}
                            </h3>
                            <p className="text-xs text-[#737782]">
                              {territory.code} · {territory.region}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses(
                            territory.status,
                          )}`}
                        >
                          {territory.status}
                        </span>
                      </div>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#737782]">
                            Regulatory risk
                          </span>
                          <span className="font-bold text-[#424751]">
                            {territory.risk}%
                          </span>
                        </div>

                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e6e8eb]">
                          <div
                            className={`h-full rounded-full ${riskClasses(
                              territory.risk,
                            )}`}
                            style={{ width: `${territory.risk}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-3 text-xs">
                        <span className="text-[#737782]">
                          Reviewed {territory.lastReviewed}
                        </span>

                        <span className="inline-flex items-center gap-1 font-bold text-[#00366c]">
                          View profile
                          <ChevronRight
                            size={15}
                            className="transition-transform group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Visual territory map */}
                <div className="relative mt-5 min-h-[220px] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-[#e9f0fb]">
                  <div className="absolute inset-0 opacity-70">
                    <div className="absolute left-[12%] top-[18%] h-24 w-40 rounded-[55%] border-2 border-[#99c0ff] bg-[#d5e3ff]" />
                    <div className="absolute left-[38%] top-[36%] h-28 w-48 rounded-[55%] border-2 border-[#99c0ff] bg-[#d5e3ff]" />
                    <div className="absolute right-[8%] top-[18%] h-24 w-40 rounded-[55%] border-2 border-[#99c0ff] bg-[#d5e3ff]" />
                    <div className="absolute bottom-[5%] right-[27%] h-20 w-32 rounded-[55%] border-2 border-[#99c0ff] bg-[#d5e3ff]" />
                  </div>

                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(11,77,145,0.12)_1px,transparent_1px)] [background-size:24px_24px]" />

                  {[
                    {
                      name: "London",
                      left: "25%",
                      top: "27%",
                      stable: true,
                    },
                    {
                      name: "Abuja",
                      left: "55%",
                      top: "59%",
                      stable: true,
                    },
                    {
                      name: "Lagos",
                      left: "48%",
                      top: "66%",
                      stable: true,
                    },
                    {
                      name: "Dubai",
                      left: "72%",
                      top: "47%",
                      stable: false,
                    },
                  ].map((marker) => (
                    <button
                      key={marker.name}
                      type="button"
                      onClick={() => {
                        setSelectedTerritory(marker.name);
                        showNotice(
                          `${marker.name} selected on monitoring map.`,
                        );
                      }}
                      style={{
                        left: marker.left,
                        top: marker.top,
                      }}
                      className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-lg border border-[#c2c6d2] bg-white px-2.5 py-2 text-xs font-bold text-[#00366c] shadow-md transition hover:scale-105"
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          marker.stable
                            ? "bg-[#0b4d91]"
                            : "bg-[#ba1a1a]"
                        }`}
                      />
                      {marker.name}
                    </button>
                  ))}

                  <div className="absolute bottom-4 left-4 rounded-lg border border-[#e6e8eb] bg-white/90 px-3 py-2 text-xs text-[#424751] backdrop-blur">
                    <span className="font-bold text-[#00366c]">
                      Global monitoring view
                    </span>
                    <span className="ml-2">
                      {territories.length} territories active
                    </span>
                  </div>
                </div>
              </div>

              {/* Compliance alert feed */}
              <aside className="rounded-2xl border border-[#e6e8eb] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between gap-3 border-b border-[#c2c6d2] pb-4">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-[#191c1e]">
                    <AlertTriangle
                      size={21}
                      className="text-[#ba1a1a]"
                    />
                    Compliance Alerts
                  </h2>

                  <span className="rounded-full bg-[#ffdad6] px-2.5 py-1 text-xs font-bold text-[#93000a]">
                    {alerts.length} New
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {alerts.map((alert) => (
                    <button
                      key={alert.title}
                      type="button"
                      onClick={() =>
                        showNotice(`${alert.title} opened.`)
                      }
                      className="w-full rounded-xl border-l-4 border-[#ba1a1a] bg-[#f2f4f7] p-4 text-left transition hover:bg-[#e6e8eb]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide ${
                            alert.severity === "Urgent"
                              ? "text-[#ba1a1a]"
                              : alert.severity === "Warning"
                                ? "text-[#795900]"
                                : "text-[#00366c]"
                          }`}
                        >
                          {alert.severity} · {alert.territory}
                        </span>

                        <span className="text-[11px] text-[#737782]">
                          {alert.time}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold text-[#191c1e]">
                        {alert.title}
                      </h3>

                      <p className="mt-1 text-sm leading-6 text-[#737782]">
                        {alert.description}
                      </p>

                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
                        Review alert
                        <ArrowRight size={14} />
                      </span>
                    </button>
                  ))}
                </div>
              </aside>
            </section>

            {/* Tax law matrix */}
            <section className="mt-6 rounded-2xl border border-[#e6e8eb] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-3 border-b border-[#c2c6d2] pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-xl font-bold text-[#191c1e]">
                    <Gavel size={21} className="text-[#00366c]" />
                    Tax Law Matrix
                  </h2>

                  <p className="mt-1 text-sm text-[#737782]">
                    Indicative tax and property-charge monitoring by territory.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c2c6d2] px-3 py-2 text-xs font-bold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    size={15}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  Refresh Matrix
                </button>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#c2c6d2] bg-[#f7f9fc]">
                      {[
                        "Territory",
                        "Capital Gains Tax",
                        "Property Tax / Charge",
                        "Status",
                        "Last Review",
                        "Action",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-[#737782]"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {territories.map((territory) => (
                      <tr
                        key={territory.name}
                        className="border-b border-[#e6e8eb] transition hover:bg-[#f7f9fc]"
                      >
                        <td className="px-4 py-4">
                          <div className="font-bold text-[#191c1e]">
                            {territory.name} ({territory.code})
                          </div>
                          <div className="mt-1 text-xs text-[#737782]">
                            {territory.region}
                          </div>
                        </td>

                        <td className="px-4 py-4 text-sm text-[#424751]">
                          {territory.cgTax}
                        </td>

                        <td className="max-w-xs px-4 py-4 text-sm text-[#424751]">
                          {territory.propertyTax}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClasses(
                              territory.status,
                            )}`}
                          >
                            {territory.status}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-[#737782]">
                          {territory.lastReviewed}
                        </td>

                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTerritory(territory.name);
                              showNotice(
                                `${territory.name} legal details opened.`,
                              );
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#00366c] hover:underline"
                          >
                            View Details
                            <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Regulatory updates */}
            <section className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <div className="rounded-2xl border border-[#e6e8eb] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#191c1e]">
                      Latest Regulatory Updates
                    </h2>

                    <p className="mt-1 text-sm text-[#737782]">
                      Changes currently being tracked by the legal intelligence
                      desk.
                    </p>
                  </div>

                  <Scale size={22} className="text-[#00366c]" />
                </div>

                <div className="mt-5 space-y-3">
                  {regulatoryUpdates.map((update) => (
                    <div
                      key={update.title}
                      className="flex flex-col gap-4 rounded-xl bg-[#f7f9fc] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
                          <FileText size={17} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#737782]">
                            {update.category} · {update.territory}
                          </p>

                          <h3 className="mt-1 font-bold text-[#191c1e]">
                            {update.title}
                          </h3>

                          <p className="mt-1 text-xs text-[#737782]">
                            Updated {update.date}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 self-start rounded-full px-2.5 py-1 text-xs font-bold sm:self-center ${
                          update.status === "Action"
                            ? "bg-[#ffdad6] text-[#93000a]"
                            : update.status === "Pending"
                              ? "bg-[#ffdfa0] text-[#5c4300]"
                              : "bg-[#d5e3ff] text-[#004689]"
                        }`}
                      >
                        {update.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#00366c] p-6 text-white shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ffc641] text-[#00366c]">
                  <ShieldCheck size={22} />
                </div>

                <h2 className="mt-5 text-xl font-bold">
                  Protect your property journey
                </h2>

                <p className="mt-3 text-sm leading-6 text-[#d5e3ff]">
                  Keep legal monitoring, property documents and transaction
                  workflows connected in one secure DomyHeritage workspace.
                </p>

                <div className="mt-5 space-y-3">
                  {[
                    "Track territory-specific regulatory changes",
                    "Review property ownership requirements",
                    "Keep supporting documents organized",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-2 text-sm text-[#d5e3ff]"
                    >
                      <CheckCircle2
                        size={16}
                        className="mt-0.5 shrink-0 text-[#ffc641]"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-white/10 p-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#d5e3ff]">
                      Vault documents
                    </p>
                    <p className="mt-1 text-lg font-bold">
                      {loadingAccountData ? "—" : documentTotal}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#d5e3ff]">
                      Verified docs
                    </p>
                    <p className="mt-1 text-lg font-bold">
                      {loadingAccountData
                        ? "—"
                        : documents.filter(
                            (document) => document.is_verified,
                          ).length}
                    </p>
                  </div>
                </div>

                <Link
                  to="/shared-documents"
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#ffdfa0]"
                >
                  Open Document Vault
                  <ArrowRight size={17} />
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#c2c6d2] bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/diaspora-mortgage-support"
            className="flex min-w-[68px] flex-col items-center gap-1 rounded-full px-2 py-1.5 text-[#737782]"
          >
            <Home size={18} />
            <span className="text-[10px] font-semibold">Mortgages</span>
          </Link>

          <Link
            to="/explore-properties"
            className="flex min-w-[68px] flex-col items-center gap-1 rounded-full px-2 py-1.5 text-[#737782]"
          >
            <Building2 size={18} />
            <span className="text-[10px] font-semibold">Inventory</span>
          </Link>

          <Link
            to="/regional-legal-monitoring"
            className="flex min-w-[68px] flex-col items-center gap-1 rounded-full bg-[#ffc641] px-2 py-1.5 text-[#00366c]"
          >
            <Gavel size={18} />
            <span className="text-[10px] font-bold">Legal</span>
          </Link>

          <Link
            to="/profile"
            className="flex min-w-[68px] flex-col items-center gap-1 rounded-full px-2 py-1.5 text-[#737782]"
          >
            <UserRound size={18} />
            <span className="text-[10px] font-semibold">Profile</span>
          </Link>
        </div>
      </nav>

      {notice && (
        <div className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-[#191c1e] px-4 py-3 text-center text-sm font-semibold text-white shadow-xl md:bottom-6">
          {notice}
        </div>
      )}
    </div>
  );
}
