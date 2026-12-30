import api from "../../../services/api";

import type {
  CreateSupportTicketResponse,
  DeletePropertyResponse,
  LandlordDashboardResponse,
  ManagedProperty,
  NotificationItem,
  SupportResponse,
} from "../types";

/* ------------------------------------------------------------
 * Generic helpers
 * ------------------------------------------------------------ */

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
  error?: string;
};

function unwrap<T>(response: unknown): T | null {
  if (!response || typeof response !== "object") {
    return null;
  }

  const value = response as ApiEnvelope<T>;

  if (value.data !== undefined) {
    return value.data as T;
  }

  return response as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/* ------------------------------------------------------------
 * /user/my-properties
 *
 * This is the same authenticated property API used by the
 * working property-owner dashboard.
 *
 * The backend identifies the current user from the JWT.
 * Do NOT send userId manually.
 * ------------------------------------------------------------ */

function extractMyProperties(response: unknown): ManagedProperty[] {
  if (!response) {
    return [];
  }

  /*
   * Possible response structures handled here:
   *
   * {
   *   data: [...]
   * }
   *
   * {
   *   data: {
   *     data: [...]
   *   }
   * }
   *
   * {
   *   data: {
   *     data: {
   *       data: [...]
   *     }
   *   }
   * }
   *
   * {
   *   data: {
   *     properties: [...]
   *   }
   * }
   */

  const candidates: unknown[] = [response];

  if (isRecord(response)) {
    candidates.push(response.data);

    if (isRecord(response.data)) {
      candidates.push(response.data.data);
      candidates.push(response.data.properties);

      if (isRecord(response.data.data)) {
        candidates.push(response.data.data.data);
        candidates.push(response.data.data.properties);
      }
    }
  }

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate as ManagedProperty[];
    }
  }

  return [];
}

export async function fetchMyProperties(): Promise<ManagedProperty[]> {
  const response = await api<ApiEnvelope<unknown>>("/user/my-properties", {
    method: "GET",
  });

  return extractMyProperties(response);
}

/*
 * Keep the existing function name so ManageListing and any other
 * existing imports continue to work.
 */
export async function fetchListedProperties(): Promise<ManagedProperty[]> {
  return fetchMyProperties();
}

/* ------------------------------------------------------------
 * Approved properties
 *
 * IMPORTANT:
 * is_verified is NOT treated as approval.
 *
 * If /user/my-properties exposes an explicit approval field,
 * filter using that field.
 *
 * If the backend does not expose approval information there,
 * returning the complete authenticated property collection is
 * safer than falsely calling verified properties "approved".
 * ------------------------------------------------------------ */

export async function fetchApprovedProperties(): Promise<ManagedProperty[]> {
  const response = await api<ApiEnvelope<unknown>>(
    "/property/fetch-approve-property",
    {
      method: "GET",
    },
  );

  return extractMyProperties(response);
}

export async function fetchProperty(
  propertyId: string,
): Promise<ManagedProperty | null> {
  if (!propertyId) {
    return null;
  }

  const response = await api<ApiEnvelope<ManagedProperty>>(
    `/property/${encodeURIComponent(propertyId)}`,
    {
      method: "GET",
    },
  );

  return unwrap<ManagedProperty>(response);
}

/* ------------------------------------------------------------
 * Delete property
 * ------------------------------------------------------------ */

export async function deleteProperty(
  propertyId: string,
): Promise<DeletePropertyResponse> {
  return (await api<DeletePropertyResponse>(
    `/property/delete/${encodeURIComponent(propertyId)}`,
    {
      method: "DELETE",
    },
  )) as DeletePropertyResponse;
}

/* ------------------------------------------------------------
 * Landlord dashboard
 *
 * Kept as a secondary source for summary/statistics.
 * The property list itself comes from /user/my-properties.
 * ------------------------------------------------------------ */

export async function fetchLandlordDashboard(): Promise<LandlordDashboardResponse> {
  return (await api<LandlordDashboardResponse>("/dashboard/landlord", {
    method: "GET",
  })) as LandlordDashboardResponse;
}

/* ------------------------------------------------------------
 * Support
 * ------------------------------------------------------------ */

export async function createSupportTicket(payload: {
  email: string;
  issue_title: string;
  issue_description: string;
}): Promise<CreateSupportTicketResponse> {
  return (await api<CreateSupportTicketResponse>("/support/new-ticket", {
    method: "POST",
    body: JSON.stringify(payload),
  })) as CreateSupportTicketResponse;
}

export async function fetchSupportTickets(): Promise<SupportResponse> {
  return (await api<SupportResponse>(
    "/support/my-support?page=1&limit=100",
    {
      method: "GET",
    },
  )) as SupportResponse;
}

/* ------------------------------------------------------------
 * Notifications
 * ------------------------------------------------------------ */

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const response = await api<unknown>("/notification/my-notifications", {
    method: "GET",
  });

  if (Array.isArray(response)) {
    return response as NotificationItem[];
  }

  if (isRecord(response)) {
    if (Array.isArray(response.data)) {
      return response.data as NotificationItem[];
    }

    if (isRecord(response.data) && Array.isArray(response.data.data)) {
      return response.data.data as NotificationItem[];
    }
  }

  return [];
}
