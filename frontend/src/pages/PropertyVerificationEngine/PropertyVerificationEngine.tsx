import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
  Building2,
  BarChart3,
} from "lucide-react";
import { api } from "../../services/api";

type UnknownRecord = Record<string, unknown>;
type PropertyStatus = "approved" | "rejected";
type Tab = "overview" | "properties" | "documents";

interface PropertyRecord {
  id: string;
  title: string;
  city: string;
  state: string;
  status: string;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  price: string;
  propertyType: string;
  category: string;
  description: string;
  bedrooms: string;
  bathrooms: string;
  raw: UnknownRecord;
}

interface DocumentRecord {
  id: string;
  propertyId: string;
  propertyTitle: string;
  name: string;
  type: string;
  status: string;
  reason: string;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
  raw: UnknownRecord;
}

type QueueItem =
  | { kind: "property"; id: string; property: PropertyRecord }
  | { kind: "document"; id: string; document: DocumentRecord };

function asRecord(value: unknown): UnknownRecord | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  return value as UnknownRecord;
}

function readString(record: UnknownRecord, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }

  return "";
}

function unwrapResponse(value: unknown): unknown {
  let current = value;

  for (let depth = 0; depth < 5; depth += 1) {
    const record = asRecord(current);

    if (!record) {
      return current;
    }

    for (const key of [
      "items",
      "results",
      "properties",
      "documents",
      "records",
    ]) {
      if (Array.isArray(record[key])) {
        return record[key];
      }
    }

    if (Array.isArray(record.data)) {
      return record.data;
    }

    if (record.data !== undefined && record.data !== current) {
      current = record.data;
      continue;
    }

    if (record.result !== undefined && record.result !== current) {
      current = record.result;
      continue;
    }

    return current;
  }

  return current;
}

function extractArray(value: unknown): unknown[] {
  const unwrapped = unwrapResponse(value);

  if (Array.isArray(unwrapped)) {
    return unwrapped;
  }

  const record = asRecord(unwrapped);

  if (!record) {
    return [];
  }

  for (const key of [
    "items",
    "results",
    "properties",
    "documents",
    "records",
  ]) {
    if (Array.isArray(record[key])) {
      return record[key] as unknown[];
    }
  }

  return [];
}

function normalizeProperty(value: unknown): PropertyRecord | null {
  const record = asRecord(value);

  if (!record) {
    return null;
  }

  const id = readString(record, "id", "property_id", "propertyId");

  if (!id) {
    return null;
  }

  const owner =
    asRecord(record.user) ??
    asRecord(record.owner) ??
    asRecord(record.landlord) ??
    {};

  const firstName = readString(owner, "first_name", "firstName");
  const lastName = readString(owner, "last_name", "lastName");

  return {
    id,
    title:
      readString(
        record,
        "property_title",
        "property_name",
        "title",
        "name",
      ) || "Untitled property",
    city: readString(record, "city", "location_city"),
    state: readString(record, "state", "state_name"),
    status: (() => {
      const approvalStatus = readString(
        record,
        "approval_status",
        "approvalStatus",
        "verification_status",
        "verificationStatus",
      );

      if (approvalStatus) {
        return approvalStatus;
      }

      if (
        record.is_approved === true ||
        record.isApproved === true ||
        record.approved === true
      ) {
        return "approved";
      }

      // Do not mistake availability or listing status for approval status.
      const generalStatus = readString(record, "status").toLowerCase();

      if (
        ["approved", "verified", "rejected", "revoked", "pending"].includes(
          generalStatus,
        )
      ) {
        return generalStatus;
      }

      return "unknown";
    })(),
    createdAt: readString(
      record,
      "created_at",
      "createdAt",
      "submitted_at",
    ),
    ownerName:
      [firstName, lastName].filter(Boolean).join(" ") ||
      readString(record, "owner_name", "ownerName", "landlord_name") ||
      "Owner not provided",
    ownerEmail:
      readString(owner, "email") ||
      readString(record, "owner_email", "ownerEmail", "email"),
    price: readString(
      record,
      "price",
      "amount",
      "property_price",
      "rental_price",
    ),
    propertyType: readString(
      record,
      "property_type",
      "propertyType",
      "type",
    ),
    category: readString(
      record,
      "category",
      "property_category",
      "listing_type",
    ),
    description: readString(record, "description"),
    bedrooms: readString(
      record,
      "bedrooms",
      "bedroom",
      "number_of_bedrooms",
    ),
    bathrooms: readString(
      record,
      "bathrooms",
      "bathroom",
      "number_of_bathrooms",
    ),
    raw: record,
  };
}

function normalizeDocument(value: unknown): DocumentRecord | null {
  const record = asRecord(value);

  if (!record) {
    return null;
  }

  const id = readString(record, "id", "document_id", "documentId");

  if (!id) {
    return null;
  }

  const property =
    asRecord(record.property) ??
    asRecord(record.related_property) ??
    asRecord(record.relatedProperty);

  const owner =
    asRecord(record.user) ??
    asRecord(record.owner) ??
    asRecord(record.uploaded_by_user) ??
    {};

  const firstName = readString(owner, "first_name", "firstName");
  const lastName = readString(owner, "last_name", "lastName");

  return {
    id,
    propertyId:
      readString(record, "property_id", "propertyId") ||
      (property ? readString(property, "id", "property_id") : ""),
    propertyTitle:
      (property
        ? readString(
            property,
            "property_title",
            "property_name",
            "title",
            "name",
          )
        : "") ||
      readString(record, "property_title", "propertyTitle"),
    name:
      readString(
        record,
        "document_name",
        "name",
        "file_name",
        "filename",
        "original_filename",
      ) || "Untitled document",
    type: readString(
      record,
      "document_type",
      "type",
      "mime_type",
      "mimeType",
    ),
    status: readString(record, "status") || "unknown",
    reason: readString(
      record,
      "status_reason",
      "rejection_reason",
      "reason",
    ),
    createdAt: readString(
      record,
      "created_at",
      "createdAt",
      "uploaded_at",
      "uploadedAt",
    ),
    ownerName:
      [firstName, lastName].filter(Boolean).join(" ") ||
      readString(record, "owner_name", "ownerName", "user_name") ||
      "Owner not provided",
    ownerEmail:
      readString(owner, "email") ||
      readString(record, "owner_email", "user_email", "email"),
    raw: record,
  };
}

function formatDate(value: string): string {
  if (!value) {
    return "Not provided by API";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(status: string): string {
  if (!status || status === "unknown") {
    return "Unknown";
  }

  return status
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusClasses(status: string): string {
  switch (status.toLowerCase()) {
    case "approved":
    case "verified":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "rejected":
    case "revoked":
      return "bg-red-50 text-red-700 ring-red-200";
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
}

function isPending(status: string): boolean {
  return status.toLowerCase() === "pending";
}

function isApproved(status: string): boolean {
  return ["approved", "verified"].includes(status.toLowerCase());
}


function formatMoney(value: string): string {
  if (!value) {
    return "Not provided by API";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return value;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(amount);
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 break-words text-sm text-slate-700">
        {value || "Not provided by API"}
      </p>
    </div>
  );
}

export default function PropertyVerificationEngine() {
  const navigate = useNavigate();

  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [propertySearch, setPropertySearch] = useState("");
  const [documentSearch, setDocumentSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejectingDocumentId, setRejectingDocumentId] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }

    setError("");
    setNotice("");

    // Fetch all available property records, not only pending properties.
    // Pagination continues until the API returns a page smaller than the limit.
    const propertyPromise = (async (): Promise<unknown[]> => {
      const limit = 50;

      const pendingProperties = new Map<string, unknown>();
      const allProperties = new Map<string, unknown>();

      const fetchPages = async (
        endpoint: string,
        destination: Map<string, unknown>,
      ): Promise<void> => {
        for (let page = 1; page <= 500; page += 1) {
          const response = await api<unknown>(
            `${endpoint}?page=${page}&limit=${limit}&order=desc`,
          );

          const pageProperties = extractArray(response);

          for (const value of pageProperties) {
            const record = asRecord(value);

            if (!record) {
              continue;
            }

            const id = readString(
              record,
              "id",
              "property_id",
              "propertyId",
            );

            if (id) {
              destination.set(id, value);
            }
          }

          if (pageProperties.length < limit) {
            break;
          }
        }
      };

      await fetchPages(
        "/admin/fetch-pending-properties",
        pendingProperties,
      );

      await fetchPages(
        "/property/fetch-property",
        allProperties,
      );

      // Pending-property records contain the authoritative review status.
      // Merge them over general records so their latest status is not ignored.
      for (const [id, record] of pendingProperties) {
        const existingRecord = asRecord(allProperties.get(id));
        const pendingRecord = asRecord(record);

        if (existingRecord && pendingRecord) {
          allProperties.set(id, {
            ...existingRecord,
            ...pendingRecord,
          });
        } else {
          allProperties.set(id, record);
        }
      }

      return Array.from(allProperties.values());
    })();

    // Documents remain a separate collection with their own document IDs.
    const results = await Promise.allSettled([
      propertyPromise,
      api<unknown>("/document-vault/admin/all"),
    ]);

    const propertyResult = results[0];
    const documentResult = results[1];

    if (propertyResult.status === "fulfilled") {
      setProperties(
        extractArray(propertyResult.value)
          .map(normalizeProperty)
          .filter((item): item is PropertyRecord => item !== null),
      );
    } else {
      setProperties([]);
    }

    if (documentResult.status === "fulfilled") {
      setDocuments(
        extractArray(documentResult.value)
          .map(normalizeDocument)
          .filter((item): item is DocumentRecord => item !== null),
      );
    } else {
      setDocuments([]);
    }

    const failed: string[] = [];

    if (propertyResult.status === "rejected") {
      failed.push("property listings");
    }

    if (documentResult.status === "rejected") {
      failed.push("document records");
    }

    if (failed.length === 2) {
      setError(
        "Unable to load property listings or document records. Check your login, admin permissions, and API responses.",
      );
    } else if (failed.length === 1) {
      setError(
        `Unable to load ${failed[0]}. The other successfully loaded section remains available.`,
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const propertyStats = useMemo(
    () => ({
      total: properties.length,
      pending: properties.filter((item) => isPending(item.status)).length,
      approved: properties.filter((item) =>
        ["approved"].includes(item.status.toLowerCase()),
      ).length,
      rejected: properties.filter((item) =>
        ["rejected"].includes(item.status.toLowerCase()),
      ).length,
      other: properties.filter(
        (item) =>
          !["pending", "approved", "rejected"].includes(
            item.status.toLowerCase(),
          ),
      ).length,
    }),
    [properties],
  );

  const documentStats = useMemo(
    () => ({
      total: documents.length,
      pending: documents.filter((item) => isPending(item.status)).length,
      verified: documents.filter((item) =>
        ["verified", "approved"].includes(item.status.toLowerCase()),
      ).length,
      rejected: documents.filter((item) =>
        ["rejected", "revoked"].includes(item.status.toLowerCase()),
      ).length,
      other: documents.filter(
        (item) =>
          !["pending", "verified", "approved", "rejected", "revoked"].includes(
            item.status.toLowerCase(),
          ),
      ).length,
    }),
    [documents],
  );

  const overviewStats = useMemo(
    () => ({
      total: propertyStats.total + documentStats.total,
      pending: propertyStats.pending + documentStats.pending,
      approved: propertyStats.approved,
      verified: documentStats.verified,
      rejected: propertyStats.rejected + documentStats.rejected,
      other: propertyStats.other + documentStats.other,
      properties: propertyStats.total,
      documents: documentStats.total,
    }),
    [propertyStats, documentStats],
  );

  const filteredProperties = useMemo(() => {
    const query = propertySearch.trim().toLowerCase();

    if (!query) {
      return properties;
    }

    return properties.filter((property) =>
      [
        property.id,
        property.title,
        property.city,
        property.state,
        property.status,
        property.ownerName,
        property.ownerEmail,
        property.propertyType,
        property.category,
        property.description,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [properties, propertySearch]);

  const filteredDocuments = useMemo(() => {
    const query = documentSearch.trim().toLowerCase();

    if (!query) {
      return documents;
    }

    return documents.filter((document) =>
      [
        document.id,
        document.name,
        document.type,
        document.status,
        document.propertyId,
        document.propertyTitle,
        document.ownerName,
        document.ownerEmail,
        document.reason,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [documents, documentSearch]);

  const queue = useMemo<QueueItem[]>(() => {
    return [
      ...properties.map(
        (property): QueueItem => ({
          kind: "property",
          id: property.id,
          property,
        }),
      ),
      ...documents.map(
        (document): QueueItem => ({
          kind: "document",
          id: document.id,
          document,
        }),
      ),
    ].sort((a, b) => {
      const dateA =
        a.kind === "property"
          ? a.property.createdAt
          : a.document.createdAt;

      const dateB =
        b.kind === "property"
          ? b.property.createdAt
          : b.document.createdAt;

      return (Date.parse(dateB) || 0) - (Date.parse(dateA) || 0);
    });
  }, [properties, documents]);

  const updatePropertyStatus = async (
    property: PropertyRecord,
    nextStatus: PropertyStatus,
  ) => {
    const action = nextStatus === "approved" ? "approve" : "reject";

    if (
      !window.confirm(
        `Are you sure you want to ${action} "${property.title}"?`,
      )
    ) {
      return;
    }

    const key = `property:${property.id}`;
    setBusyKey(key);
    setError("");
    setNotice("");

    try {
      const response = await api<unknown>("/admin/update-property-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: property.id,
          status: nextStatus,
        }),
      });

      const responseRecord = asRecord(unwrapResponse(response));
      const returnedProperty = responseRecord
        ? asRecord(responseRecord.property)
        : null;

      const returnedStatus = returnedProperty
        ? readString(
            returnedProperty,
            "approval_status",
            "approvalStatus",
            "status",
          )
        : responseRecord
          ? readString(
              responseRecord,
              "approval_status",
              "approvalStatus",
              "status",
            )
          : "";

      setProperties((current) =>
        current.map((item) =>
          item.id === property.id
            ? { ...item, status: returnedStatus || nextStatus }
            : item,
        ),
      );

      setNotice(
        (responseRecord ? readString(responseRecord, "message") : "") ||
          `Property ${nextStatus} successfully.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${action} this property. Check your admin access.`,
      );
    } finally {
      setBusyKey("");
    }
  };

  const verifyDocument = async (document: DocumentRecord) => {
    if (
      !window.confirm(
        `Verify "${document.name}"? This will mark the document as verified.`,
      )
    ) {
      return;
    }

    const key = `document:${document.id}`;
    setBusyKey(key);
    setError("");
    setNotice("");

    try {
      const response = await api<unknown>(
        `/document-vault/${encodeURIComponent(document.id)}/verify`,
        { method: "PATCH" },
      );

      const responseRecord = asRecord(unwrapResponse(response));
      const returnedStatus = responseRecord
        ? readString(responseRecord, "status")
        : "";

      setDocuments((current) =>
        current.map((item) =>
          item.id === document.id
            ? { ...item, status: returnedStatus || "verified", reason: "" }
            : item,
        ),
      );

      setNotice(
        (responseRecord ? readString(responseRecord, "message") : "") ||
          "Document verified successfully.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to verify this document. Check your admin access and the document status.",
      );
    } finally {
      setBusyKey("");
    }
  };

  const rejectDocument = async (
    document: DocumentRecord,
    reasonInput: string,
  ) => {
    const reason = reasonInput.trim();

    if (!reason) {
      setError("A rejection reason is required.");
      return;
    }

    const key = `document:${document.id}`;
    setBusyKey(key);
    setError("");
    setNotice("");

    try {
      const response = await api<unknown>(
        `/document-vault/${encodeURIComponent(document.id)}/reject`,
        {
          method: "PATCH",
          body: JSON.stringify({ reason }),
        },
      );

      const responseRecord = asRecord(unwrapResponse(response));
      const returnedStatus = responseRecord
        ? readString(responseRecord, "status")
        : "";

      setDocuments((current) =>
        current.map((item) =>
          item.id === document.id
            ? { ...item, status: returnedStatus || "rejected", reason }
            : item,
        ),
      );

      setRejectingDocumentId("");
      setRejectionReason("");

      setNotice(
        (responseRecord ? readString(responseRecord, "message") : "") ||
          "Document rejected successfully.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reject this document. Check your admin access and the document status.",
      );
    } finally {
      setBusyKey("");
    }
  };

  const deleteProperty = async (property: PropertyRecord) => {
    const confirmed = window.confirm(
      `Delete property "${property.title}"?\n\n` +
        `Owner: ${property.ownerName}\n` +
        `Property ID: ${property.id}\n` +
        `Status: ${formatStatus(property.status)}\n\n` +
        "This action may permanently remove the property and cannot be undone.",
    );

    if (!confirmed) {
      return;
    }

    const key = `property:${property.id}`;
    setBusyKey(key);
    setError("");
    setNotice("");

    try {
      const response = await api<unknown>(
        `/property/delete/${encodeURIComponent(property.id)}`,
        { method: "DELETE" },
      );

      const responseRecord = asRecord(unwrapResponse(response));

      setProperties((current) =>
        current.filter((item) => item.id !== property.id),
      );

      setNotice(
        (responseRecord ? readString(responseRecord, "message") : "") ||
          `Property "${property.title}" deleted successfully.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to delete "${property.title}". Check your admin permissions.`,
      );
    } finally {
      setBusyKey("");
    }
  };

  const deleteDocument = async (document: DocumentRecord) => {
    const confirmed = window.confirm(
      `Delete document "${document.name}"?\n\n` +
        `Owner: ${document.ownerName}\n` +
        `Document ID: ${document.id}\n` +
        `Status: ${formatStatus(document.status)}\n\n` +
        (isApproved(document.status)
          ? "This document is verified. The backend currently prohibits deleting verified documents. You may need to revoke it first.\n\n"
          : "") +
        "Continue with the deletion request?",
    );

    if (!confirmed) {
      return;
    }

    const key = `document:${document.id}`;
    setBusyKey(key);
    setError("");
    setNotice("");

    try {
      const response = await api<unknown>(
        `/document-vault/${encodeURIComponent(document.id)}`,
        { method: "DELETE" },
      );

      const responseRecord = asRecord(unwrapResponse(response));

      setDocuments((current) =>
        current.filter((item) => item.id !== document.id),
      );

      setNotice(
        (responseRecord ? readString(responseRecord, "message") : "") ||
          `Document "${document.name}" deleted successfully.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isApproved(document.status)
            ? "The backend may prohibit deletion of verified documents. Revoke the document first if required."
            : "Unable to delete this document. Check your admin permissions.",
      );
    } finally {
      setBusyKey("");
    }
  };

  const openProperty = (propertyId: string) => {
    navigate(
      `/admin/property-verification/${encodeURIComponent(propertyId)}`,
    );
  };

  const renderStatus = (status: string) => (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(status)}`}
    >
      {formatStatus(status)}
    </span>
  );

  const renderProperty = (property: PropertyRecord) => {
    const key = `property:${property.id}`;
    const busy = busyKey === key;
    const canReview = isPending(property.status);

    return (
      <article
        key={property.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
              <Building2 size={22} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words font-semibold text-slate-900">
                  {property.title}
                </h3>
                {renderStatus(property.status)}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Detail label="Property ID" value={property.id} />
                <Detail label="Owner" value={property.ownerName} />
                <Detail label="Owner email" value={property.ownerEmail} />
                <Detail
                  label="Location"
                  value={[property.city, property.state]
                    .filter(Boolean)
                    .join(", ")}
                />
                <Detail label="Property type" value={property.propertyType} />
                <Detail label="Category" value={property.category} />
                <Detail label="Price" value={formatMoney(property.price)} />
                <Detail label="Bedrooms" value={property.bedrooms} />
                <Detail label="Bathrooms" value={property.bathrooms} />
                <Detail
                  label="Submitted"
                  value={formatDate(property.createdAt)}
                />
              </div>

              {property.description && (
                <div className="mt-4 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                    {property.description}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:max-w-xs lg:justify-end">
            <button
              type="button"
              onClick={() => openProperty(property.id)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              View details
            </button>

            {canReview && (
              <>
                <button
                  type="button"
                  onClick={() => void updatePropertyStatus(property, "approved")}
                  disabled={Boolean(busyKey)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  Approve
                </button>

                <button
                  type="button"
                  onClick={() => void updatePropertyStatus(property, "rejected")}
                  disabled={Boolean(busyKey)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircle size={15} />
                  Reject
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void deleteProperty(property)}
              disabled={Boolean(busyKey)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              title="Delete this property"
            >
              {busy ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Trash2 size={15} />
              )}
              {busy ? "Processing..." : "Delete"}
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderDocument = (document: DocumentRecord) => {
    const key = `document:${document.id}`;
    const busy = busyKey === key;
    const canReview = isPending(document.status);

    return (
      <article
        key={document.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
              <FileText size={22} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words font-semibold text-slate-900">
                  {document.name}
                </h3>
                {renderStatus(document.status)}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Detail label="Document ID" value={document.id} />
                <Detail label="Document type" value={document.type} />
                <Detail label="Owner" value={document.ownerName} />
                <Detail label="Owner email" value={document.ownerEmail} />
                <Detail
                  label="Related property"
                  value={document.propertyTitle}
                />
                <Detail label="Property ID" value={document.propertyId} />
                <Detail
                  label="Submitted"
                  value={formatDate(document.createdAt)}
                />
              </div>

              {document.reason && (
                <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-red-600">
                    Status reason
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-red-800">
                    {document.reason}
                  </p>
                </div>
              )}

              {isApproved(document.status) && (
                <p className="mt-3 text-xs text-amber-700">
                  Verified documents cannot currently be deleted by this
                  backend endpoint. Revoke first if deletion is necessary.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:max-w-xs lg:justify-end">
            {canReview && (
              <>
                <button
                  type="button"
                  onClick={() => void verifyDocument(document)}
                  disabled={Boolean(busyKey)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  Verify
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRejectingDocumentId(document.id);
                    setRejectionReason("");
                    setError("");
                    setNotice("");
                  }}
                  disabled={Boolean(busyKey)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircle size={15} />
                  Reject
                </button>
              </>
            )}

            {document.propertyId && (
              <button
                type="button"
                onClick={() => openProperty(document.propertyId)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                View property
              </button>
            )}

            <button
              type="button"
              onClick={() => void deleteDocument(document)}
              disabled={Boolean(busyKey)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              title="Request deletion of this document"
            >
              {busy ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Trash2 size={15} />
              )}
              {busy ? "Processing..." : "Delete"}
            </button>
          </div>
        </div>

        {rejectingDocumentId === document.id && (
          <form
            className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void rejectDocument(document, rejectionReason);
            }}
          >
            <label
              htmlFor={`rejection-reason-${document.id}`}
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              Rejection reason <span className="text-red-600">*</span>
            </label>

            <textarea
              id={`rejection-reason-${document.id}`}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Explain why this document is being rejected..."
              rows={3}
              required
              disabled={Boolean(busyKey)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100 disabled:bg-slate-100"
            />

            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectingDocumentId("");
                  setRejectionReason("");
                }}
                disabled={Boolean(busyKey)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={Boolean(busyKey) || !rejectionReason.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <XCircle size={15} />
                )}
                Confirm rejection
              </button>
            </div>
          </form>
        )}
      </article>
    );
  };

  const renderEmptyState = (title: string, description: string) => (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <FileText size={28} className="text-slate-400" />
      <h3 className="mt-3 font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50"
              aria-label="Go back"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-900 text-white">
              <ShieldCheck size={23} />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
                Property &amp; Document Verification
              </h1>
              <p className="text-xs text-slate-500 sm:text-sm">
                Admin review, verification, and record management
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading || Boolean(busyKey)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              className="rounded p-1 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="rounded p-1 hover:bg-emerald-100"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-500">
                Total Records
              </p>
              <BarChart3 size={21} className="text-blue-800" />
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums">
              {loading ? "—" : overviewStats.total}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {overviewStats.properties} properties · {overviewStats.documents} documents
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-500">
                Pending Reviews
              </p>
              <Clock size={21} className="text-amber-700" />
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums">
              {loading ? "—" : overviewStats.pending}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Properties and documents awaiting review
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-500">
                Approved Properties
              </p>
              <Building2 size={21} className="text-emerald-700" />
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums">
              {loading ? "—" : overviewStats.approved}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Approved property listings only
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-500">
                Verified Documents
              </p>
              <FileCheck size={21} className="text-emerald-700" />
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums">
              {loading ? "—" : overviewStats.verified}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Verified documents only
            </p>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 p-4 sm:p-5">
            {(
              [
                ["overview", "Overview"],
                ["properties", "Properties"],
                ["documents", "Documents"],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === tab
                    ? "bg-blue-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {label}
                {tab === "properties" && ` (${properties.length})`}
                {tab === "documents" && ` (${documents.length})`}
                {tab === "overview" && ` (${overviewStats.total})`}
              </button>
            ))}
          </div>

          {activeTab === "overview" && (
            <div className="space-y-6 p-4 sm:p-6">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 size={20} className="text-blue-800" />
                  <h2 className="text-lg font-bold">Verification analysis</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Combined record totals with independent property and document
                  verification statistics.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                  <div className="flex items-center gap-2">
                    <Building2 size={19} className="text-blue-800" />
                    <h3 className="font-semibold">Property status breakdown</h3>
                  </div>

                  <div className="mt-5 space-y-4">
                    {[
                      {
                        label: "Pending",
                        count: propertyStats.pending,
                        color: "bg-amber-500",
                      },
                      {
                        label: "Approved",
                        count: propertyStats.approved,
                        color: "bg-emerald-600",
                      },
                      {
                        label: "Rejected",
                        count: propertyStats.rejected,
                        color: "bg-red-600",
                      },
                      {
                        label: "Other / unknown status",
                        count: propertyStats.other,
                        color: "bg-slate-500",
                      },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                          <span className="text-slate-600">{item.label}</span>
                          <span className="font-semibold tabular-nums">
                            {loading ? "—" : item.count}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{
                              width: `${
                                propertyStats.total
                                  ? (item.count / propertyStats.total) * 100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-4 text-xs text-slate-400">
                    Denominator: {loading ? "loading" : propertyStats.total}{" "}
                    loaded property records.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                  <div className="flex items-center gap-2">
                    <FileCheck size={19} className="text-amber-700" />
                    <h3 className="font-semibold">Document status breakdown</h3>
                  </div>

                  <div className="mt-5 space-y-4">
                    {[
                      {
                        label: "Pending",
                        count: documentStats.pending,
                        color: "bg-amber-500",
                      },
                      {
                        label: "Verified",
                        count: documentStats.verified,
                        color: "bg-emerald-600",
                      },
                      {
                        label: "Rejected / revoked",
                        count: documentStats.rejected,
                        color: "bg-red-600",
                      },
                      {
                        label: "Other / unknown status",
                        count: documentStats.other,
                        color: "bg-slate-500",
                      },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                          <span className="text-slate-600">{item.label}</span>
                          <span className="font-semibold tabular-nums">
                            {loading ? "—" : item.count}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{
                              width: `${
                                documentStats.total
                                  ? (item.count / documentStats.total) * 100
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-4 text-xs text-slate-400">
                    Denominator: {loading ? "loading" : documentStats.total}{" "}
                    loaded document records.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <h3 className="font-semibold text-slate-900">
                  Data accuracy notes
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
                  <li>
                    Total Records is the sum of the separately loaded property
                    and document records.
                  </li>
                  <li>
                    Property approval and document verification are counted
                    independently. Verifying a document does not approve its
                    related property.
                  </li>
                  <li>
                    Property requests currently use page 1 with a limit of 50.
                    Additional property pages are not included unless the API
                    returns them in that response.
                  </li>
                  <li>
                    These figures represent loaded API records, not guaranteed
                    database-wide totals.
                  </li>
                  <li>
                    Missing prices, owner details, locations, and timestamps
                    are displayed as unavailable rather than invented.
                  </li>
                </ul>
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">All loaded records</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {overviewStats.properties} properties and{" "}
                      {overviewStats.documents} documents, sorted by submission
                      date. Document records retain their own Document IDs.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("properties")}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-slate-50"
                    >
                      Manage properties
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("documents")}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-slate-50"
                    >
                      Manage documents
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
                    <LoaderCircle size={20} className="animate-spin" />
                    Loading API records...
                  </div>
                ) : queue.length === 0 ? (
                  renderEmptyState(
                    "No records loaded",
                    "No property or document records were returned. Check the API response or refresh.",
                  )
                ) : (
                  <div className="space-y-3">
                    {queue.map((item) => (
                      <div
                        key={`${item.kind}:${item.id}`}
                        className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          {item.kind === "property" ? (
                            <Building2
                              size={19}
                              className="mt-0.5 shrink-0 text-blue-800"
                            />
                          ) : (
                            <FileText
                              size={19}
                              className="mt-0.5 shrink-0 text-amber-700"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold text-slate-900">
                              {item.kind === "property"
                                ? item.property.title
                                : item.document.name}
                            </p>
                            <p className="mt-1 break-all text-xs text-slate-500">
                              {item.kind === "property"
                                ? `Property ID: ${item.property.id}`
                                : `Document ID: ${item.document.id}`}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {item.kind === "property"
                                ? `Owner: ${item.property.ownerName}`
                                : `Owner: ${item.document.ownerName}`}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {item.kind === "property"
                                ? `Property listing · ${formatDate(item.property.createdAt)}`
                                : `Document record · ${formatDate(item.document.createdAt)}`}
                            </p>
                            {item.kind === "document" && (
                              <p className="mt-1 break-words text-xs text-slate-500">
                                Related property:{" "}
                                {item.document.propertyTitle ||
                                  "Not provided by API"}
                                {item.document.propertyId
                                  ? ` · ${item.document.propertyId}`
                                  : ""}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {renderStatus(
                            item.kind === "property"
                              ? item.property.status
                              : item.document.status,
                          )}
                          {item.kind === "document" &&
                            item.document.propertyId && (
                              <button
                                type="button"
                                onClick={() =>
                                  openProperty(item.document.propertyId)
                                }
                                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                View property
                              </button>
                            )}
                          {item.kind === "property" && (
                            <button
                              type="button"
                              onClick={() => openProperty(item.property.id)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              View details
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs text-slate-400">
                  Showing {queue.length} of {overviewStats.total} loaded
                  records. Property and document IDs are kept separate.
                </p>
              </div>
            </div>
          )}

          {activeTab === "properties" && (
            <div className="space-y-5 p-4 sm:p-6">
              <div>
                <h2 className="text-lg font-bold">Property management</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Property listings only. Review listing details, approve or
                  reject pending listings, and request deletion independently
                  of document records.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Total loaded", propertyStats.total],
                  ["Pending", propertyStats.pending],
                  ["Approved", propertyStats.approved],
                  ["Rejected", propertyStats.rejected],
                ].map(([label, count]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">
                      {loading ? "—" : count}
                    </p>
                  </div>
                ))}
              </div>

              <label className="relative block">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={propertySearch}
                  onChange={(event) => setPropertySearch(event.target.value)}
                  placeholder="Search properties, owners, location, IDs..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                />
              </label>

              {loading ? (
                <div className="flex min-h-48 items-center justify-center gap-3 text-slate-500">
                  <LoaderCircle
                    size={25}
                    className="animate-spin text-blue-800"
                  />
                  Loading property records...
                </div>
              ) : filteredProperties.length === 0 ? (
                renderEmptyState(
                  "No properties found",
                  propertySearch
                    ? "Try a different search term."
                    : "The property endpoint returned no usable property records.",
                )
              ) : (
                <div className="space-y-4">
                  {filteredProperties.map(renderProperty)}
                </div>
              )}

              <p className="text-xs text-slate-400">
                Showing {filteredProperties.length} of {properties.length}{" "}
                loaded property records. This is not necessarily the full
                database total.
              </p>
            </div>
          )}

          {activeTab === "documents" && (
            <div className="space-y-5 p-4 sm:p-6">
              <div>
                <h2 className="text-lg font-bold">Document management</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Document records only. Review each Document ID, verify or
                  reject pending documents, and open the related property using
                  the View property action. The backend retains its restriction
                  on deleting verified documents.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Total loaded", documentStats.total],
                  ["Pending", documentStats.pending],
                  ["Verified", documentStats.verified],
                  ["Rejected / revoked", documentStats.rejected],
                ].map(([label, count]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">
                      {loading ? "—" : count}
                    </p>
                  </div>
                ))}
              </div>

              <label className="relative block">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={documentSearch}
                  onChange={(event) => setDocumentSearch(event.target.value)}
                  placeholder="Search documents, owners, status, property IDs..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                />
              </label>

              {loading ? (
                <div className="flex min-h-48 items-center justify-center gap-3 text-slate-500">
                  <LoaderCircle
                    size={25}
                    className="animate-spin text-blue-800"
                  />
                  Loading document records...
                </div>
              ) : filteredDocuments.length === 0 ? (
                renderEmptyState(
                  "No documents found",
                  documentSearch
                    ? "Try a different search term."
                    : "The document endpoint returned no usable document records.",
                )
              ) : (
                <div className="space-y-4">
                  {filteredDocuments.map(renderDocument)}
                </div>
              )}

              <p className="text-xs text-slate-400">
                Showing {filteredDocuments.length} of {documents.length} loaded
                document records. A complete database total is only available
                if the API returns all records or supplies pagination metadata.
              </p>
            </div>
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Total records: {overviewStats.total} · Properties:{" "}
            {properties.length} · Documents: {documents.length}
          </span>
          <span>
            Figures reflect the last successful API load and local actions.
          </span>
        </footer>
      </main>
    </div>
  );
}
