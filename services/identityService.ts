import {
  IDENTITY_PROVIDERS,
  buildPhotoMakerData,
  buildPuLIDData,
  extractImageUrls,
  friendlyIdentityError,
  isQuotaError,
  parseSseBuffer,
  type IdentityProvider,
} from '../lib/identity';
import { buildPhotoMakerPrompt } from '../lib/prompt';

/**
 * Face-matched generation through free Hugging Face identity Spaces
 * (PuLID first, PhotoMaker V2 fallback). No signup, key or payment:
 * anonymous Gradio queue API from the browser. CORS verified live —
 * the Spaces reflect the GitHub Pages origin.
 *
 * Anonymous ZeroGPU quota is a small shared daily pool, so a run can be
 * refused; that error is surfaced honestly (friendlyIdentityError) and
 * the next provider is tried before giving up.
 *
 * The uploaded photo is sent to the Space for generation — the UI asks
 * for consent before this is ever called.
 */

export interface IdentityProgress {
  providerLabel: string;
  message: string;
}

export interface IdentityResult {
  /** Object URLs (blob:) when fetch succeeded, else remote URLs. */
  urls: string[];
  providerLabel: string;
}

export class IdentityGenerationError extends Error {
  readonly quota: boolean;
  constructor(message: string) {
    super(friendlyIdentityError(message));
    this.name = 'IdentityGenerationError';
    this.quota = isQuotaError(message);
  }
}

const UPLOAD_TIMEOUT_MS = 60_000;
const STREAM_TIMEOUT_MS = 10 * 60_000;
const MAX_STREAM_RECONNECTS = 6;

function timeoutSignal(ms: number, parent?: AbortSignal): AbortSignal {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(new Error('timeout')), ms);
  const clear = () => window.clearTimeout(timer);
  controller.signal.addEventListener('abort', clear, { once: true });
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener('abort', () => controller.abort(parent.reason), { once: true });
  }
  return controller.signal;
}

async function uploadPhoto(
  provider: IdentityProvider,
  photo: Blob,
  signal?: AbortSignal,
): Promise<string> {
  const form = new FormData();
  form.append('files', photo, 'reference.jpg');
  const response = await fetch(`${provider.baseUrl}/gradio_api/upload`, {
    method: 'POST',
    body: form,
    signal: timeoutSignal(UPLOAD_TIMEOUT_MS, signal),
  });
  if (!response.ok) {
    throw new Error(`Photo upload to ${provider.label} failed (HTTP ${response.status}).`);
  }
  const paths = (await response.json()) as unknown;
  if (!Array.isArray(paths) || typeof paths[0] !== 'string') {
    throw new Error(`Photo upload to ${provider.label} returned no file path.`);
  }
  return paths[0];
}

async function joinQueue(
  provider: IdentityProvider,
  data: unknown[],
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch(`${provider.baseUrl}/gradio_api/call/${provider.endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
    signal: timeoutSignal(UPLOAD_TIMEOUT_MS, signal),
  });
  if (!response.ok) {
    throw new Error(`${provider.label} refused the request (HTTP ${response.status}).`);
  }
  const body = (await response.json()) as { event_id?: string };
  if (!body.event_id) throw new Error(`${provider.label} returned no queue event.`);
  return body.event_id;
}

/**
 * Stream queue events until complete/error. The SSE connection can drop
 * (observed live); reconnecting to the same event replays its state.
 */
async function streamResult(
  provider: IdentityProvider,
  eventId: string,
  onProgress: (message: string) => void,
  signal?: AbortSignal,
): Promise<unknown> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= MAX_STREAM_RECONNECTS; attempt += 1) {
    try {
      const response = await fetch(
        `${provider.baseUrl}/gradio_api/call/${provider.endpoint}/${eventId}`,
        { signal: timeoutSignal(STREAM_TIMEOUT_MS, signal) },
      );
      if (!response.ok || !response.body) {
        throw new Error(`Queue stream failed (HTTP ${response.status}).`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSseBuffer(buffer);
        buffer = rest;
        for (const { event, data } of events) {
          if (event === 'complete') {
            return JSON.parse(data) as unknown;
          }
          if (event === 'error') {
            let detail = '';
            try {
              const parsed = JSON.parse(data) as { error?: string } | string | null;
              detail = typeof parsed === 'string' ? parsed : (parsed?.error ?? '');
            } catch {
              detail = data === 'null' ? '' : data;
            }
            throw new IdentityGenerationError(
              detail || 'The free GPU service refused this run (anonymous quota is very small).',
            );
          }
          if (event === 'heartbeat' || event === 'generating') {
            onProgress('Generating on the free GPU — this can take a minute or two…');
          }
        }
      }
      throw new Error('Queue stream ended before a result arrived.');
    } catch (error) {
      if (error instanceof IdentityGenerationError) throw error;
      if (signal?.aborted) throw error;
      lastError = error;
      onProgress('Connection hiccup — reconnecting to the free GPU queue…');
      await new Promise((resolve) => window.setTimeout(resolve, 3000));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Queue stream failed.');
}

/** Fetch a result image as a blob object URL; fall back to the remote URL. */
async function toDisplayUrl(remoteUrl: string, signal?: AbortSignal): Promise<string> {
  try {
    const response = await fetch(remoteUrl, { signal: timeoutSignal(UPLOAD_TIMEOUT_MS, signal) });
    if (!response.ok) return remoteUrl;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size === 0) return remoteUrl;
    return URL.createObjectURL(blob);
  } catch {
    // CORS or network failure: the <img> tag can still load it directly.
    // Contact-sheet export may then fail and says so honestly.
    return remoteUrl;
  }
}

async function runProvider(
  provider: IdentityProvider,
  photo: Blob,
  prompt: string,
  seed: number,
  samples: number,
  onProgress: (progress: IdentityProgress) => void,
  signal?: AbortSignal,
): Promise<string[]> {
  const progress = (message: string) => onProgress({ providerLabel: provider.label, message });
  progress(`Uploading your photo to ${provider.label}…`);
  const uploadedPath = await uploadPhoto(provider, photo, signal);
  const data =
    provider.id === 'pulid'
      ? buildPuLIDData(prompt, uploadedPath, seed, samples)
      : buildPhotoMakerData(buildPhotoMakerPrompt(prompt), uploadedPath, seed, samples);
  progress(`Queued on ${provider.label} (free GPU, anonymous)…`);
  const eventId = await joinQueue(provider, data, signal);
  const output = await streamResult(provider, eventId, progress, signal);
  const remoteUrls = extractImageUrls(output, provider.baseUrl);
  if (remoteUrls.length === 0) {
    throw new Error(`${provider.label} finished but returned no image.`);
  }
  progress('Downloading your frames…');
  return Promise.all(remoteUrls.slice(0, samples).map((url) => toDisplayUrl(url, signal)));
}

/**
 * Generate face-matched frames: PuLID first (one call, up to 4 samples),
 * PhotoMaker V2 if PuLID refuses (quota/error). Throws
 * IdentityGenerationError with an honest message when both fail.
 */
export async function generateFaceMatchedImages(
  photo: Blob,
  prompt: string,
  seed: number,
  samples: number,
  onProgress: (progress: IdentityProgress) => void,
  signal?: AbortSignal,
): Promise<IdentityResult> {
  let lastError: unknown = null;
  for (const provider of IDENTITY_PROVIDERS) {
    try {
      const urls = await runProvider(provider, photo, prompt, seed, samples, onProgress, signal);
      return { urls, providerLabel: provider.label };
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      onProgress({
        providerLabel: provider.label,
        message: `${provider.label} could not run this — trying the next free service…`,
      });
    }
  }
  if (lastError instanceof IdentityGenerationError) throw lastError;
  throw new IdentityGenerationError(
    lastError instanceof Error ? lastError.message : 'All free face-matching services failed.',
  );
}
