import api from "./api";
import type {
  CreatePropertyPayload,
  CreatePropertyResponse,
  DocumentVaultUploadPayload,
  DocumentVaultUploadResponse,
  UploadResponse,
  BulkUploadResponse,
  Property,
} from "../types/property";

export interface FetchUserResponse {
  success: boolean;
  data: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    status: string;
    is_verified: boolean;
    kyc_status: string;
    avatar: string | null;
    phone: string | null;
    date_of_birth: string | null;
    gender: string | null;
    nationality: string | null;
    state_of_origin: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    bio: string | null;
    agency_name: string | null;
    agency_address: string | null;
    years_experience: number | null;
    license_number: string | null;
    created_at: string;
    updated_at: string;
  };
}

/**
 * GET /api/v1/user/fetch-user
 */
export async function fetchLoggedInUser(): Promise<FetchUserResponse> {
  return api<FetchUserResponse>("/user/fetch-user");
}

/**
 * POST /api/v1/property
 */
export async function createProperty(
  payload: CreatePropertyPayload,
): Promise<CreatePropertyResponse> {
  return api<CreatePropertyResponse>("/property", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * POST /api/v1/upload
 *
 * Upload one image/PDF to Cloudinary.
 */
export async function uploadPropertyFile(
  file: File,
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  return api<UploadResponse>("/upload", {
    method: "POST",
    body: formData,
  });
}

/**
 * POST /api/v1/upload/bulk
 *
 * Upload multiple images/PDFs to Cloudinary.
 */
export async function uploadPropertyFiles(
  files: File[],
): Promise<BulkUploadResponse> {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append("files", file);
  });

  return api<BulkUploadResponse>("/upload/bulk", {
    method: "POST",
    body: formData,
  });
}

/**
 * POST /api/v1/document-vault/upload
 */
export async function uploadPropertyDocument(
  payload: DocumentVaultUploadPayload,
): Promise<DocumentVaultUploadResponse> {
  return api<DocumentVaultUploadResponse>("/document-vault/upload", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Helper for extracting a Cloudinary URL from the API response.
 */
export function getUploadedUrl(
  response: UploadResponse,
): string | undefined {
  return (
    response.data?.secure_url ??
    response.data?.url ??
    response.secure_url ??
    response.url
  );
}

/**
 * Helper for extracting a created property from the nested API response.
 */
export function getCreatedProperty(
  response: CreatePropertyResponse,
): Property | undefined {
  return (
    response.data?.data?.property ??
    response.property
  );
}
