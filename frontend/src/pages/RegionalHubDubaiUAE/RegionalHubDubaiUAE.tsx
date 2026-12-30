import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  FileCheck2,
  Gavel,
  Home,
  Loader2,
  Map,
  Menu,
  Search,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  images?: PropertyImage[];
  is_verified?: boolean;
  availability_status?: string;
  created_at?: string;
};

type Investment = {
  id?: string;
  shares?: number;
  shares_purchased?: number;
  amount?: string | number;
  total_amount?: string | number;
  status?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: string | number;
  };
};

type InvestmentPortfolioResponse = {
  success?: boolean;
  data?: {
    data?: Investment[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
  };
};

type PropertiesResponse = {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      data?: Property[];
      meta?: {
        total?: number;
        page?: number;
        limit?: number;
        total_pages?: number;
      };
    };
  };
};

type UserResponse = {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    avatar?: string | null;
  };
};

type InvestmentDetailsResponse = {
  success?: boolean;
  data?: {
    id?: string;
    property_title?: string;
    total_shares?: number;
    price_per_share?: string | number;
    purchased_shares?: number;
    available_shares?: number;
    total_investors?: number;
    percentage_sold?: number;
  };
};

type InvestResponse = {
  success?: boolean;
  data?: {
    message?: string;
    investment?: {
      id?: string;
      shares_purchased?: number;
      price_per_share?: string | number;
      total_amount?: number | string;
      shares_remaining?: number;
      status?: string;
      property?: {
        property_title?: string;
        city?: string;
      };
    };
  };
};

type Project = {
  id: string;
  name: string;
  location: string;
  completion: string;
  price: string;
  description: string;
  units: string;
  size: string;
  accent: string;
  currency: string;
  bedrooms: number;
  bathrooms: number;
};

const fallbackProjects: Project[] = [
  {
    id: "fallback-skyview-residences",
    name: "Skyview Residences",
    location: "Downtown Dubai",
    completion: "Q4 2026 Completion",
    price: "AED 2.4M",
    description:
      "Exclusive 1–3 bedroom apartments positioned for premium Downtown Dubai living and long-term value.",
    units: "1–3",
    size: "950 sqft",
    accent: "from-[#0b4d91] via-[#1e679f] to-[#99c0ff]",
    currency: "AED",
    bedrooms: 1,
    bathrooms: 1,
  },
  {
    id: "fallback-azure-frond-villa",
    name: "Azure Frond Villa",
    location: "Palm Jumeirah",
    completion: "Limited Release",
    price: "AED 18.5M",
    description:
      "Signature beachfront villas with private beach access, generous outdoor space and bespoke interiors.",
    units: "5–7",
    size: "12k sqft",
    accent: "from-[#00366c] via-[#14739a] to-[#d5e3ff]",
    currency: "AED",
    bedrooms: 5,
    bathrooms: 5,
  },
  {
    id: "fallback-canal-point",
    name: "Canal Point",
    location: "Business Bay",
    completion: "Limited Units",
    price: "AED 1.8M",
    description:
      "High-yield residential opportunities overlooking Dubai Water Canal with strong corporate rental appeal.",
    units: "Studio–2",
    size: "750 sqft",
    accent: "from-[#303643] via-[#0b4d91] to-[#ffc641]",
    currency: "AED",
    bedrooms: 0,
    bathrooms: 1,
  },
];

const heatmapAreas = [
  {
    name: "Dubai Marina",
    demand: "High",
    yield: "7.2%",
    x: "76%",
    y: "65%",
  },
  {
    name: "Palm Jumeirah",
    demand: "Very High",
    yield: "6.9%",
    x: "62%",
    y: "38%",
  },
  {
    name: "Downtown Dubai",
    demand: "High",
    yield: "6.4%",
    x: "48%",
    y: "48%",
  },
  {
    name: "Business Bay",
    demand: "High",
    yield: "6.7%",
    x: "43%",
    y: "61%",
  },
  {
    name: "JVC",
    demand: "Growing",
    yield: "7.5%",
    x: "31%",
    y: "72%",
  },
];

const accentClasses = [
  "from-[#0b4d91] via-[#1e679f] to-[#99c0ff]",
  "from-[#00366c] via-[#14739a] to-[#d5e3ff]",
  "from-[#303643] via-[#0b4d91] to-[#ffc641]",
];

function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#737782]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#00366c]">
            {value}
          </p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
          {icon}
        </div>
      </div>

      <div className="mt-4 border-t border-[#e6e8eb] pt-3">
        <p className="text-xs font-semibold text-[#795900]">{detail}</p>
      </div>
    </div>
  );
}

function formatMoney(
  value: string | number | undefined,
  currency = "AED",
) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return `${currency} 0`;
  }

  return `${currency} ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(numericValue)}`;
}



function mapPropertyToProject(
  property: Property,
  index: number,
): Project {
  const bedrooms = Number(property.bedrooms ?? 0);
  const bathrooms = Number(property.bathrooms ?? 0);

  const bedroomLabel =
    bedrooms > 0 ? `${bedrooms}` : "Studio";

  const location =
    [property.city, property.state]
      .filter(Boolean)
      .join(", ") || "Dubai, UAE";

  return {
    id: property.id,
    name:
      property.property_title ||
      `Dubai Investment Opportunity ${index + 1}`,
    location,
    completion:
      property.availability_status === "available"
        ? "Available Now"
        : property.availability_status || "Investment Opportunity",
    price: formatMoney(
      property.price,
      property.currency || "AED",
    ),
    description:
      property.property_description ||
      `${property.property_type || "Property"} investment opportunity in ${location}.`,
    units:
      bedrooms > 0
        ? `${bedroomLabel}${bedrooms > 1 ? "+" : ""}`
        : "Studio",
    size: "Property",
    accent:
      accentClasses[index % accentClasses.length],
    currency: property.currency || "AED",
    bedrooms,
    bathrooms,
  };
}

export default function RegionalHubDubaiUAE() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeArea, setActiveArea] = useState(
    heatmapAreas[0].name,
  );

  const [user, setUser] = useState<UserResponse["data"]>();
  const [projects, setProjects] =
    useState<Project[]>(fallbackProjects);

  const [totalInvested, setTotalInvested] =
    useState<number>(14250000);

  const [loading, setLoading] = useState(true);
  const [investing, setInvesting] = useState(false);

  const [selectedProject, setSelectedProject] =
    useState<Project | null>(null);

  const [investmentDetails, setInvestmentDetails] =
    useState<
      InvestmentDetailsResponse["data"]
    >();

  const [shares, setShares] = useState("1");
  const [modalLoading, setModalLoading] =
    useState(false);

  const [notice, setNotice] = useState("");

  const showNotice = (message: string) => {
    setNotice(message);

    window.setTimeout(() => {
      setNotice("");
    }, 2600);
  };

  useEffect(() => {
    let mounted = true;

    const loadRegionalHub = async () => {
      setLoading(true);

      try {
        const [
          userResponse,
          portfolioResponse,
          propertiesResponse,
        ] = await Promise.all([
          api<UserResponse>(
            "/user/fetch-user",
          ),
          api<InvestmentPortfolioResponse>(
            "/investment/my-investments",
          ),
          api<PropertiesResponse>(
            "/property/fetch-approve-property?category=invest&city=Dubai&page=1&limit=10&order=desc&sort=newest",
          ),
        ]);

        if (!mounted) {
          return;
        }

        setUser(userResponse.data);

        const portfolio =
          portfolioResponse.data;

        const investedAmount = Number(
          portfolio?.summary?.total_invested ?? 0,
        );

        if (
          Number.isFinite(investedAmount) &&
          investedAmount > 0
        ) {
          setTotalInvested(investedAmount);
        }

        const properties =
          propertiesResponse.data?.data?.data ?? [];

        if (properties.length > 0) {
          setProjects(
            properties.map(mapPropertyToProject),
          );
        }
      } catch (error) {
        console.error(
          "Failed to load Dubai regional hub:",
          error,
        );

        if (mounted) {
          showNotice(
            "Some regional data could not be loaded. Showing available information.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadRegionalHub();

    return () => {
      mounted = false;
    };
  }, []);

  const selectedArea =
    heatmapAreas.find(
      (area) => area.name === activeArea,
    ) ?? heatmapAreas[0];

  const regionalAssetValue = useMemo(
    () => formatMoney(totalInvested, "AED"),
    [totalInvested],
  );

  const openInvestment = async (
    project: Project,
  ) => {
    setSelectedProject(project);
    setInvestmentDetails(undefined);
    setShares("1");
    setModalLoading(true);

    try {
      const response =
        await api<InvestmentDetailsResponse>(
          `/investment/property/${project.id}`,
        );

      setInvestmentDetails(response.data);
    } catch (error) {
      console.error(
        "Failed to load investment details:",
        error,
      );

      showNotice(
        "Investment details could not be loaded.",
      );
    } finally {
      setModalLoading(false);
    }
  };

  const closeInvestment = () => {
    if (investing) {
      return;
    }

    setSelectedProject(null);
    setInvestmentDetails(undefined);
    setShares("1");
  };

  const handleInvest = async () => {
    if (!selectedProject) {
      return;
    }

    const requestedShares =
      Number(shares);

    if (
      !Number.isInteger(requestedShares) ||
      requestedShares < 1
    ) {
      showNotice(
        "Enter a valid number of shares.",
      );
      return;
    }

    const availableShares =
      Number(
        investmentDetails?.available_shares ??
          Number.MAX_SAFE_INTEGER,
      );

    if (
      requestedShares > availableShares
    ) {
      showNotice(
        `Only ${availableShares} shares are currently available.`,
      );
      return;
    }

    setInvesting(true);

    try {
      const response =
        await api<InvestResponse>(
          "/investment/invest",
          {
            method: "POST",
            body: JSON.stringify({
              property_id: selectedProject.id,
              shares: requestedShares,
            }),
          },
        );

      const investment =
        response.data?.investment;

      const amount = Number(
        investment?.total_amount ?? 0,
      );

      if (
        Number.isFinite(amount) &&
        amount > 0
      ) {
        setTotalInvested(
          (current) => current + amount,
        );
      }

      showNotice(
        response.data?.message ||
          "Investment created successfully.",
      );

      closeInvestment();
    } catch (error) {
      console.error(
        "Investment request failed:",
        error,
      );

      showNotice(
        error instanceof Error
          ? error.message
          : "Investment could not be completed.",
      );
    } finally {
      setInvesting(false);
    }
  };

  const userInitials =
    `${user?.first_name?.[0] ?? ""}${user?.last_name?.[0] ?? ""}`
      .toUpperCase() || "U";

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-[#191c1e] antialiased">
      <header className="sticky top-0 z-50 border-b border-[#c2c6d2] bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() =>
                setMobileMenuOpen(
                  (open) => !open,
                )
              }
              className="rounded-lg p-2 text-[#00366c] transition hover:bg-[#f2f4f7] md:hidden"
            >
              {mobileMenuOpen ? (
                <X size={21} />
              ) : (
                <Menu size={21} />
              )}
            </button>

            <Link
              to="/"
              className="text-xl font-extrabold tracking-tight text-[#00366c] sm:text-2xl"
            >
              DomyHeritage
            </Link>
          </div>

          <nav className="hidden items-center gap-2 md:flex">
            <Link
              to="/"
              className="rounded-lg bg-[#d5e3ff] px-4 py-2 text-sm font-bold text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/explore-properties"
              className="rounded-lg px-4 py-2 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              Explore
            </Link>

            <Link
              to="/investment"
              className="rounded-lg px-4 py-2 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              Invest
            </Link>

            <Link
              to="/wallet"
              className="rounded-lg px-4 py-2 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              Wallet
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#795900]">
                Regional Hub
              </p>

              <p className="text-[10px] text-[#737782]">
                Dubai, United Arab Emirates
              </p>
            </div>

            <Link
              to="/profile"
              aria-label={`Open profile${user?.first_name ? ` for ${user.first_name}` : ""}`}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#f2f4f7] text-[#00366c] transition hover:border-[#00366c]"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : user?.first_name ? (
                <span className="text-xs font-extrabold">
                  {userInitials}
                </span>
              ) : (
                <UserRound size={19} />
              )}
            </Link>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#e6e8eb] bg-white px-4 py-3 md:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col gap-1">
              {[
                ["/", "Home"],
                ["/explore-properties", "Explore"],
                ["/investment", "Invest"],
                ["/wallet", "Wallet"],
                ["/profile", "Profile"],
              ].map(([href, label]) => (
                <Link
                  key={href}
                  to={href}
                  onClick={() =>
                    setMobileMenuOpen(false)
                  }
                  className="rounded-lg px-3 py-3 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <section className="mb-8">
          <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#d5e3ff] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#00366c]">
                <Map size={14} />
                UAE Regional Hub
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl lg:text-5xl">
                Dubai Portfolio
              </h1>

              <p className="mt-2 max-w-2xl text-base leading-7 text-[#424751] sm:text-lg">
                Institutional-grade property intelligence,
                investment opportunities and asset management
                for the Emirates region.
              </p>
            </div>

            <div className="flex w-full items-center gap-3 rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:w-auto">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
                <Wallet size={22} />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#737782]">
                  Regional Asset Value
                </p>

                <p className="mt-0.5 text-lg font-bold text-[#00366c]">
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                      Loading...
                    </span>
                  ) : (
                    regionalAssetValue
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm md:col-span-2">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex rounded-full bg-[#ffc641] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5c4300]">
                    Market Hotspot
                  </span>

                  <h2 className="mt-4 text-2xl font-bold text-[#00366c]">
                    Palm Jumeirah
                  </h2>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-[#424751]">
                    Premium beachfront villas are showing
                    strong capital appreciation, with
                    indicative year-on-year growth of
                    +14.2%.
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f2f4f7] text-[#00366c]">
                  <TrendingUp size={21} />
                </div>
              </div>

              <Link
                to="/investment"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                Analyze Data
                <ArrowRight size={16} />
              </Link>
            </div>

            <MetricCard
              label="Rental Yield Avg."
              value="6.8%"
              detail="+0.4% from last quarter"
              icon={<BarChart3 size={20} />}
            />

            <MetricCard
              label="Off-Plan Index"
              value="High"
              detail={`${projects.length} tracked opportunities`}
              icon={<Activity size={20} />}
            />
          </div>
        </section>

        <section className="mb-8 overflow-hidden rounded-2xl bg-[#00366c] p-5 text-white sm:p-7">
          <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="absolute -right-24 -top-32 h-72 w-72 rounded-full bg-[#99c0ff]/10 blur-3xl" />

            <div className="relative">
              <div className="flex items-center gap-2 text-[#ffc641]">
                <ShieldCheck size={19} />

                <span className="text-xs font-extrabold uppercase tracking-[0.14em]">
                  Compliance &amp; Authority
                </span>
              </div>

              <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                Dubai Land Department Ready
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#d5e3ff] sm:text-base">
                Keep regional property transactions organized
                with compliance workflows, secure document
                handling, escrow-aware processes and digital
                title-deed support.
              </p>
            </div>

            <div className="relative grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <ShieldCheck
                  className="mb-2 text-[#ffc641]"
                  size={21}
                />

                <p className="text-sm font-bold">
                  Escrow Protected
                </p>

                <p className="mt-1 text-xs text-white/60">
                  Secure transaction workflow
                </p>
              </div>

              <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <FileCheck2
                  className="mb-2 text-[#ffc641]"
                  size={21}
                />

                <p className="text-sm font-bold">
                  E-Title Deed
                </p>

                <p className="mt-1 text-xs text-white/60">
                  Digital document readiness
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
                Investment opportunities
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#00366c] sm:text-3xl">
                Featured Off-Plan
              </h2>
            </div>

            <Link
              to="/explore-properties"
              className="inline-flex items-center gap-1 text-sm font-bold text-[#00366c]"
            >
              View All
              <ChevronRight size={17} />
            </Link>
          </div>

          {loading ? (
            <div className="flex min-h-[280px] items-center justify-center rounded-2xl border border-[#c2c6d2] bg-white shadow-sm">
              <div className="flex items-center gap-3 text-sm font-semibold text-[#00366c]">
                <Loader2
                  size={20}
                  className="animate-spin"
                />
                Loading Dubai investment opportunities...
              </div>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="group overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div
                    className={`relative h-56 overflow-hidden bg-gradient-to-br ${project.accent}`}
                  >
                    <div className="absolute inset-0 opacity-30">
                      <div className="absolute -right-10 top-8 h-44 w-44 rounded-full border-[28px] border-white/20" />

                      <div className="absolute -bottom-20 left-12 h-56 w-56 rounded-full border-[36px] border-white/10" />

                      <div className="absolute bottom-8 right-10 h-20 w-20 rounded-xl border border-white/30 bg-white/10 backdrop-blur" />
                    </div>

                    <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/35 to-transparent" />

                    <div className="absolute left-4 top-4 rounded-full bg-[#00366c] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                      {project.location}
                    </div>

                    <div className="absolute bottom-4 right-4 rounded-lg border border-white/30 bg-white/90 px-3 py-1.5 text-xs font-bold text-[#00366c] backdrop-blur">
                      {project.completion}
                    </div>

                    <div className="absolute bottom-5 left-5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-white/15 text-white backdrop-blur">
                      <Building2 size={23} />
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-xl font-bold text-[#00366c]">
                        {project.name}
                      </h3>

                      <div className="shrink-0 text-right">
                        <p className="text-[10px] font-bold uppercase text-[#737782]">
                          Starting From
                        </p>

                        <p className="text-sm font-extrabold text-[#795900]">
                          {project.price}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 min-h-[72px] text-sm leading-6 text-[#424751]">
                      {project.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#e6e8eb] pt-4">
                      <div className="flex items-center gap-4 text-[#737782]">
                        <div className="flex items-center gap-1.5">
                          <BedDouble size={17} />

                          <span className="text-xs font-semibold">
                            {project.units}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Building2 size={17} />

                          <span className="text-xs font-semibold">
                            {project.size}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void openInvestment(
                            project,
                          )
                        }
                        className="shrink-0 rounded-xl bg-[#795900] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#5c4300]"
                      >
                        Invest Now
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mb-8">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
              Regional intelligence
            </p>

            <h2 className="mt-1 text-2xl font-bold text-[#00366c] sm:text-3xl">
              Investment Heatmap
            </h2>
          </div>

          <div className="relative min-h-[430px] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm sm:p-5">
            <div className="absolute inset-0 overflow-hidden bg-[#e9eef3]">
              <div className="absolute inset-0 opacity-70">
                <div className="absolute left-[7%] top-[15%] h-[180px] w-[75%] rotate-[-11deg] rounded-[45%] border-[22px] border-white/80 bg-[#d8e0e7]" />

                <div className="absolute left-[20%] top-[55%] h-[150px] w-[65%] rotate-[8deg] rounded-[50%] border-[18px] border-white/70 bg-[#d0d9e1]" />

                <div className="absolute right-[8%] top-[28%] h-[220px] w-[180px] rotate-[26deg] rounded-[40%] bg-[#c5d1dc]" />

                <div className="absolute left-[37%] top-[4%] h-[420px] w-px rotate-[16deg] bg-white/80" />

                <div className="absolute left-[56%] top-[-5%] h-[470px] w-px rotate-[70deg] bg-white/70" />

                <div className="absolute left-[15%] top-[45%] h-px w-[70%] rotate-[12deg] bg-white/70" />

                <div className="absolute left-[10%] top-[30%] h-px w-[76%] rotate-[-6deg] bg-white/70" />
              </div>
            </div>

            <div className="relative z-10 flex h-full min-h-[390px] flex-col justify-between">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full border border-[#c2c6d2] bg-white/95 px-3 py-1.5 text-xs font-bold text-[#00366c] shadow-sm">
                  Transactions
                </span>

                <span className="rounded-full border border-[#c2c6d2] bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#424751] shadow-sm">
                  Price / Sqft
                </span>

                <span className="rounded-full border border-[#c2c6d2] bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#424751] shadow-sm">
                  Rental Yield
                </span>
              </div>

              <div className="relative h-full min-h-[300px]">
                {heatmapAreas.map((area) => {
                  const isActive =
                    activeArea === area.name;

                  return (
                    <button
                      key={area.name}
                      type="button"
                      onClick={() =>
                        setActiveArea(area.name)
                      }
                      style={{
                        left: area.x,
                        top: area.y,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      aria-label={`View ${area.name} investment data`}
                    >
                      <span
                        className={`block rounded-full border-4 border-white shadow-lg transition ${
                          isActive
                            ? "h-7 w-7 bg-[#00366c]"
                            : "h-5 w-5 bg-[#ffc641]"
                        }`}
                      />

                      <span
                        className={`absolute left-1/2 top-7 -translate-x-1/2 whitespace-nowrap rounded-md bg-white/95 px-2 py-1 text-[10px] font-bold text-[#00366c] shadow ${
                          isActive
                            ? "opacity-100"
                            : "opacity-80"
                        }`}
                      >
                        {area.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <div className="w-full max-w-sm rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-xl">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#737782]">
                        Selected Market
                      </p>

                      <h3 className="mt-1 text-base font-bold text-[#00366c]">
                        {selectedArea.name}
                      </h3>
                    </div>

                    <span className="rounded-full bg-[#ffc641] px-2.5 py-1 text-[10px] font-extrabold text-[#5c4300]">
                      {selectedArea.demand}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <p className="text-[10px] text-[#737782]">
                        Yield
                      </p>

                      <p className="mt-1 text-sm font-bold text-[#00366c]">
                        {selectedArea.yield}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <p className="text-[10px] text-[#737782]">
                        Demand
                      </p>

                      <p className="mt-1 text-sm font-bold text-[#00366c]">
                        {selectedArea.demand}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-[#795900]">
                <CircleDollarSign size={19} />

                <span className="text-xs font-extrabold uppercase tracking-[0.14em]">
                  Dubai investment desk
                </span>
              </div>

              <h2 className="mt-3 text-2xl font-bold text-[#00366c]">
                Build your UAE property strategy with
                DomyHeritage.
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751]">
                Explore properties, review investment
                opportunities, manage your wallet and keep
                regional documents connected in one ecosystem.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {[
                  "Market intelligence",
                  "Secure documentation",
                  "Portfolio visibility",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 text-sm font-semibold text-[#424751]"
                  >
                    <CheckCircle2
                      size={17}
                      className="text-[#00366c]"
                    />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                to="/explore-properties"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
              >
                Explore Properties
                <ArrowRight size={17} />
              </Link>

              <Link
                to="/investment"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#d5e3ff]"
              >
                Open Investment Hub
                <BarChart3 size={17} />
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <Link
            to="/shared-documents"
            className="group rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm transition hover:border-[#99c0ff] hover:shadow-md"
          >
            <FileCheck2
              className="text-[#00366c]"
              size={22}
            />

            <h3 className="mt-4 font-bold text-[#00366c]">
              Documents
            </h3>

            <p className="mt-1 text-sm text-[#737782]">
              Review and manage property documentation.
            </p>

            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
              Open Documents
              <ChevronRight
                size={15}
                className="transition group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            to="/wallet"
            className="group rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm transition hover:border-[#99c0ff] hover:shadow-md"
          >
            <Wallet
              className="text-[#00366c]"
              size={22}
            />

            <h3 className="mt-4 font-bold text-[#00366c]">
              Regional Wallet
            </h3>

            <p className="mt-1 text-sm text-[#737782]">
              Monitor balances and property-related
              transactions.
            </p>

            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
              Open Wallet
              <ChevronRight
                size={15}
                className="transition group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            to="/messages"
            className="group rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm transition hover:border-[#99c0ff] hover:shadow-md"
          >
            <Gavel
              className="text-[#00366c]"
              size={22}
            />

            <h3 className="mt-4 font-bold text-[#00366c]">
              Regional Support
            </h3>

            <p className="mt-1 text-sm text-[#737782]">
              Connect with the DomyHeritage property support
              desk.
            </p>

            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#00366c]">
              Contact Support
              <ChevronRight
                size={15}
                className="transition group-hover:translate-x-1"
              />
            </span>
          </Link>
        </section>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#c2c6d2] bg-white/95 px-2 py-2 shadow-lg backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/"
            className="flex min-w-[60px] flex-col items-center gap-1 rounded-xl bg-[#0b4d91] px-2 py-1.5 text-white"
          >
            <Home size={18} />
            <span className="text-[10px] font-bold">
              Home
            </span>
          </Link>

          <Link
            to="/explore-properties"
            className="flex min-w-[60px] flex-col items-center gap-1 px-2 py-1.5 text-[#737782]"
          >
            <Search size={18} />
            <span className="text-[10px] font-semibold">
              Explore
            </span>
          </Link>

          <Link
            to="/investment"
            className="flex min-w-[60px] flex-col items-center gap-1 px-2 py-1.5 text-[#737782]"
          >
            <BarChart3 size={18} />
            <span className="text-[10px] font-semibold">
              Invest
            </span>
          </Link>

          <Link
            to="/wallet"
            className="flex min-w-[60px] flex-col items-center gap-1 px-2 py-1.5 text-[#737782]"
          >
            <Wallet size={18} />
            <span className="text-[10px] font-semibold">
              Wallet
            </span>
          </Link>

          <Link
            to="/profile"
            className="flex min-w-[60px] flex-col items-center gap-1 px-2 py-1.5 text-[#737782]"
          >
            <UserRound size={18} />
            <span className="text-[10px] font-semibold">
              Profile
            </span>
          </Link>
        </div>
      </nav>

      {notice && (
        <div className="fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-[#191c1e] px-4 py-3 text-center text-sm font-semibold text-white shadow-xl md:bottom-6">
          {notice}
        </div>
      )}

      {selectedProject && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#191c1e]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="investment-modal-title"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !investing
            ) {
              closeInvestment();
            }
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#e6e8eb] p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
                  Fractional Investment
                </p>

                <h2
                  id="investment-modal-title"
                  className="mt-1 text-xl font-bold text-[#00366c]"
                >
                  {selectedProject.name}
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  {selectedProject.location}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close investment dialog"
                disabled={investing}
                onClick={closeInvestment}
                className="rounded-lg p-2 text-[#737782] transition hover:bg-[#f2f4f7] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5">
              {modalLoading ? (
                <div className="flex min-h-[220px] items-center justify-center">
                  <div className="flex items-center gap-3 text-sm font-semibold text-[#00366c]">
                    <Loader2
                      size={20}
                      className="animate-spin"
                    />
                    Loading investment details...
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#737782]">
                        Price / Share
                      </p>

                      <p className="mt-1 text-lg font-bold text-[#00366c]">
                        {formatMoney(
                          investmentDetails?.price_per_share,
                          selectedProject.currency,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#737782]">
                        Available Shares
                      </p>

                      <p className="mt-1 text-lg font-bold text-[#00366c]">
                        {investmentDetails?.available_shares ??
                          "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <label
                      htmlFor="investment-shares"
                      className="text-sm font-bold text-[#00366c]"
                    >
                      Number of shares
                    </label>

                    <input
                      id="investment-shares"
                      type="number"
                      min="1"
                      max={
                        investmentDetails?.available_shares ??
                        undefined
                      }
                      step="1"
                      value={shares}
                      onChange={(event) =>
                        setShares(
                          event.target.value,
                        )
                      }
                      disabled={investing}
                      className="mt-2 w-full rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm font-semibold text-[#191c1e] outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#d5e3ff]"
                    />
                  </div>

                  {investmentDetails?.price_per_share &&
                    Number(shares) > 0 && (
                      <div className="mt-4 rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-sm font-semibold text-[#737782]">
                            Estimated total
                          </span>

                          <span className="text-lg font-extrabold text-[#00366c]">
                            {formatMoney(
                              Number(
                                investmentDetails.price_per_share,
                              ) *
                                Number(shares),
                              selectedProject.currency,
                            )}
                          </span>
                        </div>
                      </div>
                    )}

                  <button
                    type="button"
                    onClick={() =>
                      void handleInvest()
                    }
                    disabled={
                      investing ||
                      modalLoading ||
                      !investmentDetails
                    }
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {investing ? (
                      <>
                        <Loader2
                          size={17}
                          className="animate-spin"
                        />
                        Processing Investment...
                      </>
                    ) : (
                      <>
                        Confirm Investment
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>

                  <p className="mt-3 text-center text-[11px] leading-5 text-[#737782]">
                    Investment submission uses the authenticated
                    DomyHeritage investment workflow.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
