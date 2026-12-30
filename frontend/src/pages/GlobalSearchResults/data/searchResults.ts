import type { SearchResult } from "../types";

/**
 * Kept for compatibility with any existing imports.
 *
 * GlobalSearchResults now uses live API data from:
 * - /property/fetch-approve-property
 * - /document-vault/my-documents
 * - /investment/all (admin only)
 */
export const searchResults: SearchResult[] = [];
