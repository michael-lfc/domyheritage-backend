// src/ai/ai-tools.ts
//
// Everything the assistant's tools need that does NOT touch the
// network or the database: the tool declaration Gemini sees, the
// checking of the arguments Gemini sends back, and the shaping of
// results before they go back to Gemini. Pure functions, so they are
// easy to unit test.
//
// Gemini's arguments are treated like any other untrusted input:
// every value is type-checked, trimmed, length-capped and range-
// checked, and anything invalid is DROPPED (an under-filtered search
// is better than a mis-filtered or failing one).

import { isISO4217CurrencyCode } from 'class-validator';

export const SEARCH_PROPERTIES_TOOL = 'search_properties';

// Property categories the database understands (exact-match enum).
const CATEGORIES = new Set(['buy', 'rent', 'lease', 'shortlet', 'invest']);

const MAX_TEXT_LENGTH = 100;
const MAX_BEDROOMS = 50;
const MAX_PRICE = 1e15;

// OpenAPI-style schema, which is what Gemini's function calling expects.
export const AI_TOOL_DECLARATIONS = [
  {
    name: SEARCH_PROPERTIES_TOOL,
    description:
      'Search the approved DomyHeritage property listings. Call this whenever the user asks about specific listings: what is available, prices, locations, bedrooms, or buying/renting options. Do not call it for general real-estate questions. Only set a field when the user actually asked for it.',
    parameters: {
      type: 'OBJECT',
      properties: {
        location: {
          type: 'STRING',
          description:
            'Area, city, district or state to search for, e.g. "Lekki" or "Accra". Do not include the country here.',
        },
        country_code: {
          type: 'STRING',
          description:
            'ISO 3166-1 alpha-2 country code, e.g. "NG", "GH", "GB". Only set it when the user names a country.',
        },
        property_type: {
          type: 'STRING',
          description:
            'Kind of property, e.g. "apartment", "duplex", "villa", "land".',
        },
        category: {
          type: 'STRING',
          enum: ['buy', 'rent', 'lease', 'shortlet', 'invest'],
          description: 'What the user wants to do with the property.',
        },
        bedrooms: {
          type: 'INTEGER',
          description: 'Exact number of bedrooms.',
        },
        min_bedrooms: {
          type: 'INTEGER',
          description: 'Minimum number of bedrooms ("at least 3").',
        },
        max_bedrooms: {
          type: 'INTEGER',
          description: 'Maximum number of bedrooms ("at most 2").',
        },
        min_price: {
          type: 'NUMBER',
          description:
            'Minimum price as a plain number, e.g. 20000000 for "20 million". Set currency too when the user states one.',
        },
        max_price: {
          type: 'NUMBER',
          description:
            'Maximum price as a plain number, e.g. 150000 for "$150k". Set currency too when the user states one.',
        },
        currency: {
          type: 'STRING',
          description:
            'ISO 4217 currency code of the price, e.g. "USD", "NGN", "GBP". Only set it when the user states a currency; never guess.',
        },
        available_only: {
          type: 'BOOLEAN',
          description: 'True when the user wants only currently available listings.',
        },
      },
    },
  },
];

// The shape handed to PropertyService (a subset of FetchPropertyDto).
export interface PropertySearchFilters {
  search?: string;
  country_code?: string;
  currency?: string;
  property_type?: string;
  category?: string;
  bedrooms?: number;
  min_bedrooms?: number;
  max_bedrooms?: number;
  min_price?: number;
  max_price?: number;
  availability_status?: string;
}

// The compact shape sent back to Gemini for each matched property —
// deliberately excludes owner/user info, images and view counts.
export interface PropertyContext {
  id: string;
  title: string;
  type: string;
  category: string;
  location: string;
  price: string;
  currency: string;
  bedrooms: number | null;
  bathrooms: number | null;
  availability_status: string;
}

export interface PropertyLookupResult {
  properties: PropertyContext[];
  total: number;
}

/** Trim, collapse whitespace, strip control characters, cap length. */
export function cleanText(value: unknown, max = MAX_TEXT_LENGTH): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

  return cleaned.length > 0 ? cleaned.slice(0, max) : undefined;
}

/**
 * Accepts only real integers inside [min, max]. A fractional value such
 * as 3.9 is DROPPED, not rounded or truncated: the backend must never
 * search with a number the model did not validly supply.
 */
function toInteger(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return undefined;
  }

  return value >= min && value <= max ? value : undefined;
}

/**
 * Trim + upper-case, then accept only real ISO 4217 codes (the same
 * validator the public property DTO uses). Anything else is dropped.
 */
function toCurrencyCode(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const code = value.trim().toUpperCase();

  return isISO4217CurrencyCode(code) ? code : undefined;
}

function toPrice(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }

  return value >= 0 && value <= MAX_PRICE ? value : undefined;
}

/**
 * Turns whatever Gemini sent as `args` into safe search filters.
 * Never throws; invalid pieces are simply left out.
 */
export function parseSearchPropertiesArgs(args: unknown): PropertySearchFilters {
  const filters: PropertySearchFilters = {};

  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return filters;
  }

  const input = args as Record<string, unknown>;

  const search = cleanText(input.location);
  if (search) filters.search = search;

  const propertyType = cleanText(input.property_type, 50);
  if (propertyType) filters.property_type = propertyType;

  if (typeof input.category === 'string') {
    const category = input.category.trim().toLowerCase();

    if (CATEGORIES.has(category)) {
      filters.category = category;
    }
  }

  if (
    typeof input.country_code === 'string' &&
    /^[a-z]{2}$/i.test(input.country_code.trim())
  ) {
    filters.country_code = input.country_code.trim().toUpperCase();
  }

  const currency = toCurrencyCode(input.currency);
  if (currency) filters.currency = currency;

  const bedrooms = toInteger(input.bedrooms, 0, MAX_BEDROOMS);
  if (bedrooms !== undefined) filters.bedrooms = bedrooms;

  const minBedrooms = toInteger(input.min_bedrooms, 0, MAX_BEDROOMS);
  if (minBedrooms !== undefined) filters.min_bedrooms = minBedrooms;

  const maxBedrooms = toInteger(input.max_bedrooms, 0, MAX_BEDROOMS);
  if (maxBedrooms !== undefined) filters.max_bedrooms = maxBedrooms;

  const minPrice = toPrice(input.min_price);
  const maxPrice = toPrice(input.max_price);

  // A range that contradicts itself can't be trusted; apply neither bound.
  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    minPrice > maxPrice
  ) {
    // dropped on purpose
  } else {
    if (minPrice !== undefined) filters.min_price = minPrice;
    if (maxPrice !== undefined) filters.max_price = maxPrice;
  }

  if (input.available_only === true) {
    filters.availability_status = 'available';
  }

  return filters;
}

// Returned to the user (without a search) when a price range has no
// explicit currency. The service is stateless, so the user simply
// repeats the request with the currency included.
export const CURRENCY_CLARIFICATION_MESSAGE =
  'Which currency is that price in (for example USD, NGN, GBP or GHS)? Prices are stored in each listing\'s own currency, so I need the currency to search by price. Please repeat your request and include it, e.g. "under 150,000 USD".';

/**
 * True when the search has a price bound but no explicit currency, so
 * the range can't be interpreted safely. A country does NOT count: a
 * listing's currency is never inferred from its country (a property in
 * Ghana may be priced in USD rather than GHS).
 */
export function needsCurrencyClarification(
  filters: PropertySearchFilters,
): boolean {
  const hasPrice =
    filters.min_price !== undefined || filters.max_price !== undefined;

  return hasPrice && !filters.currency;
}

/**
 * Builds the object returned to Gemini as the tool result. The
 * `notes` tell Gemini what it must not gloss over: no matches, only
 * some matches shown, or prices in different currencies. (A price with
 * no currency never reaches this point: see needsCurrencyClarification.)
 */
export function buildSearchResult({
  properties,
  total,
}: PropertyLookupResult): Record<string, unknown> {
  const notes: string[] = [];

  if (total === 0) {
    notes.push(
      'No matching properties were found in the current DomyHeritage listings. Tell the user clearly, and do not suggest made-up alternatives.',
    );
  } else if (total > properties.length) {
    notes.push(
      `Only ${properties.length} of ${total} matching listings are shown. Tell the user, and suggest narrowing the search by location, price or bedrooms.`,
    );
  }

  const currencies = [...new Set(properties.map((property) => property.currency))];

  if (currencies.length > 1) {
    notes.push(
      `These listings are priced in different currencies (${currencies.join(', ')}). State each listing's currency and never compare prices across currencies.`,
    );
  }

  return {
    total_matching: total,
    shown: properties.length,
    listings: properties,
    notes,
  };
}

/** Compact display price: always the listing's own currency code. */
export function formatPrice(currency: string, price: unknown): string {
  return `${currency} ${Number(price).toLocaleString('en-US')}`;
}