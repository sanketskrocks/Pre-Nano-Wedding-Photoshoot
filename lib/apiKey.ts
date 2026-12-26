/**
 * Bring-your-own-key helpers: validation and display masking for a Gemini
 * API key the user pastes into the app at runtime.
 *
 * Pure logic only (unit-tested in tests/apiKey.test.ts). Storage access
 * stays in App.tsx, and the key itself is only ever kept in
 * sessionStorage for the current browser tab — never localStorage, never
 * logged, never committed.
 */

/** sessionStorage key for the runtime API key (tab session only). */
export const API_KEY_SESSION_STORAGE_KEY = 'pre-nano-gemini-api-key';

/**
 * Normalise a pasted key: trim surrounding whitespace and return null for
 * anything that cannot be a key. Validation is deliberately loose — Google
 * key formats change over time — so this only rejects empty input and
 * input containing whitespace (a sign of pasting the wrong thing, e.g. a
 * sentence or two values at once). The real check is the API call itself.
 */
export function normalizeApiKey(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (/\s/.test(trimmed)) return null;
  return trimmed;
}

export function isValidApiKey(value: string | null | undefined): boolean {
  return normalizeApiKey(value) !== null;
}

/**
 * Mask a key for display, e.g. "••••wxyz". Only the last four characters
 * are ever shown; short values are fully masked.
 */
export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

/** Parse a value read back from sessionStorage; null when absent/invalid. */
export function parseStoredApiKey(raw: string | null | undefined): string | null {
  return normalizeApiKey(raw);
}
