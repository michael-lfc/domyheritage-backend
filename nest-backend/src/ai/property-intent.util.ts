// src/ai/property-intent.util.ts
//
// Deliberately dependency-free (no NestJS DI, no Prisma, no axios) so
// it stays easy to unit test and easy to reason about. AiService is
// the only caller.
//
// This is a simple keyword/regex heuristic, not an NLP model or agent
// framework — sufficient for recognising the shape of questions this
// assistant needs to answer without over-engineering a v1.
//
// Comparative bedroom phrases are represented as min_bedrooms/max_bedrooms
// and are applied as Prisma range filters by PropertyService. Exact bedroom
// phrases continue to use the existing bedrooms equality filter.
//
// The assistant is global: prices can be written in many currencies
// ("$150k", "£400,000", "50 million naira") and places can be named in
// many countries ("in Accra, Ghana"). A currency or country is only
// reported when the prompt states exactly one — never guessed — so an
// unstated currency/country leaves that part of the search open.

export interface PropertyLookupFilters {
  search?: string;
  property_type?: string;
  category?: string;
  // ISO 3166-1 alpha-2, e.g. "GH". Only set when the prompt names
  // exactly one known country.
  country_code?: string;
  // ISO 4217, e.g. "USD". Only set when the prompt states exactly one
  // currency. Price filters are only meaningful together with it.
  currency?: string;
  bedrooms?: number;
  min_bedrooms?: number;
  max_bedrooms?: number;
  min_price?: number;
  max_price?: number;
  availability_status?: string;
}

// Keywords that are safe to substring-match — either multi-character
// enough that false positives are very unlikely, or intentionally a
// stem match (e.g. "propert" for property/properties).
const PROPERTY_SUBSTRING_KEYWORDS = [
  'propert', // property / properties
  'listing',
  'duplex',
  'bungalow',
  'apartment',
  'mansion',
  'villa',
  'terrace',
  'penthouse',
  'studio',
  'maisonette',
  'bedroom',
  'shortlet',
  'how much',
  'price of',
  'cost of',
  'for sale',
  'for rent',
];

// Short/common words that need a whole-word match — substring
// matching these caused false triggers ("current" contains "rent",
// "household" contains "house", "flat tyre" contains "flat").
const PROPERTY_WHOLE_WORD_KEYWORDS = [
  'rent',
  'lease',
  'flat',
  'house',
  'land',
  'plot',
  'buy',
  'sale',
  'sell',
];

const PROPERTY_TYPE_KEYWORDS = [
  'duplex',
  'bungalow',
  'apartment',
  'flat',
  'mansion',
  'villa',
  'terrace',
  'semi-detached',
  'semi detached',
  'detached',
  'penthouse',
  'studio',
  'maisonette',
];

// category is an exact-match enum on the Prisma side (buy / lease /
// rent / shortlet / invest) — order matters here since e.g. "shortlet"
// should win over a coincidental "rent" mention.
const CATEGORY_KEYWORDS: Array<{ pattern: RegExp; category: string }> = [
  { pattern: /\bshortlet\b/i, category: 'shortlet' },
  { pattern: /\b(rent|rental|renting|for rent)\b/i, category: 'rent' },
  { pattern: /\blease\b/i, category: 'lease' },
  { pattern: /\b(buy|buying|purchase|for sale|to buy)\b/i, category: 'buy' },
  { pattern: /\binvest(ment)?\b/i, category: 'invest' },
];

// Words that end a location phrase. "to/and/or" stop captures like
// "ghana to buy a house" from swallowing the rest of the sentence.
const LOCATION_STOPWORDS =
  '(?:under|below|less|over|above|more|between|with|having|for|that|which|to|and|or)';

// A captured "location" that starts with one of these is a filler
// phrase ("in a safe area", "in the app", "in my budget"), not a
// place name — searching for it would only return zero results.
const LOCATION_FILLER_START = /^(?:a|an|the|my|our|your|this|that|these|those)\b/i;

// Captures that are technically words after "in" but are never a
// searchable listing location on this platform. Country names are
// handled separately by detectCountry().
const LOCATION_IGNORE = new Set(['domyheritage']);

// A bare number with no unit and no currency ("under 3") is almost
// never a price — it is usually a bedroom/bathroom count. Real
// prices on this platform are far above this floor. When the user
// writes a currency ("under $500") the floor does not apply.
const MIN_PLAUSIBLE_UNITLESS_PRICE = 1000;

// ── Currency ──
const CURRENCY_SYMBOLS: Record<string, string> = {
  '₦': 'NGN',
  $: 'USD',
  '£': 'GBP',
  '€': 'EUR',
  '₵': 'GHS',
};

const CURRENCY_CODES = [
  'NGN',
  'USD',
  'GBP',
  'EUR',
  'GHS',
  'KES',
  'ZAR',
  'AED',
  'CAD',
  'AUD',
  'INR',
  'CNY',
  'JPY',
  'EGP',
  'TZS',
  'UGX',
  'RWF',
  'SAR',
  'QAR',
  'CHF',
  'SGD',
  'XOF',
  'XAF',
];

const CURRENCY_WORDS: Array<{ source: string; code: string }> = [
  { source: '\\bnaira\\b', code: 'NGN' },
  { source: '\\bdollars?\\b', code: 'USD' },
  { source: '\\bpounds?\\b', code: 'GBP' },
  { source: '\\beuros?\\b', code: 'EUR' },
  { source: '\\bcedis?\\b', code: 'GHS' },
];

// ── Countries ──
// Names are lower-case; each is matched as a whole word/phrase.
const COUNTRY_ALIASES: Array<{ code: string; names: string[] }> = [
  { code: 'NG', names: ['nigeria'] },
  { code: 'GH', names: ['ghana'] },
  { code: 'KE', names: ['kenya'] },
  { code: 'ZA', names: ['south africa'] },
  { code: 'EG', names: ['egypt'] },
  { code: 'TZ', names: ['tanzania'] },
  { code: 'UG', names: ['uganda'] },
  { code: 'RW', names: ['rwanda'] },
  { code: 'SN', names: ['senegal'] },
  { code: 'CI', names: ['ivory coast', "cote d'ivoire"] },
  { code: 'CM', names: ['cameroon'] },
  { code: 'ET', names: ['ethiopia'] },
  { code: 'MA', names: ['morocco'] },
  {
    code: 'GB',
    names: [
      'united kingdom',
      'great britain',
      'britain',
      'england',
      'scotland',
      'wales',
      'uk',
    ],
  },
  { code: 'US', names: ['united states', 'usa', 'america'] },
  { code: 'CA', names: ['canada'] },
  { code: 'AE', names: ['united arab emirates', 'uae'] },
  { code: 'SA', names: ['saudi arabia'] },
  { code: 'QA', names: ['qatar'] },
  { code: 'AU', names: ['australia'] },
  { code: 'IN', names: ['india'] },
  { code: 'CN', names: ['china'] },
  { code: 'SG', names: ['singapore'] },
  { code: 'DE', names: ['germany'] },
  { code: 'FR', names: ['france'] },
  { code: 'ES', names: ['spain'] },
  { code: 'PT', names: ['portugal'] },
  { code: 'IT', names: ['italy'] },
  { code: 'IE', names: ['ireland'] },
  { code: 'NL', names: ['netherlands'] },
  { code: 'TR', names: ['turkey'] },
  { code: 'BR', names: ['brazil'] },
  { code: 'MX', names: ['mexico'] },
  { code: 'JM', names: ['jamaica'] },
];

// "us" on its own is far too common a word ("show us listings"), so
// it only counts as the United States in the phrase "in (the) us".
const US_ABBREVIATION = /\bin\s+(?:the\s+)?us\b/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Whole-word substring check — unlike String.includes(), this rejects
 * matches inside a longer word (e.g. "rent" inside "current").
 */
function containsWholeWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`, 'i').test(text);
}

/**
 * Finds the currency the prompt states, and returns the prompt with
 * every currency symbol/code/word removed so the price regexes only
 * ever see plain numbers ("under $200k" -> "under 200k").
 *
 * `currency` is only set when exactly ONE currency is stated. Two
 * different currencies in one prompt ("between $100k and £200k") is
 * ambiguous, so no currency filter AND no price filter is applied
 * rather than a wrong one (the caller checks `ambiguous`).
 */
function extractCurrency(text: string): {
  currency?: string;
  ambiguous: boolean;
  text: string;
} {
  const found = new Set<string>();
  let stripped = text;

  for (const [symbol, code] of Object.entries(CURRENCY_SYMBOLS)) {
    if (stripped.includes(symbol)) {
      found.add(code);
      stripped = stripped.split(symbol).join(' ');
    }
  }

  const codePattern = `\\b(${CURRENCY_CODES.join('|')})\\b`;

  for (const match of stripped.matchAll(new RegExp(codePattern, 'gi'))) {
    found.add(match[1].toUpperCase());
  }

  stripped = stripped.replace(new RegExp(codePattern, 'gi'), ' ');

  for (const { source, code } of CURRENCY_WORDS) {
    if (new RegExp(source, 'i').test(stripped)) {
      found.add(code);
      stripped = stripped.replace(new RegExp(source, 'gi'), ' ');
    }
  }

  return {
    currency: found.size === 1 ? [...found][0] : undefined,
    ambiguous: found.size > 1,
    text: stripped.replace(/\s+/g, ' ').trim(),
  };
}

/**
 * Finds the country the prompt names. Like currency, it is only
 * reported when exactly ONE country is named ("compare Ghana and
 * Kenya" applies no country filter).
 */
function detectCountry(
  text: string,
): { code: string; names: string[] } | undefined {
  const found: Array<{ code: string; names: string[] }> = [];

  for (const entry of COUNTRY_ALIASES) {
    const hit = entry.names.some((name) =>
      new RegExp(`\\b${escapeRegExp(name)}\\b`, 'i').test(text),
    );

    if (hit) {
      found.push(entry);
    }
  }

  if (US_ABBREVIATION.test(text) && !found.some((c) => c.code === 'US')) {
    found.push({ code: 'US', names: ['us'] });
  }

  return found.length === 1 ? found[0] : undefined;
}

/**
 * Removes the country's own name from a captured location so that
 * "accra ghana" searches for "accra" (the country is applied as its
 * own filter), and a location that was only a country name vanishes.
 */
function stripCountryFromSearch(search: string, names: string[]): string {
  let result = search;

  for (const name of names) {
    result = result.replace(
      new RegExp(`\\b${escapeRegExp(name)}\\b`, 'gi'),
      ' ',
    );
  }

  return result
    .replace(/\s+/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .trim();
}

/**
 * Whether this prompt is plausibly asking about actual DomyHeritage
 * listings (and should trigger a database lookup) vs. a general
 * question Gemini can just answer directly (e.g. "What is a
 * mortgage?").
 *
 * A prompt is treated as property-related if either a keyword hits,
 * OR extractPropertyFilters() already found a STRUCTURED filter (a
 * bedroom count, a price, a property type, a category) — the latter
 * catches phrasing like "between 20 and 50 million in Ikeja", which
 * has no property-specific keyword at all but is clearly a listing
 * query.
 *
 * A location-only match (`search`) deliberately does NOT count on its
 * own: "How do I reset my password in the app?" would otherwise be
 * treated as a listing search for "the app" and wrongly answered with
 * "no matching properties found". For the same reason a country or a
 * currency on its own does not count: "What is a mortgage in the UK?"
 * is a general question, not a listing search.
 */
export function requiresPropertyLookup(
  prompt: string,
  filters?: PropertyLookupFilters,
): boolean {
  const lower = prompt.toLowerCase();

  const keywordHit =
    PROPERTY_SUBSTRING_KEYWORDS.some((keyword) => lower.includes(keyword)) ||
    PROPERTY_WHOLE_WORD_KEYWORDS.some((word) => containsWholeWord(lower, word));

  if (keywordHit) {
    return true;
  }

  const resolvedFilters = filters ?? extractPropertyFilters(prompt);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { search, country_code, currency, ...structuredFilters } =
    resolvedFilters;

  return Object.keys(structuredFilters).length > 0;
}

/**
 * Best-effort extraction of search filters from a natural-language
 * prompt. Anything not confidently detected is simply omitted — an
 * under-filtered query (too many results) is preferable to a
 * mis-filtered one (wrong results), since the caller caps how many
 * results get sent to Gemini regardless.
 */
export function extractPropertyFilters(prompt: string): PropertyLookupFilters {
  const {
    currency,
    ambiguous: ambiguousCurrency,
    text: lower,
  } = extractCurrency(prompt.toLowerCase());
  const filters: PropertyLookupFilters = {};

  // ── Bedrooms: "4-bedroom", "4 bed", "4 bedrooms" ──
  const bedroomsMatch = /(\d+)\s*[-\s]?bed(?:room)?s?/i.exec(lower);

  if (bedroomsMatch) {
    const bedroomCount = parseInt(bedroomsMatch[1], 10);
    const bedroomPrefix = lower.slice(
      Math.max(0, bedroomsMatch.index - 24),
      bedroomsMatch.index,
    );

    if (/(?:at least|minimum|min\.?|or more|\+)\s*$/i.test(bedroomPrefix)) {
      filters.min_bedrooms = bedroomCount;
    } else if (/(?:at most|maximum|max\.?|or fewer)\s*$/i.test(bedroomPrefix)) {
      filters.max_bedrooms = bedroomCount;
    } else {
      filters.bedrooms = bedroomCount;
    }
  }

  // ── Property type ──
  const matchedType = PROPERTY_TYPE_KEYWORDS.find((type) =>
    lower.includes(type),
  );

  if (matchedType) {
    filters.property_type = matchedType;
  }

  // ── Category (buy / rent / lease / shortlet / invest) ──
  const matchedCategory = CATEGORY_KEYWORDS.find(({ pattern }) =>
    pattern.test(lower),
  );

  if (matchedCategory) {
    filters.category = matchedCategory.category;
  }

  if (
    /\b(available|vacant|currently available|still available|ready to rent)\b/i.test(
      lower,
    )
  ) {
    filters.availability_status = 'available';
  }

  // ── Price range: "under X", "over X", "between X and Y" ──
  // Currency symbols/codes were already stripped above, so X is a
  // plain number with an optional unit. The unit token requires a
  // word boundary immediately after it, so a lone "b" inside
  // "bedrooms" is never mistaken for "billion", and the lookahead
  // stops "under 3 bedrooms" being read as a price at all.
  const AMOUNT =
    '([\\d.,]+)(?!\\s*-?\\s*(?:bed|bath))\\s*(thousand|million|billion|k|m|b)?\\b';
  const hasCurrency = currency !== undefined;

  const betweenMatch = new RegExp(
    `between\\s+${AMOUNT}\\s+and\\s+${AMOUNT}`,
    'i',
  ).exec(lower);

  if (betweenMatch) {
    const [, minRaw, minUnit, maxRaw, maxUnit] = betweenMatch;

    // If only one side has an explicit unit ("between 20 and 50
    // million"), apply that same unit to the bare number — otherwise
    // "20" is parsed as 20 instead of the intended 20,000,000.
    const inheritedUnit = minUnit || maxUnit;

    const min = parseAmount(minRaw, minUnit || inheritedUnit, hasCurrency);
    const max = parseAmount(maxRaw, maxUnit || inheritedUnit, hasCurrency);

    if (min !== null) filters.min_price = min;
    if (max !== null) filters.max_price = max;
  } else {
    const underMatch = new RegExp(
      `(?:under|below|less than)\\s+${AMOUNT}`,
      'i',
    ).exec(lower);

    if (underMatch) {
      const max = parseAmount(underMatch[1], underMatch[2], hasCurrency);

      if (max !== null) filters.max_price = max;
    }

    const overMatch = new RegExp(
      `(?:over|above|more than)\\s+${AMOUNT}`,
      'i',
    ).exec(lower);

    if (overMatch) {
      const min = parseAmount(overMatch[1], overMatch[2], hasCurrency);

      if (min !== null) filters.min_price = min;
    }
  }

  // Prices written in two different currencies can't be turned into
  // one number range, so neither bound is applied.
  if (ambiguousCurrency) {
    delete filters.min_price;
    delete filters.max_price;
  }

  // The currency only matters when a price was actually extracted;
  // otherwise "how much is a house in £"-style noise would add a
  // pointless currency filter.
  if (
    currency &&
    (filters.min_price !== undefined || filters.max_price !== undefined)
  ) {
    filters.currency = currency;
  }

  // ── Location: text following "in" / "near" / "at" (but NOT "at
  // least|most|all|minimum|maximum", which are quantity qualifiers,
  // not location prepositions — "at least 3 bedrooms in Lekki"
  // should resolve to the "in Lekki" location, not "least 3
  // bedrooms in lekki") — stopping at punctuation or a filter
  // stopword ──
  const locationMatch = new RegExp(
    `\\b(?:in|near|at(?!\\s+(?:least|most|all|minimum|maximum)\\b))\\s+([a-z][a-z0-9'\\s]*?)(?=\\s+${LOCATION_STOPWORDS}\\b|[.?!,]|$)`,
    'i',
  ).exec(lower);

  if (locationMatch) {
    const location = locationMatch[1].trim();

    // Skip an empty/too-short capture, filler phrases ("a safe
    // area", "the app"), and words that are never a listing location.
    if (
      location.length > 1 &&
      !LOCATION_FILLER_START.test(location) &&
      !LOCATION_IGNORE.has(location)
    ) {
      filters.search = location;
    }
  }

  // ── Country: "in Ghana", "Accra, Ghana", "in the UK" ──
  const country = detectCountry(lower);

  if (country) {
    filters.country_code = country.code;

    if (filters.search) {
      const remaining = stripCountryFromSearch(filters.search, country.names);

      if (remaining.length > 1) {
        filters.search = remaining;
      } else {
        delete filters.search;
      }
    }
  }

  return filters;
}

/**
 * Parses a raw number string plus an optional unit token ("thousand",
 * "k", "million", "m", "billion", "b") into a plain number in
 * whatever currency the user wrote. `unit` may be inherited from the
 * other side of a "between X and Y" range when the number itself had
 * none. Returns null for anything unparseable, and for unit-less
 * numbers too small to be a real price (e.g. the "3" in "under 3
 * bedrooms") — unless the user wrote a currency, in which case a
 * bare number ("under $500") is clearly a price.
 */
function parseAmount(
  raw: string,
  unit: string | undefined,
  hasCurrency: boolean,
): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  const value = parseFloat(cleaned);

  if (Number.isNaN(value)) {
    return null;
  }

  const normalizedUnit = unit?.toLowerCase();

  if (normalizedUnit === 'thousand' || normalizedUnit === 'k') {
    return value * 1_000;
  }

  if (normalizedUnit === 'million' || normalizedUnit === 'm') {
    return value * 1_000_000;
  }

  if (normalizedUnit === 'billion' || normalizedUnit === 'b') {
    return value * 1_000_000_000;
  }

  if (hasCurrency) {
    return value > 0 ? value : null;
  }

  if (value < MIN_PLAUSIBLE_UNITLESS_PRICE) {
    return null;
  }

  return value;
}