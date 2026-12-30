import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  LoaderCircle,
  MapPin,
  Maximize,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { api } from "../../services/api";
import { deleteProperty } from "../ManageListing/services/manageListingApi";

type DataRecord = Record<string, unknown>;

type PropertyDocument = {
  id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  status?: string;
  verification_status?: string;
  is_verified?: boolean;
  created_at?: string;
  property_id?: string;
  user_id?: string;
};

type PropertyImage = {
  id?: string;
  url?: string;
  image_url?: string;
  is_primary?: boolean;
};

type Property = {
  id?: string;
  property_title?: string;
  title?: string;
  description?: string;
  status?: string;
  property_type?: string;
  type?: string;
  price?: number | string;
  currency?: string;
  city?: string;
  state?: string;
  country?: string;
  address?: string;
  location?: string;
  bedrooms?: number | string;
  bathrooms?: number | string;
  toilets?: number | string;
  size?: number | string;
  land_size?: number | string;
  area?: number | string;
  created_at?: string;
  updated_at?: string;
  images?: PropertyImage[] | string[];
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
  };
  owner?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
  };
  [key: string]: unknown;
};

function isRecord(value: unknown): value is DataRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapRecord(value: unknown): DataRecord | null {
  let current: unknown = value;

  for (let index = 0; index < 5; index += 1) {
    if (Array.isArray(current)) {
      current = current[0];
      continue;
    }

    if (!isRecord(current)) return null;

    if ("data" in current && current.data !== undefined) {
      current = current.data;
      continue;
    }

    if ("property" in current && isRecord(current.property)) {
      current = current.property;
      continue;
    }

    if ("result" in current && current.result !== undefined) {
      current = current.result;
      continue;
    }

    return current;
  }

  return isRecord(current) ? current : null;
}

function unwrapArray(value: unknown): DataRecord[] {
  let current: unknown = value;

  for (let index = 0; index < 5; index += 1) {
    if (Array.isArray(current)) {
      return current.filter(isRecord);
    }

    if (!isRecord(current)) return [];

    if ("documents" in current && current.documents !== undefined) {
      current = current.documents;
      continue;
    }

    if ("data" in current && current.data !== undefined) {
      current = current.data;
      continue;
    }

    if ("result" in current && current.result !== undefined) {
      current = current.result;
      continue;
    }

    return [];
  }

  return Array.isArray(current) ? current.filter(isRecord) : [];
}

function asText(value: unknown, fallback = "Not provided"): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return fallback;
}

function formatDate(value?: string): string {
  if (!value) return "Not available";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusClasses(status?: string): string {
  const normalized = (status ?? "").toLowerCase();

  if (normalized === "approved" || normalized === "verified") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }

  if (normalized === "rejected" || normalized === "revoked") {
    return "bg-red-50 text-red-700 ring-red-200";
  }

  return "bg-amber-50 text-amber-800 ring-amber-200";
}

function getImageUrl(image: PropertyImage | string): string {
  if (typeof image === "string") return image;
  return image.url ?? image.image_url ?? "";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "The request failed. Please try again.";
}

export default function PropertyVerificationDetails() {
  const { propertyId = "" } = useParams<{ propertyId: string }>();
  const navigate = useNavigate();

  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<PropertyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState("");
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionLoading, setActionLoading] = useState<
    "approved" | "rejected" | null
  >(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadProperty = useCallback(async () => {
    if (!propertyId) {
      setPageError("A property ID is missing from the URL.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setPageError("");
    setDocumentsError("");

    try {
      const propertyResponse = await api<unknown>(
        `/property/${encodeURIComponent(propertyId)}`,
      );

      const propertyRecord = unwrapRecord(propertyResponse);

      if (!propertyRecord) {
        throw new Error("The property details could not be read from the API response.");
      }

      setProperty(propertyRecord as Property);

      try {
        const documentResponse = await api<unknown>(
          `/document-vault/property/${encodeURIComponent(propertyId)}`,
        );

        setDocuments(unwrapArray(documentResponse) as PropertyDocument[]);
      } catch (error) {
        setDocuments([]);
        setDocumentsError(
          `Property details loaded, but associated documents could not be loaded. ${getErrorMessage(error)}`,
        );
      }
    } catch (error) {
      setProperty(null);
      setPageError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void loadProperty();
  }, [loadProperty]);

  const updatePropertyStatus = async (
    nextStatus: "approved" | "rejected",
  ) => {
    if (!propertyId || actionLoading) return;

    const propertyName =
      property?.property_title ?? property?.title ?? "this property";

    const confirmed = window.confirm(
      nextStatus === "approved"
        ? `Approve "${propertyName}"? This changes the property status to approved.`
        : `Reject "${propertyName}"? This changes the property status to rejected.`,
    );

    if (!confirmed) return;

    setActionLoading(nextStatus);
    setPageError("");
    setNotice("");

    try {
      await api<unknown>("/admin/update-property-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: propertyId,
          status: nextStatus,
        }),
      });

      setProperty((current) =>
        current ? { ...current, status: nextStatus } : current,
      );

      setNotice(
        nextStatus === "approved"
          ? "Property approved successfully."
          : "Property rejected successfully.",
      );
    } catch (error) {
      setPageError(
        `Could not ${nextStatus === "approved" ? "approve" : "reject"} the property. ${getErrorMessage(error)}`,
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteProperty = async () => {
    if (!propertyId || deleteLoading || actionLoading) return;

    const propertyName =
      property?.property_title ?? property?.title ?? "this property";

    const confirmed = window.confirm(
      `Delete "${propertyName}"?\\n\\nThis action cannot be undone. The property will be permanently removed.`,
    );

    if (!confirmed) return;

    setDeleteLoading(true);
    setPageError("");
    setNotice("");

    try {
      await deleteProperty(propertyId);
      navigate("/admin/property-verification", { replace: true });
    } catch (error) {
      setPageError(
        `Could not delete the property. ${getErrorMessage(error)}`,
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const title = property?.property_title ?? property?.title ?? "Property review";
  const propertyStatus = asText(property?.status, "pending");
  const owner = property?.user ?? property?.owner;
  const images = Array.isArray(property?.images) ? property.images : [];
  const location = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .join(", ");

  const currency = asText(property?.currency, "NGN");
  const price =
    typeof property?.price === "number" || typeof property?.price === "string"
      ? `${currency} ${Number.isNaN(Number(property.price)) ? property.price : Number(property.price).toLocaleString()}`
      : "Price not provided";

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-slate-600 shadow-sm">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading property details and associated documents…
        </div>
      </main>
    );
  }

  if (!property) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={() => navigate("/admin/property-verification")}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Property Verification
          </button>
          <h1 className="text-xl font-bold text-slate-900">
            Unable to load property
          </h1>
          <p className="mt-2 text-sm text-red-700">
            {pageError || "The requested property was not returned by the API."}
          </p>
          <button
            type="button"
            onClick={() => void loadProperty()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0b4d91] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#00366c]"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/admin/property-verification")}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Property Verification
          </button>

          <button
            type="button"
            onClick={() => void loadProperty()}
            disabled={Boolean(actionLoading)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh details
          </button>
        </div>

        {pageError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {pageError}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
          >
            {notice}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-start sm:p-7">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0b4d91]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Property verification
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(propertyStatus)}`}
                >
                  {titleCase(propertyStatus)}
                </span>
              </div>

              <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {title}
              </h1>

              <p className="mt-2 flex items-start gap-2 text-sm text-slate-500">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                {location || asText(property?.location, "Location not provided")}
              </p>
              <p className="mt-2 break-all text-xs text-slate-400">
                Property ID: {propertyId}
              </p>
            </div>

            <div className="shrink-0 sm:text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Listed price
              </p>
              <p className="mt-1 text-2xl font-bold text-[#00366c]">{price}</p>
            </div>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {images.slice(0, 6).map((image, index) => {
                const url = getImageUrl(image);
                if (!url) return null;

                return (
                  <a
                    key={
                      typeof image === "string"
                        ? `${image}-${index}`
                        : image.id ?? `${url}-${index}`
                    }
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={url}
                      alt={`${title} image ${index + 1}`}
                      loading="lazy"
                      className="h-52 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                    />
                  </a>
                );
              })}
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Building2 className="h-5 w-5 text-[#0b4d91]" />
                Property information
              </h2>

              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <InfoTile
                  label="Property type"
                  value={asText(property.property_type ?? property.type)}
                />
                <InfoTile
                  label="Bedrooms"
                  value={asText(property.bedrooms)}
                  icon={<BedDouble className="h-4 w-4" />}
                />
                <InfoTile label="Bathrooms" value={asText(property.bathrooms)} />
                <InfoTile label="Toilets" value={asText(property.toilets)} />
                <InfoTile
                  label="Size"
                  value={asText(
                    property.size ?? property.land_size ?? property.area,
                  )}
                  icon={<Maximize className="h-4 w-4" />}
                />
                <InfoTile
                  label="Created"
                  value={formatDate(property.created_at)}
                  icon={<CalendarDays className="h-4 w-4" />}
                />
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="text-sm font-bold text-slate-800">Description</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {asText(property.description, "No description was provided.")}
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <FileText className="h-5 w-5 text-[#0b4d91]" />
                  Associated documents
                </h2>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {documents.length} {documents.length === 1 ? "document" : "documents"}
                </span>
              </div>

              {documentsError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
                >
                  {documentsError}
                </div>
              )}

              {documents.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                  <FileText className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    No associated documents were returned.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Check document access or confirm that documents have been linked to this property.
                  </p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {documents.map((document, index) => {
                    const documentStatus =
                      document.status ??
                      document.verification_status ??
                      (document.is_verified ? "verified" : "pending");
                    const documentUrl = document.document_url;

                    return (
                      <div
                        key={document.id ?? `${document.document_name}-${index}`}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="rounded-xl bg-blue-50 p-2.5 text-[#0b4d91]">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold text-slate-900">
                              {asText(document.document_name, "Untitled document")}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {asText(document.document_type, "Document type unavailable")}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              Added {formatDate(document.created_at)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(String(documentStatus))}`}
                          >
                            {titleCase(String(documentStatus))}
                          </span>
                          {documentUrl && (
                            <a
                              href={documentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sm font-semibold text-[#0b4d91] hover:underline"
                            >
                              Open document
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Owner details</h2>
              <div className="mt-4 space-y-3 text-sm">
                <DetailRow
                  label="Name"
                  value={
                    [owner?.first_name, owner?.last_name]
                      .filter((part): part is string => Boolean(part))
                      .join(" ") || "Not provided"
                  }
                />
                <DetailRow label="Email" value={asText(owner?.email)} />
                <DetailRow label="Phone" value={asText(owner?.phone)} />
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                Property decision
              </h2>
              <p className="mt-2 text-sm leading-5 text-slate-500">
                Review the property information and available documents before making a decision. These actions update the property status, not an individual document's verification status.
              </p>

              {propertyStatus.toLowerCase() === "approved" && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  This property is approved.
                </div>
              )}

              {propertyStatus.toLowerCase() === "rejected" && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
                  <XCircle className="h-4 w-4 shrink-0" />
                  This property is rejected.
                </div>
              )}

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => void updatePropertyStatus("approved")}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {actionLoading === "approved" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <BadgeCheck className="h-4 w-4" />
                  )}
                  {actionLoading === "approved" ? "Approving…" : "Approve property"}
                </button>

                <button
                  type="button"
                  onClick={() => void updatePropertyStatus("rejected")}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {actionLoading === "rejected" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {actionLoading === "rejected" ? "Rejecting…" : "Reject property"}
                </button>
              </div>

              <div className="mt-4 flex items-start gap-2 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                Confirm the property details before changing its status. The backend remains the source of truth.
              </div>
            </section>
          </aside>
        </section>

        <section className="mt-8 rounded-2xl border border-red-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-red-700">
                Delete property
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                Permanently remove this property from DomyHeritage. This action
                cannot be undone.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleDeleteProperty()}
              disabled={deleteLoading || Boolean(actionLoading)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleteLoading ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {deleteLoading ? "Deleting property…" : "Delete Property"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function InfoTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {icon}
        {label}
      </p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 break-words font-medium text-slate-800">{value}</p>
    </div>
  );
}
