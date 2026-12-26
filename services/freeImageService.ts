import {
  FREE_INTERVAL_SECONDS,
  buildPollinationsUrl,
  computeFreeSlotWaitMs,
  isFreeLimitStatus,
  parseRetryAfterFromText,
  parseRetryAfterHeader,
} from '../lib/pollinations';

/**
 * Concept-only generation via Pollinations Classic: free, no signup,
 * key or payment. Text-to-image only — faces are generic AI-generated
 * people and do NOT match any uploaded photo. The UI labels this mode
 * "concept only, faces not matched" everywhere it appears.
 *
 * Anonymous limit is about one image per 45 seconds per IP; requests
 * are spaced proactively and 402/429 responses are retried after a
 * visible countdown.
 */

export interface FreeImageResult {
  url: string;
  /** True when the image was fetched as a blob (download/contact-sheet safe). */
  isBlobUrl: boolean;
}

const REQUEST_TIMEOUT_MS = 120_000;
const MAX_RATE_LIMIT_RETRIES = 8;

let lastRequestStartedAt: number | null = null;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('Cancelled'));
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(signal.reason ?? new Error('Cancelled'));
      },
      { once: true },
    );
  });
}

/** Wait with a per-second countdown callback. */
async function countdown(
  seconds: number,
  onWait: (secondsLeft: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  let left = Math.ceil(seconds);
  while (left > 0) {
    onWait(left);
    await sleep(1000, signal);
    left -= 1;
  }
}

function timeoutSignal(ms: number, parent?: AbortSignal): AbortSignal {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(new Error('timeout')), ms);
  controller.signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener('abort', () => controller.abort(parent.reason), { once: true });
  }
  return controller.signal;
}

/** Verify a remote image actually loads in an <img> (CORS-free path). */
function probeImage(url: string, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), 60_000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener('abort', () => resolve(false), { once: true });
    img.src = url;
  });
}

export async function generateConceptImage(
  prompt: string,
  seed: number,
  onWait: (secondsLeft: number) => void,
  signal?: AbortSignal,
): Promise<FreeImageResult> {
  const url = buildPollinationsUrl(prompt, seed);

  // Respect the anonymous 1-per-~45s limit before starting.
  const slotWaitMs = computeFreeSlotWaitMs(lastRequestStartedAt, Date.now());
  if (slotWaitMs > 0) {
    await countdown(slotWaitMs / 1000, onWait, signal);
  }

  for (let attempt = 0; ; attempt += 1) {
    lastRequestStartedAt = Date.now();
    let response: Response;
    try {
      response = await fetch(url, { signal: timeoutSignal(REQUEST_TIMEOUT_MS, signal) });
    } catch (error) {
      if (signal?.aborted) throw error;
      // Likely CORS or a network failure. The image may still load via
      // an <img> tag; verify before claiming success.
      if (await probeImage(url, signal)) return { url, isBlobUrl: false };
      throw new Error('The free concept generator could not be reached. Check your connection and retry.');
    }

    if (isFreeLimitStatus(response.status)) {
      const bodyText = await response.text().catch(() => '');
      const retryAfter =
        parseRetryAfterHeader(response.headers.get('retry-after')) ??
        parseRetryAfterFromText(bodyText) ??
        FREE_INTERVAL_SECONDS;
      if (attempt >= MAX_RATE_LIMIT_RETRIES) {
        throw new Error(
          'The free concept generator is rate-limited right now (about 1 image every 45 seconds). Please retry in a minute.',
        );
      }
      await countdown(retryAfter, onWait, signal);
      continue;
    }

    if (!response.ok) {
      throw new Error(`The free concept generator failed (HTTP ${response.status}). Please retry.`);
    }

    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size === 0) {
      throw new Error('The free concept generator returned no image. Please retry.');
    }
    return { url: URL.createObjectURL(blob), isBlobUrl: true };
  }
}
