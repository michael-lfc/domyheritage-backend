import type {
  AlertItem,
  CityActivity,
  PendingProperty,
  PendingVerification,
  Transaction,
} from "./types";

export function unwrap<T>(response: unknown): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    const value = (response as { data?: unknown }).data;

    if (
      value &&
      typeof value === "object" &&
      "data" in value
    ) {
      return (value as { data: T }).data;
    }

    return value as T;
  }

  return response as T;
}

export function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }

  return date.toLocaleDateString();
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDocumentType(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/**
 * The verification API can return a direct array, a nested array,
 * a paginated collection, or a single document object.
 * Normalize these response shapes without discarding valid records.
 */
export function normalizePendingVerifications(
  response: unknown,
): PendingVerification[] {
  const visited = new Set<object>();

  function visit(
    value: unknown,
    depth = 0,
  ): PendingVerification[] | null {
    if (depth > 8 || value == null) {
      return null;
    }

    if (typeof value === "object") {
      if (visited.has(value)) {
        return null;
      }

      visited.add(value);
    }

    if (Array.isArray(value)) {
      return value
        .filter(isRecord)
        .filter(
          (item) =>
            typeof item.id === "string" &&
            item.id.length > 0,
        )
        .map((item) => ({
          ...item,
          id: String(item.id),
          document_type:
            typeof item.document_type === "string"
              ? item.document_type
              : typeof item.document_purpose === "string"
                ? item.document_purpose
                : "identity_document",
          document_purpose:
            typeof item.document_purpose === "string"
              ? item.document_purpose
              : undefined,
          status:
            typeof item.status === "string"
              ? item.status
              : "pending",
          created_at:
            typeof item.created_at === "string"
              ? item.created_at
              : "",
        })) as PendingVerification[];
    }

    if (!isRecord(value)) {
      return null;
    }

    // Handle the API returning one pending document in data.
    if (
      typeof value.id === "string" &&
      (
        "document_type" in value ||
        "document_purpose" in value ||
        "mime_type" in value
      )
    ) {
      return visit([value], depth + 1);
    }

    // Check common response-envelope and pagination keys.
    for (const key of [
      "data",
      "items",
      "results",
      "documents",
      "pending",
      "records",
    ]) {
      if (!(key in value)) {
        continue;
      }

      const result = visit(value[key], depth + 1);

      if (result !== null) {
        return result;
      }
    }

    return null;
  }

  return visit(response) ?? [];
}

/**
 * Extract the short-lived signed URL without persisting it.
 */
export function extractSignedDocumentUrl(
  response: unknown,
): string | null {
  const visited = new Set<object>();

  function visit(
    value: unknown,
    depth = 0,
  ): string | null {
    if (
      depth > 6 ||
      value === null ||
      typeof value !== "object"
    ) {
      return null;
    }

    if (visited.has(value)) {
      return null;
    }

    visited.add(value);

    if (isRecord(value)) {
      if (
        typeof value.url === "string" &&
        /^https?:\/\//i.test(value.url)
      ) {
        return value.url;
      }

      for (const key of ["data", "result", "document"]) {
        if (key in value) {
          const url = visit(value[key], depth + 1);

          if (url) {
            return url;
          }
        }
      }
    }

    return null;
  }

  return visit(response);
}

export function createAlerts(
  properties: PendingProperty[],
  verifications: PendingVerification[],
): AlertItem[] {
  const propertyAlerts: AlertItem[] = (Array.isArray(properties) ? properties : []).map(
    (property) => ({
      id: property.id,
      property:
        property.property_title || "Pending Property",
      reference: `Property Approval • ${property.id.slice(
        0,
        8,
      )}`,
      status: property.status || "pending",
      age: "Pending approval",
      source: "property",
    }),
  );

  const verificationAlerts: AlertItem[] =
    (Array.isArray(verifications) ? verifications : []).map((verification) => ({
      id: verification.id,
      property:
        verification.user?.first_name ||
        verification.user?.last_name
          ? `${verification.user.first_name ?? ""} ${
              verification.user.last_name ?? ""
            }`.trim()
          : "Pending Verification",
      reference: formatDocumentType(
        verification.document_type,
      ),
      status: verification.status || "pending",
      age: formatDate(verification.created_at),
      source: "verification",
    }));

  return [...propertyAlerts, ...verificationAlerts];
}

export function createCityActivities(
  transactions: Transaction[],
): CityActivity[] {
  const cityCounts = new Map<string, CityActivity>();

  (Array.isArray(transactions) ? transactions : []).forEach((transaction) => {
    const city = transaction.property?.city?.trim();

    if (!city) {
      return;
    }

    const state = transaction.property?.state;
    const key = `${city}|${state ?? ""}`;
    const existing = cityCounts.get(key);

    if (existing) {
      existing.count += 1;
    } else {
      cityCounts.set(key, {
        city,
        state,
        count: 1,
      });
    }
  });

  return [...cityCounts.values()].sort(
    (a, b) => b.count - a.count,
  );
}
