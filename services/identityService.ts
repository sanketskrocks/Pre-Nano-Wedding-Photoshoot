import {
  IDENTITY_PROVIDERS,
  IdentityGenerationError,
  buildProviderData,
  isBlockedOutput,
  buildProviderPrompt,
  extractProviderImageUrls,
  parseSseBuffer,
  runIdentityChain,
  type IdentityProvider,
} from '../lib/identity';
import type { CoupleType, FrameBrief } from '../lib/prompt';

/**
 * Face-matched generation through ONE free quality engine, ONE
 * frame at a time (v0.9.8): Qwen-Image-Edit-2511-Fast (linoyts
 * Space), ~60s GPU duration request per frame against the
 * ~120s/day anonymous ZeroGPU allowance — one frame fits, about
 * two per day per visitor; a 4-frame set never could. Anonymous
 * Gradio queue API from the browser — no signup, key or payment.
 * No fallback chain, no silent substitution; quota refusals are
 * reported honestly. Concept faces never substituted. Photo
 * uploaded only after UI consent naming the Space.
 */

export { IdentityGenerationError };

export interface IdentityProgress {
  providerLabel: string;
  message: string;
  frameIndex?: number;
  /** Staged progress for that frame: queued 15, generating 55, downloading 90. */
  percent?: number;
}

export interface IdentityFrameOutcome {
  url: string;
  providerLabel: string;
  providerShortLabel: string;
}

export interface IdentityResult {
  /** One slot per requested frame; null where Qwen refused. */
  frames: (IdentityFrameOutcome | null)[];
  /** Engine(s) that produced frames (Qwen only). */
  providerLabels: string[];
  /** Honest explanation when some (not all) frames could not be made. */
  partialError: string | null;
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

/**
 * Portrait-normalise to 768x1152 (cover-crop, upper-third anchor to
 * keep faces) so Qwen edits a clean vertical reference. Falls back
 * to the original photo.
 */
async function portraitBlob(photo: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(photo);
    const targetW = 768;
    const targetH = 1152;
    const scale = Math.max(targetW / bitmap.width, targetH / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.drawImage(bitmap, (targetW - w) / 2, Math.min(0, (targetH - h) / 3), w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92),
    );
    return blob ?? photo;
  } catch {
    return photo;
  }
}

/** Upload the photo to the Space (Gradio /upload); returns server path. */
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
    throw new Error(`${provider.shortLabel} refused the photo upload (HTTP ${response.status}).`);
  }
  const paths = (await response.json()) as unknown;
  const path = Array.isArray(paths) ? paths[0] : null;
  if (typeof path !== 'string' || !path) {
    throw new Error(`${provider.shortLabel} returned no upload path.`);
  }
  return path;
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
    throw new Error(`${provider.shortLabel} refused the request (HTTP ${response.status}).`);
  }
  const body = (await response.json()) as { event_id?: string };
  if (!body.event_id) throw new Error(`${provider.shortLabel} returned no queue event.`);
  return body.event_id;
}

/**
 * Stream queue events until complete/error. The SSE connection can drop
 * (observed live); reconnecting to the same event replays its state.
 * A bare `event: error / data: null` is the ZeroGPU quota refusal —
 * IdentityGenerationError classifies the empty detail as quota.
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
            throw new IdentityGenerationError(detail);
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

/**
 * Prompt actually sent to Qwen — precise wording in lib/identity.ts.
 */
const promptFor = buildProviderPrompt;

/**
 * Generate face-matched frame(s) with Qwen only — the app asks for
 * ONE frame at a time. `onFrame` fires as each frame lands.
 * Throws only when NO frame could be generated.
 */
export async function generateFaceMatchedImages(options: {
  photo: Blob;
  framePrompts: string[];
  /** Structured per-frame briefs for model-shaped provider prompts. */
  frameBriefs?: FrameBrief[];
  couple?: CoupleType;
  seed: number;
  onProgress: (progress: IdentityProgress) => void;
  onFrame?: (frameIndex: number, frame: IdentityFrameOutcome) => void;
  signal?: AbortSignal;
}): Promise<IdentityResult> {
  const { photo, framePrompts, frameBriefs, couple, seed, onProgress, onFrame, signal } = options;
  const frameCount = framePrompts.length;
  let uploadedPath: Promise<string> | null = null;

  const pathFor = (provider: IdentityProvider): Promise<string> => {
    if (!uploadedPath) {
      onProgress({
        providerLabel: provider.label,
        message: `Uploading your photo to ${provider.shortLabel}…`,
      });
      uploadedPath = portraitBlob(photo).then((blob) => uploadPhoto(provider, blob, signal));
    }
    return uploadedPath;
  };

  const runCall = async (
    provider: IdentityProvider,
    basePrompt: string,
    callSeed: number,
    samples: number,
    frameIndex?: number,
  ): Promise<string[]> => {
    const imagePath = await pathFor(provider);
    const data = buildProviderData(
      provider,
      promptFor(provider, basePrompt, frameIndex === undefined ? undefined : frameBriefs?.[frameIndex], couple),
      imagePath,
      callSeed,
      samples,
    );
    onProgress({
      providerLabel: provider.label,
      frameIndex,
      percent: 15,
      message:
        frameIndex === undefined
          ? `Queued on ${provider.shortLabel} (free GPU, anonymous)…`
          : `Queued on ${provider.shortLabel} — one quality frame, free GPU…`,
    });
    const eventId = await joinQueue(provider, data, signal);
    const output = await streamResult(
      provider,
      eventId,
      (message) => onProgress({ providerLabel: provider.label, frameIndex, percent: 55, message }),
      signal,
    );
    if (isBlockedOutput(output)) throw new IdentityGenerationError('blocked by safety filter');
    const remoteUrls = extractProviderImageUrls(provider, output, provider.baseUrl);
    if (remoteUrls.length === 0) {
      throw new Error(`${provider.shortLabel} finished but returned no image.`);
    }
    onProgress({ providerLabel: provider.label, frameIndex, percent: 90, message: 'Downloading your frame…' });
    return Promise.all(remoteUrls.slice(0, samples).map((url) => toDisplayUrl(url, signal)));
  };

  const outcome = await runIdentityChain({
    frameCount,
    providers: IDENTITY_PROVIDERS,
    isAborted: () => Boolean(signal?.aborted),
    attemptFrame: async (provider, frameIndex) => {
      const urls = await runCall(
        provider,
        framePrompts[frameIndex],
        seed + frameIndex * 7919,
        1,
        frameIndex,
      );
      return urls[0];
    },
    onFrame: (frameIndex, result) =>
      onFrame?.(frameIndex, {
        url: result.url,
        providerLabel: result.provider.label,
        providerShortLabel: result.provider.shortLabel,
      }),
    onProviderFailure: (provider, _error, remaining) => {
      if (remaining > 0) {
        onProgress({
          providerLabel: provider.label,
          message: `${provider.shortLabel} could not run this (free GPU limit). Retry later after quota resets — about 2 quality frames per day are free.`,
        });
      }
    },
  });

  const frames: (IdentityFrameOutcome | null)[] = outcome.frames.map((frame) =>
    frame
      ? {
          url: frame.url,
          providerLabel: frame.provider.label,
          providerShortLabel: frame.provider.shortLabel,
        }
      : null,
  );
  const made = frames.filter((frame) => frame !== null).length;

  if (made === 0) {
    const quotaFailure = outcome.failures.find(
      (failure) => failure.error instanceof IdentityGenerationError && failure.error.quota,
    );
    const last = outcome.failures[outcome.failures.length - 1]?.error;
    if (quotaFailure?.error instanceof IdentityGenerationError) throw quotaFailure.error;
    if (last instanceof IdentityGenerationError) throw last;
    throw new IdentityGenerationError(
      last instanceof Error ? last.message : 'Qwen Image Edit failed.',
    );
  }

  const providerLabels = [...new Set(frames.flatMap((f) => (f ? [f.providerLabel] : [])))];
  const partialError =
    made < frameCount
      ? 'That frame could not be generated — the free GPU allowance ' +
        '(about 2 quality frames per day per visitor) ran out. ' +
        'Retry later (quota resets roughly 24 hours after first use).'
      : null;
  return { frames, providerLabels, partialError };
}
