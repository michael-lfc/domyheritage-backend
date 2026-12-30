import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  FileText,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type ApplicationType = "Agent" | "Owner";

type VerificationUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  phone?: string;
};

type VerificationCheck = {
  type: string;
  status: string;
  review_reason?: string | null;
  created_at?: string;
};

type VerificationDocument = {
  id: string;
  document_type: string;
  document_purpose?: string;
  document_url: string;
  mime_type?: string;
  file_size?: number;
  viewable?: boolean;
  selfie_viewable?: boolean;
  checks?: VerificationCheck[];
  status: "pending" | "approved" | "rejected";
  created_at: string;
  user?: VerificationUser;
};

type Application = {
  id: string;
  name: string;
  fullName: string;
  type: ApplicationType;
  submitted: string;
  date: string;
  email: string;
  phone: string;
  region: string;
  identity: "Passed" | "Pending";
  background: "Passed" | "Pending";
  license: "Passed" | "Pending";
  documents: {
    id: string;
    name: string;
    size: string;
    icon: "description" | "badge";
    accent?: boolean;
    url?: string;
    mimeType?: string;
    status?: "pending" | "approved" | "rejected";
  }[];
  selfieViewable: boolean;
  checks: VerificationCheck[];
};


type Action = "approve" | "reject";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePendingVerifications(
  response: unknown,
): VerificationDocument[] {
  const visited = new Set<object>();

  const visit = (value: unknown): VerificationDocument[] => {
    if (Array.isArray(value)) {
      return value.filter(
        (item): item is VerificationDocument =>
          isRecord(item) &&
          typeof item.id === "string" &&
          typeof item.status === "string" &&
          typeof item.document_type === "string",
      ).map((item) => ({
        ...item,
        document_type: item.document_type || "verification_document",
        created_at:
          typeof item.created_at === "string" ? item.created_at : "",
        status: item.status as VerificationDocument["status"],
        user: isRecord(item.user)
          ? {
              id: typeof item.user.id === "string" ? item.user.id : undefined,
              first_name:
                typeof item.user.first_name === "string"
                  ? item.user.first_name
                  : undefined,
              last_name:
                typeof item.user.last_name === "string"
                  ? item.user.last_name
                  : undefined,
              email:
                typeof item.user.email === "string"
                  ? item.user.email
                  : undefined,
              role:
                typeof item.user.role === "string"
                  ? item.user.role
                  : undefined,
              phone:
                typeof item.user.phone === "string"
                  ? item.user.phone
                  : undefined,
            }
          : undefined,
      }));
    }

    if (!isRecord(value) || visited.has(value)) {
      return [];
    }

    visited.add(value);

    // Handle an API response that contains one document directly.
    if (
      typeof value.id === "string" &&
      typeof value.document_type === "string"
    ) {
      return visit([value]);
    }

    // Support common API response wrappers without assuming one shape.
    for (const key of [
      "data",
      "items",
      "results",
      "documents",
      "pending",
      "records",
    ]) {
      if (key in value) {
        const result = visit(value[key]);
        if (result.length > 0) {
          return result;
        }
      }
    }

    return [];
  };

  return visit(response);
}

function formatDate(value: string): string {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatSubmitted(value: string): string {
  if (!value) return "Submitted recently";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Submitted recently";
  }

  const difference = Date.now() - date.getTime();
  const minutes = Math.max(1, Math.floor(difference / 60000));

  if (minutes < 60) {
    return `Submitted ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `Submitted ${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);

  return `Submitted ${days} day${days === 1 ? "" : "s"} ago`;
}

function getDocumentName(documentType: string): string {
  const normalized = documentType
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

  if (!normalized) {
    return "Verification Document";
  }

  return normalized
    .split(" ")
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");
}

function getApplicationType(role?: string): ApplicationType {
  const normalized = role?.toLowerCase();

  return normalized === "agent" ? "Agent" : "Owner";
}

function getRegion(user?: VerificationUser): string {
  if (user?.phone) {
    return "Nigeria";
  }

  return "Platform User";
}

function mapVerificationToApplication(
  document: VerificationDocument,
): Application {
  const firstName = document.user?.first_name ?? "";
  const lastName = document.user?.last_name ?? "";
  const fullName =
    `${firstName} ${lastName}`.trim() ||
    document.user?.email ||
    "Unknown Applicant";

  const type = getApplicationType(document.user?.role);

  return {
    id: document.id,
    name: fullName,
    fullName,
    type,
    submitted: formatSubmitted(document.created_at),
    date: formatDate(document.created_at),
    email: document.user?.email ?? "No email available",
    phone: document.user?.phone ?? "No phone number available",
    region: getRegion(document.user),
    identity: "Pending",
    background: "Pending",
    license: type === "Agent" ? "Pending" : "Passed",
    selfieViewable: document.selfie_viewable === true,
    checks: Array.isArray(document.checks) ? document.checks : [],
    documents: [
      {
        id: document.id,
        name: getDocumentName(document.document_type),
        size: "Verification document",
        icon: document.document_type
          .toLowerCase()
          .includes("license")
          ? "badge"
          : "description",
        accent: document.document_type
          .toLowerCase()
          .includes("license"),
        url: document.document_url,
        mimeType: document.mime_type,
        status: document.status,
      },
    ],
  };
}

function Status({
  value,
}: {
  value: "Passed" | "Pending";
}) {
  if (value === "Passed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00366c]">
        <CheckCircle2 className="h-5 w-5" />
        Passed
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#795900]">
      <Clock3 className="h-5 w-5" />
      <span className="text-[#424751]">Pending Manual Review</span>
    </span>
  );
}

export default function VerificationWorkflowAdmin() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [previewDocument, setPreviewDocument] = useState<{
    id: string;
    name: string;
    url: string;
    mimeType?: string;
    expiresAt?: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState("");
  const [reviewImages, setReviewImages] = useState<{
    id: string;
    documentUrl: string;
    selfieUrl: string;
    documentExpiresAt?: string;
    selfieExpiresAt?: string;
  } | null>(null);
  const [reviewImagesLoading, setReviewImagesLoading] = useState(false);
  const [imageRetrying, setImageRetrying] = useState<"document" | "selfie" | "">("");
  const [imageRetryUsed, setImageRetryUsed] = useState({
    document: false,
    selfie: false,
  });

  useEffect(() => {
    let mounted = true;

    const fetchPendingVerifications = async () => {
      setLoading(true);
      setErrorMessage("");

      try {
        const response = await api<unknown>(
          "/verification/pending?page=1&limit=50",
        );

        const data = normalizePendingVerifications(response);

        const mappedApplications = data.map(
          (document: VerificationDocument) =>
            mapVerificationToApplication(document),
        );

        if (!mounted) return;

        setApplications(mappedApplications);

        setSelectedId((currentSelectedId) => {
          if (
            currentSelectedId &&
            mappedApplications.some(
              (application: Application) =>
                application.id === currentSelectedId,
            )
          ) {
            return currentSelectedId;
          }

          return mappedApplications[0]?.id ?? "";
        });
      } catch (error) {
        if (!mounted) return;

        const message =
          error instanceof Error
            ? error.message
            : "Unable to load pending verifications.";

        setErrorMessage(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void fetchPendingVerifications();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return applications;
    }

    return applications.filter(
      (application: Application) =>
        application.name.toLowerCase().includes(query) ||
        application.fullName.toLowerCase().includes(query) ||
        application.id.toLowerCase().includes(query) ||
        application.type.toLowerCase().includes(query) ||
        application.email.toLowerCase().includes(query),
    );
  }, [applications, search]);

  const selectedApplication =
    applications.find(
      (application: Application) => application.id === selectedId,
    ) ?? applications[0];

  const loadReviewImages = async (
    documentId: string,
    retrying: "" | "document" | "selfie" = "",
  ) => {
    if (!documentId) return;

    setReviewImagesLoading(true);
    setErrorMessage("");

    try {
      const [documentResponse, selfieResponse] = await Promise.all([
        api<{
          data?: { url?: string; expires_at?: string };
          url?: string;
        }>(
          `/verification/document/${encodeURIComponent(documentId)}/view`,
        ),
        api<{
          data?: { url?: string; expires_at?: string };
          url?: string;
        }>(
          `/verification/selfie/${encodeURIComponent(documentId)}/view`,
        ),
      ]);

      const documentUrl =
        documentResponse?.data?.url ?? documentResponse?.url;
      const selfieUrl =
        selfieResponse?.data?.url ?? selfieResponse?.url;

      if (!documentUrl || !selfieUrl) {
        throw new Error("The server did not return both secure image URLs.");
      }

      setReviewImages({
        id: documentId,
        documentUrl,
        selfieUrl,
        documentExpiresAt: documentResponse?.data?.expires_at,
        selfieExpiresAt: selfieResponse?.data?.expires_at,
      });

      if (retrying) {
        setImageRetryUsed((current) => ({
          ...current,
          [retrying]: true,
        }));
      }
    } catch (error) {
      setReviewImages(null);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load the secure ID and selfie images.",
      );
    } finally {
      setReviewImagesLoading(false);
      setImageRetrying("");
    }
  };

  useEffect(() => {
    setReviewImages(null);
    setImageRetryUsed({ document: false, selfie: false });

    if (selectedApplication?.selfieViewable) {
      void loadReviewImages(selectedApplication.id);
    }
  }, [selectedId, applications]);

  const handleVerificationAction = async (action: Action) => {
    if (!selectedApplication || actionLoading) return;

    const applicationId = selectedApplication.id;
    const applicantName = selectedApplication.name;
    let reason = "";

    if (action === "reject") {
      const enteredReason = window.prompt(
        "Enter a polite reason for rejecting this selfie verification (maximum 500 characters):",
      );

      if (enteredReason === null) return;

      reason = enteredReason.trim();

      if (reason.length > 500) {
        setErrorMessage("The rejection reason must not exceed 500 characters.");
        return;
      }
    }

    setActionLoading(true);
    setErrorMessage("");
    setActionMessage("");

    const endpoint =
      action === "approve"
        ? `/verification/selfie/${encodeURIComponent(applicationId)}/approve`
        : `/verification/selfie/${encodeURIComponent(applicationId)}/reject`;

    try {
      await api(endpoint, {
        method: "PATCH",
        ...(action === "reject"
          ? { body: JSON.stringify({ reason }) }
          : {}),
      });

      setActionMessage(
        `${applicantName}'s selfie verification was ${
          action === "approve" ? "approved" : "rejected"
        } successfully.`,
      );

      setReviewImages(null);
      setPreviewDocument(null);

      const response = await api<unknown>(
        "/verification/pending?page=1&limit=50",
      );

      const refreshed = normalizePendingVerifications(response).map(
        mapVerificationToApplication,
      );

      setApplications(refreshed);
      setSelectedId((currentId) =>
        refreshed.some((application) => application.id === currentId)
          ? currentId
          : refreshed[0]?.id ?? "",
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : `Unable to ${action} this selfie verification.`,
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-['Inter',sans-serif] text-[#191c1e]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-80 flex-col border-r border-[#c2c6d2] bg-[#f2f4f7] p-4 shadow-lg md:flex">
        <div className="mb-8 flex items-center gap-4 rounded-xl p-2">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#d5e3ff] text-[#00366c]">
            <ShieldCheck className="h-7 w-7" />
          </div>

          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#00366c]">
              Prestige Agent Portal
            </h2>
            <p className="text-xs font-medium text-[#424751]">
              Verified Heritage Partner
            </p>
            <p className="text-xs font-medium text-[#795900]">Online</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-2">
          <Link
            to="/messages"
            className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Users className="h-5 w-5" />
            <span>Active Chats</span>
          </Link>

          <div className="flex items-center gap-3 rounded-lg bg-[#0b4d91] p-3 text-sm font-bold text-white">
            <ShieldCheck className="h-5 w-5" />
            <span>Pending Verifications</span>
          </div>

          <Link
            to="/transactions"
            className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <FileText className="h-5 w-5" />
            <span>Archive</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              setActionMessage("Starred applications are not configured.")
            }
            className="flex items-center gap-3 rounded-lg p-3 text-left text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Star className="h-5 w-5" />
            <span>Starred</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActionMessage("Team Hub navigation is not configured.")
            }
            className="flex items-center gap-3 rounded-lg p-3 text-left text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Users className="h-5 w-5" />
            <span>Team Hub</span>
          </button>

          <Link
            to="/help"
            className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <AlertCircle className="h-5 w-5" />
            <span>Help Center</span>
          </Link>
        </nav>

        <div className="rounded-xl border border-[#c2c6d2] bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#191c1e]">
                Admin Console
              </p>
              <p className="text-xs text-[#737782]">Secure workspace</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-[#c2c6d2] bg-[#f7f9fc]/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-5 md:ml-80 md:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="rounded-lg p-2 text-[#00366c] transition hover:bg-[#e6e8eb] md:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <span className="hidden text-xl font-bold text-[#00366c] md:block">
              EstateComm Hub
            </span>

            <span className="text-base font-bold text-[#00366c] md:hidden">
              Verification
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Settings"
              onClick={() =>
                setActionMessage("Settings navigation is not configured.")
              }
              className="rounded-full p-2 text-[#424751] transition hover:bg-[#e6e8eb]"
            >
              <Settings className="h-5 w-5" />
            </button>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c]">
              <Users className="h-[21px] w-[21px]" />
            </div>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-black/30"
          />

          <aside className="relative flex h-full w-[min(320px,85vw)] flex-col bg-[#f2f4f7] p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="font-bold text-[#00366c]">
                  Prestige Agent Portal
                </p>
                <p className="text-xs text-[#424751]">Admin workspace</p>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-[#424751] hover:bg-[#e6e8eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-col gap-2">
              <Link
                to="/messages"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] hover:bg-[#e6e8eb]"
              >
                <Users className="h-5 w-5" />
                Active Chats
              </Link>

              <div className="flex items-center gap-3 rounded-lg bg-[#0b4d91] p-3 text-sm font-bold text-white">
                <ShieldCheck className="h-5 w-5" />
                Pending Verifications
              </div>

              <Link
                to="/transactions"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] hover:bg-[#e6e8eb]"
              >
                <FileText className="h-5 w-5" />
                Archive
              </Link>

              <Link
                to="/help"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-[#424751] hover:bg-[#e6e8eb]"
              >
                <AlertCircle className="h-5 w-5" />
                Help Center
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <main className="px-5 pb-28 pt-8 md:ml-80 md:px-12 md:pb-12 md:pt-10">
        <div className="mx-auto w-full max-w-[1280px]">
          <div className="mb-8">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#737782]">
              <Link to="/" className="hover:text-[#00366c]">
                Admin
              </Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-[#00366c]">Verification</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#191c1e] md:text-[40px] md:leading-[48px]">
              Pending Verifications
            </h1>

            <p className="mt-2 max-w-3xl text-base leading-7 text-[#424751] md:text-lg">
              Review and manage recent Agent and Property Owner applications
              to ensure platform compliance.
            </p>
            <div className="mt-5">
              <Link
                to="/admin-command-center"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#00366c] bg-white px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-[#d5e3ff]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Admin Overview
              </Link>
            </div>
          </div>

          {actionMessage && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm font-medium text-[#00366c] shadow-sm"
            >
              <span>{actionMessage}</span>
              <button
                type="button"
                onClick={() => setActionMessage("")}
                className="rounded-lg p-1 hover:bg-[#e6e8eb]"
                aria-label="Dismiss notification"
              >
                <X className="h-[19px] w-[19px]" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-[#ba1a1a]/20 bg-[#ffdad6]/60 px-4 py-3 text-sm font-medium text-[#8b1515]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="flex min-w-0 flex-col gap-4 xl:col-span-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#737782]" />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search applications..."
                  aria-label="Search applications"
                  className="w-full rounded-xl border border-transparent bg-[#eceef1] py-3 pl-11 pr-4 text-sm text-[#191c1e] outline-none transition placeholder:text-[#737782] focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#c2c6d2] px-4 py-3">
                  <span className="text-sm font-bold text-[#191c1e]">
                    Applications
                  </span>

                  <span className="rounded-full bg-[#d5e3ff] px-2.5 py-1 text-xs font-bold text-[#00366c]">
                    {filteredApplications.length}
                  </span>
                </div>

                {loading ? (
                  <div className="px-5 py-12 text-center">
                    <Clock3 className="mx-auto h-8 w-8 animate-pulse text-[#00366c]" />
                    <p className="mt-3 text-sm font-semibold text-[#191c1e]">
                      Loading verifications...
                    </p>
                  </div>
                ) : filteredApplications.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <Search className="mx-auto h-10 w-10 text-[#737782]" />
                    <p className="mt-3 text-sm font-semibold text-[#191c1e]">
                      No applications found
                    </p>
                    <p className="mt-1 text-xs text-[#737782]">
                      Try another name, ID, or application type.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#c2c6d2]">
                    {filteredApplications.map(
                      (application: Application) => {
                        const active = application.id === selectedId;

                        return (
                          <button
                            key={application.id}
                            type="button"
                            onClick={() => {
                              setSelectedId(application.id);
                              setActionMessage("");
                            }}
                            className={`w-full border-l-4 p-4 text-left transition ${
                              active
                                ? "border-l-[#00366c] bg-[#f2f4f7]"
                                : "border-l-transparent hover:bg-[#f2f4f7]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="min-w-0 truncate text-sm font-bold text-[#191c1e]">
                                {application.name}
                              </span>

                              <span
                                className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold ${
                                  application.type === "Agent"
                                    ? "bg-[#f6be39]/20 text-[#5c4300]"
                                    : "bg-[#d5e3ff] text-[#00366c]"
                                }`}
                              >
                                {application.type}
                              </span>
                            </div>

                            <p className="mt-1 truncate text-sm text-[#424751]">
                              ID: {application.id}
                            </p>

                            <p className="mt-2 text-xs font-medium text-[#737782]">
                              {application.submitted}
                            </p>
                          </button>
                        );
                      },
                    )}
                  </div>
                )}
              </div>
            </section>

            {selectedApplication ? (
              <section className="min-w-0 overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-sm xl:col-span-8">
                <div className="border-b border-[#c2c6d2] p-5 md:p-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#c2c6d2] bg-[#d5e3ff] text-[#00366c]">
                        <Users className="h-8 w-8" />
                      </div>

                      <div className="min-w-0">
                        <h2 className="truncate text-2xl font-bold text-[#191c1e]">
                          {selectedApplication.name}
                        </h2>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#f6be39]/20 px-2.5 py-1 text-xs font-bold text-[#5c4300]">
                            {selectedApplication.type} Application
                          </span>

                          <span className="text-xs font-semibold text-[#424751]">
                            ID: {selectedApplication.id}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-xs font-medium text-[#737782]">
                        Application Date
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[#191c1e]">
                        {selectedApplication.date}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 md:p-6">
                  <article className="rounded-xl border border-[#c2c6d2]/70 bg-[#eceef1] p-5">
                    <h3 className="mb-5 flex items-center gap-2 text-lg font-bold text-[#191c1e]">
                      <Users className="h-5 w-5 text-[#00366c]" />
                      Personal Details
                    </h3>

                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-semibold text-[#424751]">
                          Full Name
                        </p>
                        <p className="mt-1 break-words text-sm font-medium text-[#191c1e]">
                          {selectedApplication.fullName}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#424751]">
                          Email Address
                        </p>
                        <p className="mt-1 break-all text-sm font-medium text-[#191c1e]">
                          {selectedApplication.email}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#424751]">
                          Phone Number
                        </p>
                        <p className="mt-1 text-sm font-medium text-[#191c1e]">
                          {selectedApplication.phone}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#424751]">
                          Operating Region
                        </p>
                        <p className="mt-1 text-sm font-medium text-[#191c1e]">
                          {selectedApplication.region}
                        </p>
                      </div>
                    </div>
                  </article>

                  <article className="rounded-xl border border-[#c2c6d2]/70 bg-[#eceef1] p-5">
                    <h3 className="mb-5 flex items-center gap-2 text-lg font-bold text-[#191c1e]">
                      <ShieldCheck className="h-5 w-5 text-[#00366c]" />
                      Compliance Status
                    </h3>

                    <ul className="space-y-5">
                      <li className="flex items-start justify-between gap-4">
                        <span className="text-sm font-medium text-[#191c1e]">
                          Identity Verification
                        </span>
                        <Status value={selectedApplication.identity} />
                      </li>

                      <li className="flex items-start justify-between gap-4">
                        <span className="text-sm font-medium text-[#191c1e]">
                          Background Check
                        </span>
                        <Status value={selectedApplication.background} />
                      </li>

                      <li className="flex items-start justify-between gap-4">
                        <span className="text-sm font-medium text-[#191c1e]">
                          License Validity
                        </span>
                        <Status value={selectedApplication.license} />
                      </li>
                    </ul>
                  </article>

                  <article className="rounded-xl border border-[#c2c6d2]/70 bg-[#eceef1] p-5 md:col-span-2">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="flex items-center gap-2 text-lg font-bold text-[#191c1e]">
                          <ShieldCheck className="h-5 w-5 text-[#00366c]" />
                          Selfie Manual Review
                        </h3>
                        <p className="mt-1 text-sm text-[#424751]">
                          Compare the submitted selfie with the identity document.
                        </p>
                      </div>
                      {selectedApplication.selfieViewable && (
                        <button
                          type="button"
                          disabled={reviewImagesLoading || actionLoading}
                          onClick={() => void loadReviewImages(selectedApplication.id)}
                          className="rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4d91] disabled:opacity-50"
                        >
                          {reviewImagesLoading ? "Loading images..." : "View selfie"}
                        </button>
                      )}
                    </div>

                    {!selectedApplication.selfieViewable ? (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                        No selfie on file. Ask the user to submit a new selfie.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="min-w-0 rounded-xl border border-[#c2c6d2] bg-white p-3">
                          <h4 className="mb-3 text-sm font-bold text-[#191c1e]">
                            Identity Document
                          </h4>
                          {reviewImages?.id === selectedApplication.id ? (
                            <img
                              src={reviewImages.documentUrl}
                              alt="Submitted identity document"
                              onError={() => {
                                if (!imageRetryUsed.document && !imageRetrying) {
                                  void loadReviewImages(selectedApplication.id, "document");
                                } else {
                                  setErrorMessage("Unable to load the ID image. Refresh the secure preview and try again.");
                                }
                              }}
                              className="max-h-[420px] w-full rounded-lg object-contain"
                            />
                          ) : (
                            <p className="py-12 text-center text-sm text-[#737782]">
                              {reviewImagesLoading ? "Loading ID..." : "Open the review images to view the ID."}
                            </p>
                          )}
                          {reviewImages?.documentExpiresAt && (
                            <p className="mt-2 text-xs text-[#737782]">
                              Temporary link expires: {new Date(reviewImages.documentExpiresAt).toLocaleString()}
                            </p>
                          )}
                        </div>

                        <div className="min-w-0 rounded-xl border border-[#c2c6d2] bg-white p-3">
                          <h4 className="mb-3 text-sm font-bold text-[#191c1e]">
                            Verification Selfie
                          </h4>
                          {reviewImages?.id === selectedApplication.id ? (
                            <img
                              src={reviewImages.selfieUrl}
                              alt="User's KYC verification selfie"
                              onError={() => {
                                if (!imageRetryUsed.selfie && !imageRetrying) {
                                  void loadReviewImages(selectedApplication.id, "selfie");
                                } else {
                                  setErrorMessage("Unable to load the selfie image. Refresh the secure preview and try again.");
                                }
                              }}
                              className="max-h-[420px] w-full rounded-lg object-contain"
                            />
                          ) : (
                            <p className="py-12 text-center text-sm text-[#737782]">
                              {reviewImagesLoading ? "Loading selfie..." : "Open the review images to view the selfie."}
                            </p>
                          )}
                          {reviewImages?.selfieExpiresAt && (
                            <p className="mt-2 text-xs text-[#737782]">
                              Temporary link expires: {new Date(reviewImages.selfieExpiresAt).toLocaleString()}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 rounded-xl border border-[#c2c6d2] bg-white p-4">
                      <h4 className="mb-3 text-sm font-bold text-[#191c1e]">
                        Automatic Verification Checks
                      </h4>
                      {selectedApplication.checks.length === 0 ? (
                        <p className="text-sm text-[#737782]">
                          No automatic check details were returned for this document.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {selectedApplication.checks.map((check, index) => (
                            <div
                              key={`${check.type}-${check.created_at ?? index}-${index}`}
                              className="rounded-lg bg-[#f7f9fc] p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#191c1e]">
                                  {getDocumentName(check.type)}
                                </span>
                                <span className={`rounded-full px-2 py-1 text-xs font-bold ${
                                  check.status === "passed"
                                    ? "bg-green-100 text-green-800"
                                    : check.status === "failed" || check.status === "inconclusive"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-amber-100 text-amber-900"
                                }`}>
                                  {check.status}
                                </span>
                              </div>
                              {check.review_reason && (
                                <p className="mt-2 text-sm text-[#424751]">
                                  {check.review_reason}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>

                  <article className="rounded-xl border border-[#c2c6d2]/70 bg-[#eceef1] p-5 md:col-span-2">
                    <div className="mb-5 flex items-center justify-between gap-4">
                      <h3 className="flex items-center gap-2 text-lg font-bold text-[#191c1e]">
                        <FileCheck2 className="h-5 w-5 text-[#00366c]" />
                        Submitted Documents
                      </h3>

                      <span className="text-xs font-semibold text-[#737782]">
                        {selectedApplication.documents.length} files
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {selectedApplication.documents.map((document) => (
                        <button
                          key={document.id}
                          type="button"
                          onClick={async () => {
                            setErrorMessage("");
                            setActionMessage("");
                            setPreviewLoadingId(document.id);

                            try {
                              const response = await api<{
                                success?: boolean;
                                data?: {
                                  url?: string;
                                  expires_at?: string;
                                };
                                url?: string;
                              }>(
                                `/verification/document/${encodeURIComponent(document.id)}/view`,
                              );

                              const signedUrl =
                                response?.data?.url ?? response?.url;

                              if (!signedUrl) {
                                throw new Error(
                                  "The server did not return a secure document URL.",
                                );
                              }

                              setPreviewDocument({
                                id: document.id,
                                name: document.name,
                                url: signedUrl,
                                mimeType: document.mimeType,
                                expiresAt: response?.data?.expires_at,
                              });
                            } catch (error) {
                              setPreviewDocument(null);
                              setErrorMessage(
                                error instanceof Error
                                  ? error.message
                                  : "Unable to load the secure document.",
                              );
                            } finally {
                              setPreviewLoadingId("");
                            }
                          }}
                          className="flex min-w-0 items-center gap-3 rounded-xl border border-[#c2c6d2] bg-white p-3 text-left transition hover:bg-[#f2f4f7]"
                        >
                          <FileText
                            className={`h-[30px] w-[30px] shrink-0 ${
                              document.accent
                                ? "text-[#00366c]"
                                : "text-[#737782]"
                            }`}
                          />

                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#191c1e]">
                              {document.name}
                            </p>

                            <p className="mt-1 text-xs font-medium text-[#424751]">
                              {previewLoadingId === document.id ? "Loading secure preview..." : document.size}
                            </p>
                          </div>

                          <ChevronRight className="ml-auto h-[18px] w-[18px] shrink-0 text-[#737782]" />
                        </button>
                      ))}
                    </div>
                  
                    {previewDocument && (
                      <section
                        aria-label="Secure identity document preview"
                        className="mt-5 overflow-hidden rounded-xl border border-[#c2c6d2] bg-white"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c2c6d2] p-4">
                          <div className="min-w-0">
                            <h4 className="break-words text-sm font-bold text-[#191c1e]">
                              {previewDocument.name}
                            </h4>
                            <p className="mt-1 text-xs text-[#424751]">
                              Secure preview · Temporary access
                              {previewDocument.expiresAt
                                ? ` · Expires ${new Date(previewDocument.expiresAt).toLocaleString()}`
                                : ""}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <a
                              href={previewDocument.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center rounded-lg border border-[#00366c] px-3 py-2 text-xs font-semibold text-[#00366c] hover:bg-[#d5e3ff]"
                            >
                              Open separately
                            </a>
                            <button
                              type="button"
                              onClick={() => setPreviewDocument(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#c2c6d2] px-3 py-2 text-xs font-semibold text-[#424751] hover:bg-[#f2f4f7]"
                            >
                              <X className="h-4 w-4" />
                              Close preview
                            </button>
                          </div>
                        </div>

                        <div className="min-h-64 bg-[#f7f9fc] p-3 sm:p-5">
                          {previewDocument.mimeType?.toLowerCase() === "application/pdf" ||
                          previewDocument.name.toLowerCase().endsWith(".pdf") ? (
                            <iframe
                              key={previewDocument.id}
                              title={`Preview of ${previewDocument.name}`}
                              src={previewDocument.url}
                              className="h-[70vh] min-h-96 w-full rounded-lg border border-[#c2c6d2] bg-white"
                            />
                          ) : previewDocument.mimeType?.toLowerCase().startsWith("image/") ||
                            /\.(jpe?g|png|webp|gif|bmp)$/i.test(previewDocument.name) ? (
                            <img
                              key={previewDocument.id}
                              src={previewDocument.url}
                              alt={previewDocument.name}
                              className="mx-auto max-h-[70vh] max-w-full rounded-lg object-contain"
                            />
                          ) : (
                            <div className="flex min-h-64 flex-col items-center justify-center text-center">
                              <FileText className="h-12 w-12 text-[#737782]" />
                              <p className="mt-3 text-sm font-semibold text-[#191c1e]">
                                Inline preview is unavailable for this file type.
                              </p>
                              <p className="mt-1 text-xs text-[#424751]">
                                Use “Open separately” to view the document.
                              </p>
                            </div>
                          )}
                        </div>
                      </section>
                    )}
</article>
                </div>

                <div className="border-t border-[#c2c6d2] bg-white p-5 md:p-6">
                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
                    <button
                      type="button"
                      disabled={actionLoading || !selectedApplication.selfieViewable}
                      onClick={() =>
                        void handleVerificationAction("reject")
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#ba1a1a]/20 bg-[#ffdad6]/50 px-5 py-3 text-sm font-bold text-[#ba1a1a] transition hover:bg-[#ffdad6] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <X className="h-5 w-5" />
                      Reject
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() =>
                        setActionMessage(
                          "Request More Info requires a backend endpoint that is not present in the supplied API list.",
                        )
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#d5e3ff] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <AlertCircle className="h-5 w-5" />
                      Request More Info
                    </button>

                    <button
                      type="button"
                      disabled={actionLoading || !selectedApplication.selfieViewable}
                      onClick={() =>
                        void handleVerificationAction("approve")
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionLoading ? (
                        <Clock3 className="h-5 w-5 animate-pulse" />
                      ) : (
                        <Check className="h-5 w-5" />
                      )}
                      {actionLoading
                        ? "Processing..."
                        : "Approve Application"}
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <section className="flex min-h-[500px] items-center justify-center rounded-2xl border border-[#c2c6d2] bg-white p-8 shadow-sm xl:col-span-8">
                <div className="max-w-md text-center">
                  <FileCheck2 className="mx-auto h-12 w-12 text-[#737782]" />
                  <h2 className="mt-4 text-xl font-bold text-[#191c1e]">
                    No pending verifications
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#737782]">
                    There are currently no verification documents waiting for
                    admin review.
                  </p>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
