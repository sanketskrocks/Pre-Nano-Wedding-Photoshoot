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
 * Face-matched generation through free Hugging Face Spaces, in chain
 * order: FireRed-Image-Edit-1.0-Fast (both-faces edit, base64 in/out)
 * -> FLUX.2 [klein] 9B (realism) -> DreamO -> Qwen-Image-Edit-2511-Fast
 * -> PuLID-FLUX -> PuLID-SDXL / PhotoMaker V2 batch fill. No signup, key or payment: anonymous Gradio queue API from the
 * browser. CORS verified live — the Spaces reflect the Pages origin.
 *
 * Per-frame providers make one call per frame (varied seed + pose);
 * anonymous ZeroGPU quota is ~2 GPU-minutes/day per visitor, so a
 * provider may refuse mid-set — the chain moves to the next provider
 * for the remaining frames and partial results are kept and shown.
 * Concept/random faces are never substituted silently.
 *
 * The uploaded photo is sent to whichever Space(s) run — the UI asks
 * for consent naming them before this is ever called.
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
  /** One slot per requested frame; null where every provider refused. */
  frames: (IdentityFrameOutcome | null)[];
  /** Providers that produced at least one frame, in chain order. */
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

/**
 * FireRed takes the photo inline as base64 and sizes its output from
 * the input aspect, so normalise to a 768x1152 portrait JPEG first
 * (cover-crop anchored to the upper third, where faces usually are).
 * Falls back to the original photo as a data URI if canvas decoding
 * is unavailable — the edit still runs, just at the photo's aspect.
 */
async function photoToPortraitDataUri(photo: Blob): Promise<string> {
  const toDataUri = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('Photo read failed.'));
      reader.readAsDataURL(blob);
    });
  try {
    const bitmap = await createImageBitmap(photo);
    const targetW = 768;
    const targetH = 1152;
    const scale = Math.max(targetW / bitmap.width, targetH / bitmap.height);
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(bitmap, (targetW - drawW) / 2, (targetH - drawH) / 3, drawW, drawH);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.92),
    );
    if (!blob) throw new Error('Canvas encode failed.');
    return await toDataUri(blob);
  } catch {
    return toDataUri(photo);
  }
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
  if (remoteUrl.startsWith('data:image/')) return remoteUrl; // FireRed inline frame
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
 * Prompt actually sent to a provider for one frame / one batch —
 * provider-tuned variants live in lib/identity.ts (pure, tested).
 */
const promptFor = buildProviderPrompt;

/**
 * Generate face-matched frames through the provider chain.
 * `framePrompts` carries one pose prompt per frame (per-frame engines);
 * `setPrompt` is the whole-set prompt for the batch tail. `onFrame`
 * fires as each frame lands so partial results show immediately.
 * Throws only when NO frame could be generated.
 */
export async function generateFaceMatchedImages(options: {
  photo: Blob;
  framePrompts: string[];
  /** Structured per-frame briefs for model-shaped provider prompts. */
  frameBriefs?: FrameBrief[];
  couple?: CoupleType;
  setPrompt: string;
  seed: number;
  onProgress: (progress: IdentityProgress) => void;
  onFrame?: (frameIndex: number, frame: IdentityFrameOutcome) => void;
  signal?: AbortSignal;
}): Promise<IdentityResult> {
  const { photo, framePrompts, frameBriefs, couple, setPrompt, seed, onProgress, onFrame, signal } = options;
  const frameCount = framePrompts.length;
  const uploadedPaths = new Map<string, Promise<string>>();

  const uploadedPathFor = (provider: IdentityProvider): Promise<string> => {
    let pending = uploadedPaths.get(provider.id);
    if (!pending) {
      onProgress({
        providerLabel: provider.label,
        message: `Uploading your photo to ${provider.shortLabel}…`,
      });
      // FireRed takes base64 inline (no Gradio file upload); the
      // "path" slot then carries the portrait data URI.
      pending =
        provider.inputMode === 'base64'
          ? photoToPortraitDataUri(photo)
          : uploadPhoto(provider, photo, signal);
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
      // FireRed safety block returns {image: "", status: "blocked"}.
      const status = Array.isArray(output)
        ? (output[0] as { status?: string; message?: string } | null)?.status
        : undefined;
      if (status === 'blocked') {
        throw new IdentityGenerationError('blocked by safety filter');
      }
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
    attemptBatch: (provider, frameIndices) =>
      runCall(provider, setPrompt, seed, frameIndices.length),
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
          message: `${provider.shortLabel} could not run this (free GPU limit) — trying the next free service for the remaining frame${remaining === 1 ? '' : 's'}…`,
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
      last instanceof Error ? last.message : 'All free face-matching services failed.',
    );
  }

  const providerLabels = [...new Set(frames.flatMap((f) => (f ? [f.providerLabel] : [])))];
  const partialError =
    made < frameCount
      ? `Only ${made} of ${frameCount} frames could be generated — the free GPU ` +
        'allowance (about 2 minutes per day per visitor) ran out across the ' +
        'services. Your finished frames are kept; retry the missing ones later ' +
        '(quota resets roughly 24 hours after first use).'
      : null;
  return { frames, providerLabels, partialError };
}
