/**
 * Pollinations Classic free image generation — pure helpers.
 *
 * The provider needs no signup, key or payment:
 *   https://image.pollinations.ai/prompt/{encoded}?width=432&height=768&seed=N&safe=true
 *
 * Anonymous use is limited to roughly one image every 45 seconds per IP
 * and images carry a small watermark. Everything in this file is pure
 * and unit-tested (tests/pollinations.test.ts); the network code lives
 * in services/freeImageService.ts.
 */

export const POLLINATIONS_BASE_URL = 'https://image.pollinations.ai/prompt';
export const FREE_IMAGE_WIDTH = 432;
export const FREE_IMAGE_HEIGHT = 768;
/** Anonymous Pollinations limit: about one image per 45 seconds per IP. */
export const FREE_INTERVAL_SECONDS = 45;

/** Normalise any seed input to a non-negative 31-bit integer. */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  return Math.abs(Math.floor(seed)) % 2_147_483_647;
}

/** Distinct, deterministic seed per frame from one set seed. */
export function frameSeeds(baseSeed: number, count: number): number[] {
  const base = normalizeSeed(baseSeed);
  return Array.from({ length: Math.max(0, count) }, (_, i) =>
    normalizeSeed(base + i * 7919),
  );
}

export interface PollinationsUrlOptions {
  width?: number;
  height?: number;
}

/** Build the free, no-key Pollinations image URL for one frame. */
export function buildPollinationsUrl(
  prompt: string,
  seed: number,
  options: PollinationsUrlOptions = {},
): string {
  const width = options.width ?? FREE_IMAGE_WIDTH;
  const height = options.height ?? FREE_IMAGE_HEIGHT;
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(normalizeSeed(seed)),
    safe: 'true',
  });
  return `${POLLINATIONS_BASE_URL}/${encodeURIComponent(prompt.trim())}?${params.toString()}`;
}

/** 402 (FREE_LIMIT) and 429 both mean "wait, then retry" on Pollinations. */
export function isFreeLimitStatus(status: number): boolean {
  return status === 402 || status === 429;
}

const MAX_RETRY_AFTER_SECONDS = 600;

function clampRetrySeconds(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(Math.ceil(seconds), MAX_RETRY_AFTER_SECONDS);
}

/**
 * Parse a wait time (seconds) out of a Pollinations error body. Handles
 * JSON fields (retryAfter / retry_after / waitSeconds) and prose such as
 * "retry after 32 seconds", "try again in 45s" or "wait 1 minute".
 * Returns null when nothing parseable is present.
 */
export function parseRetryAfterFromText(text: string | null | undefined): number | null {
  if (!text) return null;

  const jsonField = text.match(
    /"(?:retryAfter|retry_after|retryAfterSeconds|waitSeconds|wait_seconds)"\s*:\s*(\d+(?:\.\d+)?)/i,
  );
  if (jsonField) return clampRetrySeconds(Number(jsonField[1]));

  const prose = text.match(
    /(?:retry|try again|wait|available|reset)[^0-9]{0,40}(\d+(?:\.\d+)?)\s*(seconds?|secs?|s\b|minutes?|mins?|m\b)/i,
  );
  if (prose) {
    const value = Number(prose[1]);
    const unit = prose[2].toLowerCase();
    return clampRetrySeconds(unit.startsWith('m') ? value * 60 : value);
  }

  return null;
}

/**
 * Parse an HTTP Retry-After header: either delta-seconds or an HTTP date.
 * `nowMs` is injectable for tests.
 */
export function parseRetryAfterHeader(
  value: string | null | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return clampRetrySeconds(Number(trimmed));
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) return clampRetrySeconds((dateMs - nowMs) / 1000);
  return null;
}

/** Milliseconds to wait before the next free request may start. */
export function computeFreeSlotWaitMs(
  lastStartedAtMs: number | null,
  nowMs: number,
  intervalSeconds: number = FREE_INTERVAL_SECONDS,
): number {
  if (lastStartedAtMs === null) return 0;
  return Math.max(0, lastStartedAtMs + intervalSeconds * 1000 - nowMs);
}

export interface SequentialQueueHooks<T> {
  /** Called before each item starts (index is 0-based). */
  onItemStart?: (item: T, index: number, total: number) => void;
  /** Return true to stop before starting the next item. */
  shouldStop?: () => boolean;
}

/**
 * Run async work strictly one item at a time, in order — the free
 * provider allows a single in-flight image. A failed item never blocks
 * the rest of the queue; results keep input order with per-item outcome.
 */
export async function runSequentialQueue<T, R>(
  items: T[],
  worker: (item: T, index: number) => Promise<R>,
  hooks: SequentialQueueHooks<T> = {},
): Promise<Array<{ status: 'fulfilled'; value: R } | { status: 'rejected'; reason: unknown }>> {
  const results: Array<
    { status: 'fulfilled'; value: R } | { status: 'rejected'; reason: unknown }
  > = [];
  for (let index = 0; index < items.length; index += 1) {
    if (hooks.shouldStop?.()) break;
    hooks.onItemStart?.(items[index], index, items.length);
    try {
      results.push({ status: 'fulfilled', value: await worker(items[index], index) });
    } catch (reason) {
      results.push({ status: 'rejected', reason });
    }
  }
  return results;
}
