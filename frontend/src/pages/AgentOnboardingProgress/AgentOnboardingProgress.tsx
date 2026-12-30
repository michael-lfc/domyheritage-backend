import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Menu,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
  X,
} from "lucide-react";

import { api } from "../../services/api";
import {
  fetchApprovedProperties,
  fetchMyProperties,
} from "../ManageListing/services/manageListingApi";

import type { ManagedProperty } from "../ManageListing/types";

type UserProfile = {
  first_name?: string;
  last_name?: string;
  email?: string;
  bio?: string | null;
  avatar?: string | null;
  phone?: string | null;
  agency_name?: string | null;
  years_experience?: number | null;
  license_number?: string | null;
  is_verified?: boolean;
  kyc_status?: string | null;
};

type VerificationDocument = {
  id?: string;
  document_type?: string;
  status?: string;
};

type VerificationStatus = {
  kyc_status?: string | null;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
};

type BankDetails = {
  has_bank_account?: boolean;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
};


type Task = {
  id: string;
  title: string;
  description: string;
  href: string;
  completed: boolean;
  icon: typeof User;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getResponseData<T>(response: unknown): T {
  let current = response;

  for (let depth = 0; depth < 6; depth += 1) {
    if (!isRecord(current)) {
      return current as T;
    }

    if ("data" in current) {
      current = current.data;
      continue;
    }

    break;
  }

  return current as T;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "Unable to load onboarding information.";
}

function getKycStatus(
  verification: VerificationStatus | null,
  profile: UserProfile | null,
): string {
  return String(
    verification?.kyc_status ?? profile?.kyc_status ?? "",
  )
    .trim()
    .toLowerCase();
}

function isKycApproved(
  verification: VerificationStatus | null,
  profile: UserProfile | null,
): boolean {
  const status = getKycStatus(verification, profile);

  return status === "verified" || status === "approved";
}

function getSelectedRole(): string {
  return (localStorage.getItem("domyheritage_role") || "")
    .trim()
    .toLowerCase();
}

export default function AgentOnboardingProgress() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [bankDetails, setBankDetails] =
    useState<BankDetails | null>(null);

  const [listedProperties, setListedProperties] =
    useState<ManagedProperty[]>([]);
  const [approvedProperties, setApprovedProperties] =
    useState<ManagedProperty[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadOnboardingData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const results = await Promise.allSettled([
        api("/user/fetch-user"),
        api("/verification/my-status"),
        api("/payout/my-bank-details"),
        fetchMyProperties(),
        fetchApprovedProperties(),
      ]);

      const [
        profileResult,
        verificationResult,
        bankResult,
        propertiesResult,
        approvedPropertiesResult,
      ] = results;

      const failures: string[] = [];

      if (profileResult.status === "fulfilled") {
        const data = getResponseData<unknown>(
          profileResult.value,
        );

        if (isRecord(data)) {
          setProfile(data as UserProfile);
        } else {
          setProfile(null);
          failures.push("profile");
        }
      } else {
        console.error(
          "Failed to load /user/fetch-user:",
          profileResult.reason,
        );
        setProfile(null);
        failures.push("profile");
      }

      if (verificationResult.status === "fulfilled") {
        const data = getResponseData<unknown>(
          verificationResult.value,
        );

        if (isRecord(data)) {
          setVerification(data as VerificationStatus);
        } else {
          setVerification(null);
          failures.push("verification");
        }
      } else {
        console.error(
          "Failed to load /verification/my-status:",
          verificationResult.reason,
        );
        setVerification(null);
        failures.push("verification");
      }

      if (bankResult.status === "fulfilled") {
        const data = getResponseData<unknown>(
          bankResult.value,
        );

        if (isRecord(data)) {
          setBankDetails(data as BankDetails);
        } else {
          setBankDetails(null);
          failures.push("bank details");
        }
      } else {
        console.error(
          "Failed to load /payout/my-bank-details:",
          bankResult.reason,
        );
        setBankDetails(null);
        failures.push("bank details");
      }

      let properties: ManagedProperty[] = [];
      let approved: ManagedProperty[] = [];

      if (propertiesResult.status === "fulfilled") {
        properties = Array.isArray(propertiesResult.value)
          ? propertiesResult.value
          : [];
      } else {
        console.error(
          "Failed to load /user/my-properties:",
          propertiesResult.reason,
        );
        failures.push("property listings");
      }

      if (approvedPropertiesResult.status === "fulfilled") {
        const fetchedApproved = Array.isArray(
          approvedPropertiesResult.value,
        )
          ? approvedPropertiesResult.value
          : [];

        const listedIds = new Set(
          properties.map((property) => String(property.id)),
        );

        approved = fetchedApproved.filter((property) =>
          listedIds.has(String(property.id)),
        );
      } else {
        console.error(
          "Failed to load approved properties:",
          approvedPropertiesResult.reason,
        );
        failures.push("approved properties");
      }

      setListedProperties(properties);
      setApprovedProperties(approved);

      if (failures.length === results.length) {
        const firstFailure = results.find(
          (result) => result.status === "rejected",
        );

        setError(
          firstFailure?.status === "rejected"
            ? getErrorMessage(firstFailure.reason)
            : "Unable to load onboarding information.",
        );
      } else if (failures.length > 0) {
        setError(
          `Some onboarding information could not be loaded: ${failures.join(", ")}. Use Refresh to try again.`,
        );
      }

      setLoading(false);
      setRefreshing(false);
    },
    [],
  );

  useEffect(() => {
    void loadOnboardingData();

    return () => {
      // The requests may finish after navigation. State updates are harmless,
      // but all task completion is based on the latest successful API results.
    };
  }, [loadOnboardingData]);

  const profileCompleted = useMemo(() => {
    if (!profile) {
      return false;
    }

    const hasName =
      Boolean(profile.first_name?.trim()) &&
      Boolean(profile.last_name?.trim());

    const hasContact = Boolean(
      profile.email?.trim() || profile.phone?.trim(),
    );

    const hasBio = Boolean(profile.bio?.trim());

    const hasAgentInformation =
      Boolean(profile.agency_name?.trim()) ||
      (profile.years_experience !== null &&
        profile.years_experience !== undefined) ||
      Boolean(profile.license_number?.trim());

    return hasName && hasContact && (hasBio || hasAgentInformation);
  }, [profile]);

  const verificationCompleted = useMemo(
    () => isKycApproved(verification, profile),
    [verification, profile],
  );

  const bankCompleted = useMemo(
    () =>
      bankDetails?.has_bank_account === true ||
      Boolean(bankDetails?.bank_account_number?.trim()),
    [bankDetails],
  );

  const hasProperty = listedProperties.length > 0;
  const hasApprovedProperty = approvedProperties.length > 0;

  const propertyCompleted = hasProperty;

  const tasks = useMemo<Task[]>(
    () => [
      {
        id: "profile",
        title: "Agent Bio Setup",
        description:
          "Complete your professional profile and agent information.",
        href: "/profile",
        completed: profileCompleted,
        icon: User,
      },
      {
        id: "verification",
        title: "Identity Verification",
        description:
          "Complete your identity and KYC verification to continue.",
        href: "/identity-verification",
        completed: verificationCompleted,
        icon: ShieldCheck,
      },
      {
        id: "bank",
        title: "Link Bank Account",
        description:
          "Connect your bank account for receiving payouts.",
        href: "/wallet",
        completed: bankCompleted,
        icon: Wallet,
      },
      {
        id: "property",
        title: "Property Listing",
        description: hasProperty
          ? hasApprovedProperty
            ? `${approvedProperties.length} ${
                approvedProperties.length === 1
                  ? "property is"
                  : "properties are"
              } approved and ready for listing activity.`
            : "Your property has been submitted and is awaiting approval."
          : "Add your first property to start building your listing portfolio.",
        href: "/create-property",
        completed: propertyCompleted,
        icon: Building2,
      },
    ],
    [
      profileCompleted,
      verificationCompleted,
      bankCompleted,
      propertyCompleted,
      hasProperty,
      hasApprovedProperty,
      approvedProperties.length,
    ],
  );

  const completedTasks = useMemo(
    () => tasks.filter((task) => task.completed),
    [tasks],
  );

  const pendingTasks = useMemo(
    () => tasks.filter((task) => !task.completed),
    [tasks],
  );

  const progress = useMemo(
    () =>
      tasks.length
        ? Math.round(
            (completedTasks.length / tasks.length) * 100,
          )
        : 0,
    [completedTasks.length, tasks.length],
  );

  const firstName = profile?.first_name?.trim() || "there";

  const fullName = [
    profile?.first_name?.trim(),
    profile?.last_name?.trim(),
  ]
    .filter(Boolean)
    .join(" ");

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const selectedRole = getSelectedRole();

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <Link
            to="/dashboard"
            onClick={closeMobileMenu}
            className="flex items-center gap-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-sm font-bold text-white">
              D
            </div>
            <span className="font-bold text-[#00366c]">
              DomyHeritage
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOnboardingData(true)}
              disabled={refreshing}
              aria-label="Refresh onboarding"
              className="rounded-xl p-2 text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                size={20}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-700 transition hover:bg-slate-100"
            >
              <Menu size={23} />
            </button>
          </div>
        </div>
      </header>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white md:block">
        <div className="flex h-full flex-col">
          <Link
            to="/dashboard"
            className="flex h-20 items-center gap-3 border-b border-slate-100 px-6"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] font-bold text-white">
              D
            </div>
            <span className="text-lg font-bold text-[#00366c]">
              DomyHeritage
            </span>
          </Link>

          <nav className="flex-1 space-y-2 p-4">
            <Link
              to="/dashboard"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
            >
              Dashboard
            </Link>

            <Link
              to="/agent-training-modules"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
            >
              Training
            </Link>

            <Link
              to="/resources"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
            >
              Resources
            </Link>

            <Link
              to="/help"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
            >
              Support
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-xl bg-[#00366c]/5 px-4 py-3 text-sm font-semibold text-[#00366c]"
            >
              <User size={18} />
              Profile
            </Link>

            <Link
              to="/manage-listings"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#00366c]"
            >
              <Building2 size={18} />
              Manage Listings
            </Link>
          </nav>

          <div className="border-t border-slate-100 p-4">
            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-slate-50"
            >
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c]/10 text-[#00366c]">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={`${firstName} profile`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User size={18} />
                )}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {fullName || firstName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {selectedRole === "agent"
                    ? "Agent account"
                    : selectedRole || "Account"}
                </p>
              </div>
            </Link>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={closeMobileMenu}
            className="absolute inset-0 bg-slate-950/40"
          />

          <div className="absolute right-0 top-0 h-full w-[85%] max-w-sm bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-bold text-[#00366c]">
                Menu
              </span>

              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={closeMobileMenu}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              >
                <X size={22} />
              </button>
            </div>

            <nav className="space-y-2 p-5">
              <Link
                to="/dashboard"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </Link>

              <Link
                to="/agent-training-modules"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Training
              </Link>

              <Link
                to="/resources"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Resources
              </Link>

              <Link
                to="/help"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Support
              </Link>

              <Link
                to="/profile"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-semibold text-[#00366c] hover:bg-slate-50"
              >
                Profile
              </Link>

              <Link
                to="/manage-listings"
                onClick={closeMobileMenu}
                className="block rounded-xl px-4 py-3 font-medium text-slate-700 hover:bg-slate-50"
              >
                Manage Listings
              </Link>
            </nav>
          </div>
        </div>
      )}

      <main className="md:ml-64">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-[#d4a017]">
                Agent onboarding
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                Welcome aboard, {firstName}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                Complete the remaining steps below to finish setting
                up your DomyHeritage agent account.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadOnboardingData(true)}
              disabled={loading || refreshing}
              className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={
                  loading || refreshing ? "animate-spin" : ""
                }
              />
              Refresh
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
            >
              <div className="flex items-start gap-3">
                <Clock3
                  className="mt-0.5 shrink-0"
                  size={18}
                />
                <div>
                  <p className="font-semibold">
                    Some information could not be loaded
                  </p>
                  <p className="mt-1">{error}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="shrink-0 rounded-lg p-1 hover:bg-amber-100"
              >
                <X size={17} />
              </button>
            </div>
          )}

          <section className="rounded-[20px] bg-white p-5 shadow-sm ring-1 ring-slate-200/70 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Onboarding progress
                </p>

                <div className="mt-2 flex items-end gap-2">
                  <span className="text-4xl font-bold text-[#00366c]">
                    {loading ? "—" : `${progress}%`}
                  </span>
                  <span className="pb-1 text-sm text-slate-500">
                    complete
                  </span>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-sm font-semibold text-slate-500">
                  {loading
                    ? "Checking your tasks..."
                    : `${pendingTasks.length} ${
                        pendingTasks.length === 1
                          ? "task"
                          : "tasks"
                      } remaining`}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {completedTasks.length} of {tasks.length} completed
                </p>
              </div>
            </div>

            <div
              className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loading ? 0 : progress}
            >
              <div
                className="h-full rounded-full bg-[#00366c] transition-all duration-500"
                style={{
                  width: `${loading ? 0 : progress}%`,
                }}
              />
            </div>
          </section>

          <section className="mt-8">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  Pending tasks
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Finish these steps to complete your onboarding.
                </p>
              </div>

              <span className="rounded-full bg-[#00366c]/5 px-3 py-1 text-xs font-bold text-[#00366c]">
                {pendingTasks.length} remaining
              </span>
            </div>

            <div className="space-y-4">
              {loading ? (
                [1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="animate-pulse rounded-[20px] bg-white p-5 shadow-sm ring-1 ring-slate-200/70"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-2xl bg-slate-100" />
                      <div className="flex-1">
                        <div className="h-4 w-40 rounded bg-slate-100" />
                        <div className="mt-2 h-3 w-64 max-w-full rounded bg-slate-100" />
                      </div>
                    </div>
                  </div>
                ))
              ) : pendingTasks.length === 0 ? (
                <div className="rounded-[20px] border border-emerald-200 bg-emerald-50 p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <CheckCircle2 size={23} />
                    </div>

                    <div>
                      <h3 className="font-bold text-emerald-900">
                        You&apos;re all set!
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-emerald-800">
                        Your onboarding tasks are complete. You can
                        continue using your agent dashboard.
                      </p>
                      <Link
                        to="/dashboard"
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                      >
                        Go to Dashboard
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                pendingTasks.map((task) => {
                  const Icon = task.icon;

                  return (
                    <Link
                      key={task.id}
                      to={task.href}
                      className="group block rounded-[20px] bg-white p-5 shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00366c]/5 text-[#00366c]">
                          <Icon size={22} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-slate-900">
                            {task.title}
                          </h3>
                          <p className="mt-1 text-sm leading-5 text-slate-500">
                            {task.description}
                          </p>

                          {task.id === "property" &&
                            hasProperty &&
                            !hasApprovedProperty && (
                              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                                <Clock3 size={13} />
                                Awaiting approval
                              </span>
                            )}
                        </div>

                        <ArrowRight
                          size={20}
                          className="shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                        />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </section>

          {!loading && hasProperty && (
            <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    hasApprovedProperty
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {hasApprovedProperty ? (
                    <CheckCircle2 size={21} />
                  ) : (
                    <Clock3 size={21} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-slate-900">
                    {hasApprovedProperty
                      ? "Your property listings"
                      : "Your properties are waiting for approval"}
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {listedProperties.length}{" "}
                    {listedProperties.length === 1
                      ? "property listed"
                      : "properties listed"}
                    {" · "}
                    {approvedProperties.length}{" "}
                    {approvedProperties.length === 1
                      ? "approved"
                      : "approved"}
                  </p>

                  <Link
                    to="/manage-listings"
                    className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:text-[#0b4d91]"
                  >
                    Manage Listings
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </section>
          )}

          <section className="mt-8 overflow-hidden rounded-[20px] bg-white shadow-sm ring-1 ring-slate-200/70">
            <button
              type="button"
              onClick={() =>
                setShowCompleted((value) => !value)
              }
              className="flex w-full items-center justify-between gap-4 p-5 text-left sm:p-6"
              aria-expanded={showCompleted}
            >
              <div>
                <h2 className="font-bold text-[#00366c]">
                  Show Completed Tasks ({completedTasks.length})
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review the onboarding steps you have already
                  completed.
                </p>
              </div>

              {showCompleted ? (
                <ChevronUp
                  className="shrink-0 text-slate-500"
                  size={20}
                />
              ) : (
                <ChevronDown
                  className="shrink-0 text-slate-500"
                  size={20}
                />
              )}
            </button>

            {showCompleted && (
              <div className="border-t border-slate-100 px-5 pb-5 sm:px-6 sm:pb-6">
                {completedTasks.length === 0 ? (
                  <p className="py-4 text-sm text-slate-500">
                    No onboarding tasks have been completed yet.
                  </p>
                ) : (
                  <div className="space-y-3 pt-4">
                    {completedTasks.map((task) => (
                      <Link
                        key={task.id}
                        to={task.href}
                        className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3 transition hover:bg-emerald-100"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                          <Check size={17} />
                        </div>

                        <span className="flex-1 text-sm font-semibold text-emerald-900">
                          {task.title}
                        </span>

                        <ArrowRight
                          size={17}
                          className="text-emerald-700"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="mt-8 rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold">
                  Continue your training
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
                  Learn how to manage listings, work with clients,
                  and get the most from your DomyHeritage agent tools.
                </p>
              </div>

              <Link
                to="/agent-training-modules"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d4a017] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#b8890f]"
              >
                Resume Training
                <ArrowRight size={17} />
              </Link>
            </div>
          </section>

          <section className="mt-6 rounded-[20px] border border-[#00366c]/10 bg-[#00366c]/5 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#00366c] shadow-sm">
                <ShieldCheck size={20} />
              </div>

              <div>
                <h3 className="font-bold text-[#00366c]">
                  Your information is protected
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Your verification and payout information is handled
                  securely and is only used to complete your
                  DomyHeritage agent setup.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
