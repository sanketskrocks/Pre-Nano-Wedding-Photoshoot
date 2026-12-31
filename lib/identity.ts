/**
 * Face-matched generation via ONE free engine, ONE frame at a time
 * (v0.9.8, maintainer decision 2026-12-31): Qwen-Image-Edit-2511-Fast
 * (linoyts Space) — best both-face quality in the engine study.
 * FireRed (v0.9.7) was rejected live by the maintainer: quality worst,
 * faces not matching. Qwen charges ~60s GPU per frame against the
 * ~120s/day anonymous ZeroGPU allowance, so a 4-frame set could never
 * fit (0 frames live 2026-12-29/30) — but ONE frame fits, twice a
 * day per visitor. Generate one, regenerate for another. No fallback
 * chain, no silent substitution. Qwen edits from the whole photo, so
 * both faces are kept best-effort — an exact replica is the aim,
 * never a guarantee. Concept/random faces are NEVER substituted.
 * Network code: services/identityService.ts.
 */

import { coupleInstruction, type CoupleType, type FrameBrief } from './prompt';

export type IdentityProviderId = 'qwen2511fast';

export interface IdentityProvider {
  id: IdentityProviderId;
  label: string;
  shortLabel: string;
  baseUrl: string;
  endpoint: string;
  spaceUrl: string;
  /** Whole-photo edit: both faces best-effort, never guaranteed. */
  preservesBothFaces: boolean;
  /** Photo uploaded via Gradio /upload, referenced by server path. */
  inputMode: 'upload';
}

export const IDENTITY_PROVIDERS: IdentityProvider[] = [
  {
    id: 'qwen2511fast',
    label: 'Qwen-Image-Edit-2511-Fast (Hugging Face Space by linoyts)',
    shortLabel: 'Qwen Image Edit 2511',
    baseUrl: 'https://linoyts-qwen-image-edit-2511-fast.hf.space',
    endpoint: 'infer',
    spaceUrl: 'https://huggingface.co/spaces/linoyts/Qwen-Image-Edit-2511-Fast',
    preservesBothFaces: true,
    inputMode: 'upload',
  },
];

/** Names every Space the photo may be uploaded to (consent/privacy copy). */
export const IDENTITY_SPACE_NAMES =
  'Qwen-Image-Edit-2511-Fast by linoyts';

/** Photorealism block appended to the Qwen edit prompt. */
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
 * Precise Qwen prompt (v0.9.4 craft, kept): Picture 1 identity source,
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
 * Qwen-Image-Edit-2511: Picture 1 is the only identity source;
 * explicit KEEP UNCHANGED invariants first, then CHANGE ONLY scene
 * items. Couple selector states Person 1/Person 2 exactly.
 */
export function buildQwenEditPrompt(brief: FrameBrief): string {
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

/** The exact prompt sent to Qwen: precise brief prompt, or legacy wrapper. */
export function buildProviderPrompt(
  _provider: IdentityProvider,
  basePrompt: string,
  brief?: FrameBrief,
  couple: CoupleType = brief?.couple ?? 'woman-man',
): string {
  return brief ? buildQwenEditPrompt(brief) : buildEditFramePrompt(basePrompt, couple);
}

function clampSeed(seed: number, max: number): number {
  return Math.abs(Math.floor(seed)) % max;
}

/**
 * Qwen-Image-Edit-2511-Fast /infer argument order (verified
 * /gradio_api/info, engine study 2026-12-26): gallery input
 * [{image:{path},caption:null}] (path from /gradio_api/upload),
 * prompt, seed, randomize, true_guidance, steps, height, width,
 * rewrite_prompt. Fast 4-step Lightning settings, guidance 1.0,
 * portrait 768x1152. GPU duration request ~60s/frame: ONE frame
 * fits the ~120s/day anonymous allowance twice over; a 4-frame
 * set (240s) never could.
 */
export function buildQwenEditData(prompt: string, uploadedPath: string, seed: number): unknown[] {
  return [
    [{ image: { path: uploadedPath }, caption: null }],
    prompt,
    clampSeed(seed, 2_147_483_647),
    false, // randomize seed
    1.0, // true guidance (fast model)
    4, // steps (Lightning)
    1152, // height
    768, // width
    false, // rewrite prompt
  ];
}

/** Payload builder dispatch used by the service (Qwen only). */
export function buildProviderData(
  _provider: IdentityProvider,
  prompt: string,
  uploadedPath: string,
  seed: number,
  _samples: number,
): unknown[] {
  return buildQwenEditData(prompt, uploadedPath, seed);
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
  'Qwen Image Edit runs on a shared free GPU pool: about 2 quality ' +
  'frames per day for each visitor (each frame uses about a minute of ' +
  'the roughly 2-minute daily allowance), and that allowance is used ' +
  'up for now (it resets roughly 24 hours after first use). Nothing ' +
  'was charged. Try again later — or use Concept-only mode meanwhile, ' +
  'noting concept frames do not match your faces.';

/** Honest, user-facing explanation for identity-generation failures. */
export function friendlyIdentityError(message: string | null | undefined): string {
  const kind = classifyIdentityError(message);
  if (kind === 'quota') return QUOTA_EXPLANATION;
  if (kind === 'blocked') {
    return 'Qwen Image Edit blocked that request on its safety filter. Try a different scene or photo.';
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

/** Blocked status anywhere in the output = safety refusal. */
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
 * injected). One Qwen call per frame (the app requests one frame
 * at a time); on quota/no-face/blocked refusal stop — finished
 * frames kept, missing reported honestly, no engine substituted.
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
