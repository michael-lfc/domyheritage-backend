import * as crypto from 'crypto';

// ── Identity number protection ───────────────────────────────
// BVN/NIN are never stored in plain text. We keep:
//   * an HMAC-SHA256 hash (keyed with a server secret) so we can still
//     detect "this number is already used by another account"
//   * the last 4 digits, for display ("BVN ending 1234")
// A plain SHA-256 would NOT be safe here: there are only 10^11 possible
// 11-digit numbers, which can be brute-forced in minutes. The secret key
// (KYC_HASH_SECRET) is what makes the hash unguessable.

export function hashIdentityNumber(value: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

export function lastFour(value: string): string {
  return value.slice(-4);
}

// ── Name matching ────────────────────────────────────────────
// Lower-case, strip accents and punctuation, split into whole words.
export function nameTokens(...parts: Array<string | null | undefined>): string[] {
  return parts
    .filter((p): p is string => !!p)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/['-]/g, '')
    .split(/\s+/)
    .filter(Boolean);
}

// The user's registered first AND last name must each appear as a WHOLE
// word in the provider's record (first + middle + last name). Order does not
// matter. The old check used .includes(), so "Ann" matched "Joanna".
export function namesMatch(
  user: { first_name: string; last_name: string },
  provider: {
    first_name?: string | null;
    middle_name?: string | null;
    last_name?: string | null;
  },
): boolean {
  const providerWords = new Set(
    nameTokens(provider.first_name, provider.middle_name, provider.last_name),
  );
  const userWords = nameTokens(user.first_name, user.last_name);
  if (userWords.length === 0 || providerWords.size === 0) return false;
  return userWords.every((w) => providerWords.has(w));
}