/**
 * Face-matched generation via ONE free engine (v0.9.7, maintainer
 * decision 2026-12-30): FireRed-Image-Edit-1.0-Fast (prithivMLmods Space).
 * Mixing engines in one set made faces inconsistent between frames
 * (live 2026-12-29: FireRed+DreamO gender flip), so there is no
 * fallback chain and no silent engine substitution. If FireRed's free
 * ZeroGPU quota (~2 GPU-min/day per visitor IP, resets ~24h after
 * first use) refuses mid-set, finished frames are kept, the missing
 * ones are reported honestly, and the user retries later.
 * FireRed edits from the whole photo, so both faces are kept
 * best-effort — never guaranteed exact. Concept/random faces are
 * NEVER substituted. Network code: services/identityService.ts.
 */

import { coupleInstruction, type CoupleType, type FrameBrief } from './prompt';

export type IdentityProviderId = 'firered';

export interface IdentityProvider {
  id: IdentityProviderId;
  label: string;
  shortLabel: string;
  baseUrl: string;
  endpoint: string;
  spaceUrl: string;
  /** Whole-photo edit: both faces best-effort, never guaranteed. */
  preservesBothFaces: boolean;
  /** Photo sent inline as base64 JSON (no upload endpoint). */
  inputMode: 'base64';
}

export const IDENTITY_PROVIDERS: IdentityProvider[] = [
  {
    id: 'firered',
    label: 'FireRed-Image-Edit-1.0-Fast (Hugging Face Space by prithivMLmods)',
    shortLabel: 'FireRed Image Edit',
    baseUrl: 'https://prithivmlmods-firered-image-edit-1-0-fast.hf.space',
    endpoint: 'edit_image',
    spaceUrl: 'https://huggingface.co/spaces/prithivMLmods/FireRed-Image-Edit-1.0-Fast',
    preservesBothFaces: true,
    inputMode: 'base64',
  },
];

/** Names every Space the photo may be uploaded to (consent/privacy copy). */
export const IDENTITY_SPACE_NAMES =
  'FireRed-Image-Edit-1.0-Fast by prithivMLmods';

/** Photorealism block appended to the FireRed edit prompt. */
export const PHOTOREALISM_BLOCK =
  'Real unretouched matte skin, never waxy or plastic: visible pores, ' +
  'fine lines, slight uneven tone and small natural blemishes kept, no ' +
  'airbrushing or beauty filter, individual hair strands, candid ' +
  'mid-moment expressions, true-to-life colour with restrained ' +
  'saturation, realistic fabric weave, sharp focus on the faces, ' +
  'photographed like a well-exposed RAW wedding photograph.';

/**
 * Frontal-face direction: identity transfer is only verifiable (and
 * strongest) when faces look at the camera. Profile shots hid the
 * match in testing, so cap the angle at three-quarter.
 */
export const FRONTAL_FACE_INSTRUCTION =
  'Both people look directly at the camera with faces clearly visible, ' +
  'front-facing or at most a gentle three-quarter turn, never in profile, ' +
  'faces large in the frame and in sharp focus.';

/**
 * Precise FireRed prompt (v0.9.4 craft, kept): Picture 1 identity source,
 * explicit keep-unchanged invariants (face geometry, gender, hair,
 * skin tone, age, marks), change-only scene items, finish + avoid.
 * Couple composition is user-stated (selector) and injected exactly.
 */

const KEEP_BOTH =
  'KEEP UNCHANGED — both people exactly as in Picture 1: identical face ' +
  'geometry (eyes, nose, lips, jawline, cheekbones), age, gender, hairstyle, hairline, ' +
  'skin tone, build, marks. Never beautify, feminise or masculinise either ' +
  'person, add a bob/fringe, or swap/merge their identities.';

const KEEP_MAIN =
  'Preserve the main person exactly as in Picture 1: identical face geometry ' +
  '(eyes, nose, lips, jawline, cheekbones), age, gender, hairstyle, hair ' +
  'length, parting, hairline, skin tone, build, distinctive marks — never ' +
  'beautified, slimmed, feminised or masculinised, no bob or fringe added.';

const PARTNER_SPLIT =
  'The partner is a clearly different person, own face and hairstyle, never ' +
  'a copy, twin or gender-swapped main person.';

const FINISH =
  'Unretouched photograph: matte skin, visible pores, natural ' +
  'blemishes, hair strands, candid smiles, fabric weave, true-to-life ' +
  'RAW colour, faces sharp.';

const AVOID =
  'Avoid: waxy/plastic skin, airbrushing, twins, same hairstyle, gender swap, ' +
  'fused fingers, stiff grin, oversaturation, text, watermark.';

function trimWords(text: string, max: number): string {
  return text.split(/\s+/).filter(Boolean).slice(0, max).join(' ').replace(/[,;:]$/, '');
}

/**
 * FireRed-Image-Edit: Picture 1 is the only identity source; explicit
 * KEEP UNCHANGED invariants first, then CHANGE ONLY scene items.
 * Couple selector states Person 1/Person 2 exactly — the 2026-12-29
 * gender flip predated the selector; live retest must prove it fixes it.
 */
export function buildFireRedEditPrompt(brief: FrameBrief): string {
  return [
    'Picture 1 is the only identity source. Edit it into a new vertical 9:16 pre-wedding photograph.',
    coupleInstruction(brief.couple),
    KEEP_BOTH,
    `CHANGE ONLY: location to ${trimWords(brief.location, 9)}; wardrobe to ${trimWords(brief.wardrobe, 9)}; ` +
      `action to ${trimWords(brief.action, 20)}; framing to ${trimWords(brief.shot, 10)}; ` +
      `lighting to ${brief.lighting.charAt(0).toLowerCase()}${brief.lighting.slice(1)}. ` +
      'Both faces front or gentle three-quarter to camera, never in profile; one simple hand action only, relaxed hands.',
    FINISH,
    AVOID,
  ].join('\n');
}

/**
 * Legacy wrappers (bare base prompt, no structured brief): keep the
 * identity/frontal/realism assertions for callers without a brief.
 */
export function buildEditFramePrompt(basePrompt: string, couple: CoupleType = 'woman-man'): string {
  const base = basePrompt.trim();
  const realism = base.includes('visible pores') ? '' : `\n${PHOTOREALISM_BLOCK}`;
  return (
    'Edit this photo into a new pre-wedding photograph. ' + coupleInstruction(couple) + ' ' +
    'Keep both people exactly the same: identical faces, gender ' +
    'presentation, hairstyles and hair length, skin tone and build as in ' +
    'the original photo — do not change, beautify or slim their faces, do ' +
    'not feminise or masculinise either person, do not add a bob or fringe, ' +
    'and do not swap their identities or hairstyles. ' +
    'Change only the location, outfits, pose, lighting and camera framing ' +
    'to match this brief:\n' +
    `${base}${base.includes('never in profile') ? '' : `\n${FRONTAL_FACE_INSTRUCTION}`}${realism}`
  );
}

/** The exact prompt sent to FireRed: precise brief prompt, or legacy wrapper. */
export function buildProviderPrompt(
  _provider: IdentityProvider,
  basePrompt: string,
  brief?: FrameBrief,
  couple: CoupleType = brief?.couple ?? 'woman-man',
): string {
  return brief ? buildFireRedEditPrompt(brief) : buildEditFramePrompt(basePrompt, couple);
}

function clampSeed(seed: number, max: number): number {
  return Math.abs(Math.floor(seed)) % max;
}

/**
 * FireRed-Image-Edit-1.0-Fast /edit_image argument order (verified
 * /gradio_api/info 2026-12-27): images_b64_json (JSON string of
 * base64 data-URI list, no upload), prompt, seed, randomize,
 * guidance, steps. Frontend defaults guidance 1.0 / steps 4; GPU
 * duration request only ~10s/frame, fitting anonymous quota.
 */
export function buildFireRedEditData(prompt: string, imageDataUri: string, seed: number): unknown[] {
  return [
    JSON.stringify([imageDataUri]),
    prompt,
    clampSeed(seed, 2_147_483_647),
    false,
    1.0, // guidance (Space frontend default)
    4, // steps (fast model)
  ];
}

/** Payload builder dispatch used by the service (FireRed only). */
export function buildProviderData(
  _provider: IdentityProvider,
  prompt: string,
  imageDataUri: string,
  seed: number,
  _samples: number,
): unknown[] {
  return buildFireRedEditData(prompt, imageDataUri, seed);
}

export type IdentityErrorKind = 'quota' | 'face' | 'blocked' | 'other';

/**
 * Classify a provider failure. A missing/empty detail is the observed
 * ZeroGPU quota refusal shape (SSE `event: error / data: null`), so it
 * classifies as quota rather than a mystery error.
 */
export function classifyIdentityError(message: string | null | undefined): IdentityErrorKind {
  if (!message || !message.trim() || message.trim() === 'null') return 'quota';
  if (/zerogpu|quota|runs limit|gpu limit|exceeded.*limit|too many requests|rate.?limit/i.test(message)) {
    return 'quota';
  }
  if (/no face|face.*not.*detect|could not detect|face.*not.*found/i.test(message)) return 'face';
  if (/blocked|safety|content policy|not allowed/i.test(message)) return 'blocked';
  return 'other';
}

/** True when an error message is the ZeroGPU anonymous-quota refusal. */
export function isQuotaError(message: string | null | undefined): boolean {
  return classifyIdentityError(message) === 'quota' && Boolean(message?.trim());
}

export const QUOTA_EXPLANATION =
  'FireRed Image Edit runs on a shared free GPU pool of about ' +
  '2 minutes per day for each visitor, and that allowance is used up for now ' +
  '(it resets roughly 24 hours after first use). Nothing was charged. ' +
  'Try again later — or use Concept-only mode meanwhile, noting concept ' +
  'frames do not match your faces.';

/** Honest, user-facing explanation for identity-generation failures. */
export function friendlyIdentityError(message: string | null | undefined): string {
  const kind = classifyIdentityError(message);
  if (kind === 'quota') return QUOTA_EXPLANATION;
  if (kind === 'blocked') {
    return 'FireRed Image Edit blocked that request on its safety filter. Try a different scene or photo.';
  }
  if (kind === 'face') {
    return 'No clear face was found in that photo. Upload a clear, front-facing photo where the main face is large and sharp.';
  }
  return message?.trim()
    ? `Face-matched generation failed: ${message.trim()}`
    : 'Face-matched generation failed. Please try again.';
}

/** Error carrying its classification so the chain can decide to move on. */
export class IdentityGenerationError extends Error {
  readonly kind: IdentityErrorKind;
  readonly quota: boolean;
  constructor(message: string) {
    super(friendlyIdentityError(message));
    this.name = 'IdentityGenerationError';
    this.kind = classifyIdentityError(message);
    this.quota = this.kind === 'quota';
  }
}

export function errorKindOf(error: unknown): IdentityErrorKind {
  if (error instanceof IdentityGenerationError) return error.kind;
  return classifyIdentityError(error instanceof Error ? error.message : null);
}

interface FileDataLike {
  path?: unknown;
  url?: unknown;
}

/**
 * Extract image URLs from a Gradio endpoint output of unknown shape
 * (nested arrays/objects of FileData). Relative paths become
 * {base}/gradio_api/file={path} URLs.
 */
export function extractImageUrls(output: unknown, baseUrl: string): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      if (/^data:image\/(png|jpe?g|webp);base64,/i.test(value) && !seen.has(value)) {
        seen.add(value);
        urls.push(value);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (value && typeof value === 'object') {
      const file = value as FileDataLike;
      let url: string | null = null;
      if (typeof file.url === 'string' && file.url) {
        url = file.url;
      } else if (typeof file.path === 'string' && file.path) {
        url = `${baseUrl}/gradio_api/file=${file.path}`;
      }
      if (url && /\.(png|jpe?g|webp)(\?|$)/i.test(url) && !seen.has(url)) {
        seen.add(url);
        urls.push(url);
      }
      Object.values(value).forEach(visit);
    }
  };
  visit(output);
  return urls;
}

/** FireRed returns {image: data-uri, seed, status} (maybe wrapped in array); blocked status = safety refusal. */
export function isBlockedOutput(output: unknown): boolean {
  const check = (v: unknown): boolean => {
    if (Array.isArray(v)) return v.some(check);
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (o.status === 'blocked') return true;
      return Object.values(o).some(check);
    }
    return false;
  };
  return check(output);
}
export function extractProviderImageUrls(
  _provider: IdentityProvider,
  output: unknown,
  baseUrl: string,
): string[] {
  if (isBlockedOutput(output)) return [];
  return extractImageUrls(output, baseUrl);
}

export interface ChainFrameResult {
  url: string;
  provider: IdentityProvider;
}

export interface ChainOutcome {
  /** One slot per requested frame; null where every provider refused. */
  frames: (ChainFrameResult | null)[];
  /** Last error seen per provider that failed, for honest reporting. */
  failures: { provider: IdentityProvider; error: unknown }[];
}

/**
 * Single-engine frame runner (pure orchestration; network attempt
 * injected). One FireRed call per frame; on quota/no-face/blocked
 * refusal stop — finished frames kept, missing reported honestly,
 * no other engine substituted.
 */
export async function runIdentityChain(options: {
  frameCount: number;
  providers: IdentityProvider[];
  attemptFrame: (provider: IdentityProvider, frameIndex: number) => Promise<string>;
  onFrame?: (frameIndex: number, result: ChainFrameResult) => void;
  onProviderFailure?: (provider: IdentityProvider, error: unknown, remaining: number) => void;
  isAborted?: () => boolean;
}): Promise<ChainOutcome> {
  const frames: (ChainFrameResult | null)[] = Array.from({ length: options.frameCount }, () => null);
  const failures: ChainOutcome['failures'] = [];
  const remaining = () => frames.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);

  for (const provider of options.providers) {
    let todo = remaining();
    if (todo.length === 0) break;
    if (options.isAborted?.()) break;

    for (const frameIndex of todo) {
      if (options.isAborted?.()) break;
      try {
        const url = await options.attemptFrame(provider, frameIndex);
        const result = { url, provider };
        frames[frameIndex] = result;
        options.onFrame?.(frameIndex, result);
      } catch (error) {
        if (options.isAborted?.()) throw error;
        failures.push({ provider, error });
        options.onProviderFailure?.(provider, error, remaining().length);
        // Quota/no-face refusals will repeat: stop, keep partials.
        if (errorKindOf(error) !== 'other') break;
      }
    }
    todo = remaining();
    if (todo.length === 0) break;
  }

  return { frames, failures };
}

export interface SseEvent {
  event: string;
  data: string;
}

/** Parse complete SSE blocks from a buffer; returns events + remainder. */
export function parseSseBuffer(buffer: string): { events: SseEvent[]; rest: string } {
  const events: SseEvent[] = [];
  let rest = buffer;
  let index = rest.indexOf('\n\n');
  while (index >= 0) {
    const block = rest.slice(0, index);
    rest = rest.slice(index + 2);
    let event = 'message';
    const dataLines: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length > 0) events.push({ event, data: dataLines.join('\n') });
    index = rest.indexOf('\n\n');
  }
  return { events, rest };
}
