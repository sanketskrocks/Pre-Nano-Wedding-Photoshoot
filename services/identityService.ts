import {
  IDENTITY_PROVIDERS,
  IdentityGenerationError,
  buildProviderData,
  buildProviderPrompt,
  extractProviderImageUrls,
  parseSseBuffer,
  runIdentityChain,
  type IdentityProvider,
} from '../lib/identity';
import type { CoupleType, FrameBrief } from '../lib/prompt';

/**
 * Face-matched generation through ONE free engine (v0.9.6):
 * Qwen-Image-Edit-2511-Fast (linoyts Space), anonymous Gradio queue
 * API from the browser — no signup, key or payment. No fallback
 * chain: mixing engines made faces inconsistent between frames.
 * One call per frame; if the free ZeroGPU quota (~2 GPU-min/day per
 * visitor) refuses mid-set, finished frames are kept and the
 * missing ones reported honestly. Concept faces never substituted.
 * Photo uploaded only after UI consent naming the Space.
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
    throw new Error(`Photo upload to ${provider.shortLabel} failed (HTTP ${response.status}).`);
  }
  const paths = (await response.json()) as unknown;
  if (!Array.isArray(paths) || typeof paths[0] !== 'string') {
    throw new Error(`Photo upload to ${provider.shortLabel} returned no file path.`);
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
 * Generate face-matched frames with Qwen only. `onFrame` fires as
 * each frame lands so partial results show immediately. Throws
 * only when NO frame could be generated.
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
  const uploadedPaths = new Map<string, Promise<string>>();

  const uploadedPathFor = (provider: IdentityProvider): Promise<string> => {
    let pending = uploadedPaths.get(provider.id);
    if (!pending) {
      onProgress({
        providerLabel: provider.label,
        message: `Uploading your photo to ${provider.shortLabel}…`,
      });
      pending = uploadPhoto(provider, photo, signal);
      uploadedPaths.set(provider.id, pending);
    }
    return pending;
  };

  const runCall = async (
    provider: IdentityProvider,
    basePrompt: string,
    callSeed: number,
    samples: number,
    frameIndex?: number,
  ): Promise<string[]> => {
    const uploadedPath = await uploadedPathFor(provider);
    const data = buildProviderData(
      provider,
      promptFor(provider, basePrompt, frameIndex === undefined ? undefined : frameBriefs?.[frameIndex], couple),
      uploadedPath,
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
          : `Frame ${frameIndex + 1} of ${frameCount} — queued on ${provider.shortLabel} (free GPU)…`,
    });
    const eventId = await joinQueue(provider, data, signal);
    const output = await streamResult(
      provider,
      eventId,
      (message) => onProgress({ providerLabel: provider.label, frameIndex, percent: 55, message }),
      signal,
    );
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
          message: `${provider.shortLabel} could not run this (free GPU limit) — keeping finished frames, ${remaining} frame${remaining === 1 ? '' : 's'} not generated. Retry later after quota resets.`,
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
      ? `Only ${made} of ${frameCount} frames could be generated — the free GPU ` +
        'allowance (about 2 minutes per day per visitor) ran out. ' +
        'Your finished frames are kept; retry the missing ones later ' +
        '(quota resets roughly 24 hours after first use).'
      : null;
  return { frames, providerLabels, partialError };
}
