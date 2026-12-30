/**
 * Statuses and media types.
 *
 * These mirror the Prisma enums (`InspectionStatus`, `InspectionMediaType`)
 * value for value. They are written as `as const` objects, which is exactly
 * how Prisma itself defines enums, so they can be passed straight into
 * Prisma queries without casting.
 */
export const InspectionStatus = {
  requested: 'requested',
  assigned: 'assigned',
  in_progress: 'in_progress',
  submitted: 'submitted',
  revision_requested: 'revision_requested',
  approved: 'approved',
  cancelled: 'cancelled',
} as const;
export type InspectionStatus =
  (typeof InspectionStatus)[keyof typeof InspectionStatus];
export const INSPECTION_STATUSES = Object.values(
  InspectionStatus,
) as InspectionStatus[];

export const InspectionMediaType = {
  photo: 'photo',
  drone_photo: 'drone_photo',
  drone_video: 'drone_video',
  photo_360: 'photo_360',
} as const;
export type InspectionMediaType =
  (typeof InspectionMediaType)[keyof typeof InspectionMediaType];
export const INSPECTION_MEDIA_TYPES = Object.values(
  InspectionMediaType,
) as InspectionMediaType[];

// ─────────────────────────────────────────────────────────
// LIFECYCLE
// ─────────────────────────────────────────────────────────

/**
 * Which status may follow which. The service refuses anything not listed,
 * so an endpoint can never push an inspection into an impossible state.
 *
 *  requested -> assigned -> in_progress -> submitted -> approved
 *                  ^              ^            |
 *                  |              +-- revision_requested
 *                  +-- (reassign)
 */
export const ALLOWED_TRANSITIONS: Record<InspectionStatus, InspectionStatus[]> =
  {
    requested: ['assigned', 'cancelled'],
    assigned: ['assigned', 'in_progress', 'cancelled'],
    in_progress: ['submitted', 'cancelled'],
    submitted: ['approved', 'revision_requested'],
    revision_requested: ['in_progress', 'cancelled'],
    approved: [],
    cancelled: [],
  };

export function canTransition(
  from: InspectionStatus,
  to: InspectionStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** A property may have only one inspection in these statuses at a time. */
export const ACTIVE_STATUSES: InspectionStatus[] = [
  'requested',
  'assigned',
  'in_progress',
  'submitted',
  'revision_requested',
];

/** An owner may cancel only before any work has started. */
export const OWNER_CANCELLABLE_STATUSES: InspectionStatus[] = [
  'requested',
  'assigned',
];

/** An admin may cancel until the report has been submitted. */
export const ADMIN_CANCELLABLE_STATUSES: InspectionStatus[] = [
  'requested',
  'assigned',
  'in_progress',
  'revision_requested',
];

/** The report (summary, rating, media) is shown to owners only in these. */
export const OWNER_VISIBLE_REPORT_STATUSES: InspectionStatus[] = [
  'submitted',
  'approved',
];

// ─────────────────────────────────────────────────────────
// MEDIA RULES
// ─────────────────────────────────────────────────────────

const MB = 1024 * 1024;

export type MediaRule = {
  /** Cloudinary resource type, which is also part of the upload URL. */
  resource_type: 'image' | 'video';
  /** Formats as Cloudinary reports them (jpeg is reported as "jpg"). */
  formats: string[];
  max_bytes: number;
};

/**
 * Note: your Cloudinary plan can have lower limits than these (the free
 * plan allows 10 MB images and 100 MB videos). Cloudinary refuses a file
 * over the plan limit before we ever see it.
 */
export const MEDIA_RULES: Record<InspectionMediaType, MediaRule> = {
  photo: {
    resource_type: 'image',
    formats: ['jpg', 'jpeg', 'png', 'webp'],
    max_bytes: 15 * MB,
  },
  drone_photo: {
    resource_type: 'image',
    formats: ['jpg', 'jpeg', 'png', 'webp'],
    max_bytes: 25 * MB,
  },
  photo_360: {
    resource_type: 'image',
    formats: ['jpg', 'jpeg', 'png', 'webp'],
    max_bytes: 40 * MB,
  },
  drone_video: {
    resource_type: 'video',
    formats: ['mp4', 'mov', 'webm'],
    max_bytes: 100 * MB,
  },
};

export const INSPECTION_LIMITS = {
  /** Distance from the property within which GPS counts as "on site". */
  default_max_distance_meters: 200,
  max_media_per_inspection: 100,
  min_media_to_submit: 1,
  /** How long a temporary media link works. */
  signed_url_ttl_seconds: 10 * 60,
  /** How long an upload signature works (Cloudinary allows up to 1 hour). */
  upload_signature_ttl_seconds: 55 * 60,
  /** A capture time may be this far in the future (clock drift). */
  captured_at_future_skew_ms: 5 * 60 * 1000,
  /** A capture time older than this is rejected. */
  captured_at_max_age_days: 30,
} as const;

export function inspectionFolder(inspectionId: string): string {
  return `domyheritage/inspections/${inspectionId}`;
}