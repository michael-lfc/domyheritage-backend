import {
  ArrowBack,
  Check,
  Engineering,
  NotificationsNone,
  Star,
} from "@mui/icons-material";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  image_url?: string;
  secure_url?: string;
  public_id?: string;
}

interface PropertyData {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  property_description?: string;
  images?: PropertyImage[] | Record<string, unknown>[];
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  created_at?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    name?: string;
  };
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface DocumentItem {
  id: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
}

interface DocumentResponse {
  success?: boolean;
  data?: {
    property_id?: string;
    property_title?: string;
    data?: DocumentItem[];
    total?: number;
  };
}

interface PropertyResponse {
  success?: boolean;
  data?: PropertyData;
}

const fallbackMilestones = [
  {
    title: "Planning & Approvals",
    status: "pending",
    description: "Construction milestone information is not available from the API yet.",
  },
  {
    title: "Foundation & Piling",
    status: "pending",
    description: "Construction milestone information is not available from the API yet.",
  },
  {
    title: "Structural Framework",
    status: "pending",
    description: "Construction milestone information is not available from the API yet.",
  },
  {
    title: "Internal Finishing",
    status: "pending",
    description: "Construction milestone information is not available from the API yet.",
  },
];

const getImageUrl = (image: PropertyImage | Record<string, unknown>) => {
  if (!image || typeof image !== "object") return "";

  const candidate = image as PropertyImage & {
    src?: string;
    path?: string;
  };

  return (
    candidate.url ||
    candidate.image_url ||
    candidate.secure_url ||
    candidate.src ||
    candidate.path ||
    ""
  );
};

const formatDate = (value?: string) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatRelativeDate = (value?: string) => {
  if (!value) return "Recently";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  const difference = Date.now() - date.getTime();
  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return formatDate(value);
};

export default function ConstructionTracking() {
  const navigate = useNavigate();

  const params = useParams<{
    propertyId?: string;
    id?: string;
  }>();

  const propertyId =
    params.propertyId ||
    params.id ||
    new URLSearchParams(window.location.search).get("propertyId") ||
    "";

  const [property, setProperty] = useState<PropertyData | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadConstructionData = async () => {
      if (!propertyId) {
        if (mounted) {
          setError(
            "No property ID was provided. Open Construction Tracking from a property with a valid property ID.",
          );
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError("");

      try {
        const [propertyResponse, notificationResponse, documentResponse] =
          await Promise.allSettled([
            api<PropertyResponse>(`/property/${propertyId}`),
            api<NotificationItem[]>("/notification/my-notifications"),
            api<DocumentResponse>(
              `/document-vault/property/${propertyId}`,
            ),
          ]);

        if (!mounted) return;

        if (propertyResponse.status === "fulfilled") {
          const response = propertyResponse.value;

          if (response?.data) {
            setProperty(response.data);
          } else {
            setProperty(null);
            setError("Property information could not be loaded.");
          }
        } else {
          setProperty(null);
          setError(
            propertyResponse.reason instanceof Error
              ? propertyResponse.reason.message
              : "Unable to load property information.",
          );
        }

        if (notificationResponse.status === "fulfilled") {
          const response = notificationResponse.value;

          if (Array.isArray(response)) {
            setNotifications(response);
          }
        }

        if (documentResponse.status === "fulfilled") {
          const response = documentResponse.value;

          if (Array.isArray(response?.data?.data)) {
            setDocuments(response.data.data);
          }
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadConstructionData();

    return () => {
      mounted = false;
    };
  }, [propertyId]);

  const gallery = useMemo(() => {
    const images = property?.images || [];

    return images
      .map((image, index) => {
        const imageUrl = getImageUrl(image);

        if (!imageUrl) return null;

        return {
          id: `${property?.id || "property"}-${index}`,
          title: `Property Progress ${index + 1}`,
          image: imageUrl,
        };
      })
      .filter(
        (
          item,
        ): item is {
          id: string;
          title: string;
          image: string;
        } => Boolean(item),
      );
  }, [property]);

  const recentUpdates = useMemo(() => {
    return notifications
      .filter(
        (notification) =>
          notification.message ||
          notification.title,
      )
      .sort((a, b) => {
        const first = new Date(
          a.created_at || a.updated_at || 0,
        ).getTime();

        const second = new Date(
          b.created_at || b.updated_at || 0,
        ).getTime();

        return second - first;
      })
      .slice(0, 5);
  }, [notifications]);

  const milestones = fallbackMilestones;

  const location = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const projectTitle =
    property?.property_title || "Construction Project";

  const projectStatus =
    property?.status ||
    property?.availability_status ||
    "Active";

  const managerName =
    property?.user?.name ||
    [property?.user?.first_name, property?.user?.last_name]
      .filter(Boolean)
      .join(" ") ||
    "Property Manager";

  const verifiedDocuments = documents.filter(
    (document) => document.is_verified,
  ).length;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#c2c6d2]/60 bg-[#f7f9fc]/90 px-5 backdrop-blur-md md:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#e6e8eb] active:scale-95"
          >
            <ArrowBack />
          </button>

          <h1 className="text-xl font-bold tracking-tight text-[#00366c]">
            DomyHeritage
          </h1>
        </div>

        <button
          type="button"
          onClick={() => navigate("/notifications")}
          aria-label="Notifications"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#00366c] transition hover:bg-[#e6e8eb] active:scale-95"
        >
          <NotificationsNone />
        </button>
      </header>

      <main className="mx-auto w-full max-w-[1280px] space-y-6 px-5 pb-10 pt-5 md:px-8 md:pt-8">
        {/* Project Header */}
        <section className="space-y-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-[#424751]">
                Project ID: {propertyId || "Unavailable"}
              </span>

              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#191c1e] md:text-3xl">
                {loading ? "Loading project..." : projectTitle}
              </h2>
            </div>

            <div className="inline-flex w-fit items-center gap-1 rounded-full bg-[#ffc641] px-4 py-1.5 text-sm font-semibold capitalize text-[#715300]">
              <Star className="!h-4 !w-4" />
              {projectStatus}
            </div>
          </div>

          <p className="text-sm text-[#424751] md:text-base">
            {location || "Property location unavailable"}
          </p>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </section>

        {/* Progress Bento */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <svg
                className="h-32 w-32 -rotate-90"
                viewBox="0 0 120 120"
                aria-label="Construction progress unavailable"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="transparent"
                  stroke="#e0e3e6"
                  strokeWidth="9"
                />
              </svg>

              <span className="absolute text-center text-sm font-bold text-[#00366c]">
                N/A
              </span>
            </div>

            <p className="mt-2 text-center text-xs font-medium text-[#424751]">
              Overall Completion
            </p>

            <p className="mt-1 text-center text-[11px] text-slate-500">
              Construction progress is not exposed by the provided API.
            </p>
          </div>

          <div className="grid grid-rows-2 gap-4">
            <div className="flex flex-col justify-center rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm">
              <span className="text-xs font-medium text-[#424751]">
                Project Status
              </span>

              <span className="mt-1 text-sm font-semibold capitalize text-[#00366c]">
                {projectStatus}
              </span>
            </div>

            <div className="flex flex-col justify-center rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm">
              <span className="text-xs font-medium text-[#424751]">
                Verified Documents
              </span>

              <span className="mt-1 text-sm font-semibold text-[#00366c]">
                {verifiedDocuments} / {documents.length}
              </span>
            </div>
          </div>
        </section>

        {/* Milestones */}
        <section className="rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm md:p-6">
          <h3 className="mb-6 text-sm font-semibold text-[#191c1e] md:text-base">
            Construction Milestones
          </h3>

          <div className="relative space-y-7 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-px before:bg-[#e0e3e6]">
            {milestones.map((milestone) => {
              const completed = milestone.status === "completed";
              const active = milestone.status === "active";

              return (
                <div
                  key={milestone.title}
                  className="relative flex items-start gap-4"
                >
                  <div
                    className={[
                      "z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                      completed
                        ? "bg-[#00366c] text-white"
                        : active
                          ? "border-2 border-[#00366c] bg-white"
                          : "border-2 border-[#c2c6d2] bg-[#e6e8eb]",
                    ].join(" ")}
                  >
                    {completed && (
                      <Check className="!h-4 !w-4" />
                    )}

                    {active && (
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#00366c]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4
                      className={[
                        "text-sm font-semibold",
                        completed
                          ? "text-[#424751] line-through"
                          : active
                            ? "text-[#00366c]"
                            : "text-[#424751]/60",
                      ].join(" ")}
                    >
                      {milestone.title}
                    </h4>

                    <p
                      className={[
                        "mt-1 text-xs",
                        active
                          ? "text-[#424751]"
                          : "text-[#424751]/60",
                      ].join(" ")}
                    >
                      {milestone.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Gallery */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#191c1e] md:text-base">
              Site Progress Gallery
            </h3>

            <span className="text-xs font-medium text-slate-500">
              {gallery.length} image
              {gallery.length === 1 ? "" : "s"}
            </span>
          </div>

          {gallery.length > 0 ? (
            <div className="flex snap-x gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {gallery.map((item) => (
                <article
                  key={item.id}
                  className="w-48 shrink-0 snap-start md:w-56"
                >
                  <div className="h-32 overflow-hidden rounded-xl bg-[#e0e3e6] md:h-36">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="h-full w-full object-cover transition duration-300 hover:scale-105"
                    />
                  </div>

                  <p className="mt-2 px-1 text-xs text-[#424751]">
                    {item.title}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-white p-8 text-center text-sm text-slate-500">
              No property images are available.
            </div>
          )}
        </section>

        {/* Engineer / Latest Update */}
        <section className="relative overflow-hidden rounded-[20px] bg-[#0b4d91] p-5 shadow-sm md:p-6">
          <div className="absolute -bottom-8 -right-8 opacity-10">
            <Engineering className="!h-32 !w-32 text-[#99c0ff]" />
          </div>

          <div className="relative z-10">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#99c0ff]/20 bg-[#e6e8eb]">
                <Engineering className="!h-5 !w-5 text-[#00366c]" />
              </div>

              <div>
                <h4 className="text-sm font-semibold text-white">
                  {recentUpdates[0]?.title || managerName}
                </h4>

                <p className="text-xs text-[#b8bece]">
                  {recentUpdates[0]
                    ? formatRelativeDate(
                        recentUpdates[0].created_at ||
                          recentUpdates[0].updated_at,
                      )
                    : "No recent update"}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-white/90 md:text-base">
              {recentUpdates[0]?.message ||
                property?.property_description ||
                "No construction update is currently available from the provided API."}
            </p>
          </div>
        </section>

        {/* Recent Notifications */}
        {recentUpdates.length > 1 && (
          <section className="rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm md:p-6">
            <h3 className="mb-5 text-sm font-semibold text-[#191c1e] md:text-base">
              Recent Updates
            </h3>

            <div className="space-y-4">
              {recentUpdates.slice(1).map((notification) => (
                <div
                  key={notification.id}
                  className="border-l-2 border-[#00366c]/20 pl-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-[#00366c]">
                      {notification.title || "Update"}
                    </p>

                    <span className="shrink-0 text-[11px] text-slate-500">
                      {formatRelativeDate(
                        notification.created_at ||
                          notification.updated_at,
                      )}
                    </span>
                  </div>

                  <p className="mt-1 text-xs leading-5 text-[#424751]">
                    {notification.message}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Documents */}
        {documents.length > 0 && (
          <section className="rounded-[20px] border border-[#c2c6d2]/70 bg-white p-5 shadow-sm md:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#191c1e] md:text-base">
                Property Documents
              </h3>

              <span className="text-xs text-slate-500">
                {documents.length} document
                {documents.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="space-y-3">
              {documents.map((document) => (
                <div
                  key={document.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#191c1e]">
                      {document.document_name || "Property Document"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {document.document_type || "Document"} •{" "}
                      {formatDate(document.created_at)}
                    </p>
                  </div>

                  <div
                    className={[
                      "shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase",
                      document.is_verified
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700",
                    ].join(" ")}
                  >
                    {document.is_verified
                      ? "Verified"
                      : "Pending"}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
