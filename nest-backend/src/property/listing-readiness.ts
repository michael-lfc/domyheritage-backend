/**
 * Works out how "ready to publish" a listing is.
 *
 * This is what powers the Completeness % bar on the Stitch "Media & Documents"
 * step and decides whether the "Publish Listing" button may be pressed.
 * It is a pure function (no database), so the rules are easy to test.
 */

export interface ListingReadinessInput {
  property_title?: string | null;
  property_description?: string | null;
  property_type?: string | null;
  property_category?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  price?: number | null;
  image_count: number;
  has_primary_image: boolean;
  virtual_tour?: string | null;
  ownership_proof?: string | null;
  vault_document_count: number;
}

export interface ReadinessItem {
  key: 'details' | 'photos' | 'hero_image' | 'ownership_documents' | 'virtual_tour';
  label: string;
  /** Must be done before the listing can be submitted. */
  required: boolean;
  done: boolean;
  /** Share of the completeness bar this item is worth. */
  weight: number;
  hint: string;
}

export interface ListingReadiness {
  completeness_percent: number;
  can_submit: boolean;
  missing_required: string[];
  checklist: ReadinessItem[];
}

/** Sale, lease and investment listings are backed by title documents; rentals and shortlets are not. */
const CATEGORIES_NEEDING_OWNERSHIP_DOCS = ['buy', 'lease', 'invest'];

export function computeListingReadiness(input: ListingReadinessInput): ListingReadiness {
  const detailsDone = !!(
    input.property_title?.trim() &&
    input.property_description?.trim() &&
    input.property_type &&
    input.property_category &&
    input.address?.trim() &&
    input.city?.trim() &&
    input.state?.trim() &&
    typeof input.price === 'number' &&
    input.price > 0
  );
  const hasOwnershipDocs = !!input.ownership_proof || input.vault_document_count > 0;
  const needsOwnershipDocs = CATEGORIES_NEEDING_OWNERSHIP_DOCS.includes(String(input.property_category));

  const checklist: ReadinessItem[] = [
    {
      key: 'details',
      label: 'Property details',
      required: true,
      done: detailsDone,
      weight: 40,
      hint: 'Title, description, type, category, address and price.',
    },
    {
      key: 'photos',
      label: 'Photos',
      required: true,
      done: input.image_count >= 1,
      weight: 20,
      hint: 'Upload at least one photo (1920x1080 or larger looks best).',
    },
    {
      key: 'hero_image',
      label: 'Hero image',
      required: false,
      done: input.has_primary_image,
      weight: 10,
      hint: 'Choose the photo shown first on your listing.',
    },
    {
      key: 'ownership_documents',
      label: 'Ownership documents',
      required: needsOwnershipDocs,
      done: hasOwnershipDocs,
      weight: 20,
      hint: 'Title deed, owner ID and tax clearance are used for Digital Land Registry verification.',
    },
    {
      key: 'virtual_tour',
      label: '3D virtual tour',
      required: false,
      done: !!input.virtual_tour,
      weight: 10,
      hint: 'Listings with a 3D tour get noticeably more engagement.',
    },
  ];

  const missing = checklist.filter((item) => item.required && !item.done).map((item) => item.key);
  return {
    completeness_percent: checklist.filter((i) => i.done).reduce((sum, i) => sum + i.weight, 0),
    can_submit: missing.length === 0,
    missing_required: missing,
    checklist,
  };
}