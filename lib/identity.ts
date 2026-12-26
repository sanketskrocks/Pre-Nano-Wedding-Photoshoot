/**
 * Face-matched generation via free Hugging Face identity Spaces — pure
 * helpers (unit-tested). Network code lives in
 * services/identityService.ts.
 *
 * Verified live 2026-12-26 (anonymous, CORS allows the GitHub Pages
 * origin): yanze/PuLID and TencentARC/PhotoMaker-V2 are running and
 * accept anonymous upload + queue join. Both run on ZeroGPU, whose
 * unauthenticated quota is a small shared daily pool (~2 min/day per
 * IP), so a run can be refused with a quota error — the UI must say so
 * honestly and offer the concept-only fallback. InstantID
 * (InstantX/InstantID) returned exactly that quota error in testing.
 *
 * Identity models preserve ONE identity (the largest/clearest face in
 * the uploaded photo). The partner in a couple frame is AI-generated;
 * the UI never claims both faces are matched.
 */

export interface IdentityProvider {
  id: 'pulid' | 'photomaker';
  label: string;
  baseUrl: string;
  endpoint: string;
  spaceUrl: string;
}

export const IDENTITY_PROVIDERS: IdentityProvider[] = [
  {
    id: 'pulid',
    label: 'PuLID (Hugging Face Space by yanze)',
    baseUrl: 'https://yanze-pulid.hf.space',
    endpoint: 'run',
    spaceUrl: 'https://huggingface.co/spaces/yanze/PuLID',
  },
  {
    id: 'photomaker',
    label: 'PhotoMaker V2 (Hugging Face Space by TencentARC)',
    baseUrl: 'https://tencentarc-photomaker-v2.hf.space',
    endpoint: 'generate_image',
    spaceUrl: 'https://huggingface.co/spaces/TencentARC/PhotoMaker-V2',
  },
];

export const IDENTITY_NEGATIVE_PROMPT =
  'flaws in the eyes, flaws in the face, lowres, low quality, worst quality, ' +
  'text, watermark, deformed, mutated, ugly, disfigured, bad hands, extra fingers, blurry';

/**
 * PuLID /run argument order (verified against /gradio_api/info):
 * main ID image, 3 auxiliary ID images, prompt, negative, CFG, samples,
 * seed, steps, height, width, ID scale, mode, ID mix.
 * One call returns up to 4 samples — important on the tiny anonymous
 * ZeroGPU quota: the whole set costs a single GPU run.
 */
export function buildPuLIDData(
  prompt: string,
  uploadedPath: string,
  seed: number,
  samples: number,
): unknown[] {
  return [
    { path: uploadedPath },
    null,
    null,
    null,
    prompt,
    IDENTITY_NEGATIVE_PROMPT,
    1.2, // CFG (recommended 1–1.5)
    Math.min(4, Math.max(1, Math.floor(samples))),
    Math.abs(Math.floor(seed)) % 4_294_967_295,
    4, // steps (lightning model)
    1152, // height
    768, // width
    1.0, // ID scale — strong identity fidelity
    'fidelity',
    false, // ID mix off: one identity, never blended faces
  ];
}

/**
 * PhotoMaker V2 /generate_image argument order (verified against
 * /gradio_api/info). The prompt must contain the class word + trigger
 * "img" (e.g. "a man img", "a woman img") for identity conditioning.
 */
export function buildPhotoMakerData(
  prompt: string,
  uploadedPath: string,
  seed: number,
  outputs: number,
): unknown[] {
  return [
    [{ path: uploadedPath }],
    prompt,
    'nsfw, lowres, bad anatomy, bad hands, text, error, missing fingers, ' +
      'extra digit, fewer digits, cropped, worst quality, low quality, ' +
      'jpeg artifacts, signature, watermark, blurry',
    '35mm film / Portrait (2:3)',
    'Photographic (Default)',
    30, // steps
    20, // style strength % (low = stronger identity)
    Math.min(4, Math.max(1, Math.floor(outputs))),
    5, // guidance
    Math.abs(Math.floor(seed)) % 2_147_483_647,
    false, // doodle control off
    null, // canvas
    0.7, // adapter conditioning scale
    0.8, // adapter conditioning factor
  ];
}

/** True when an error message is the ZeroGPU anonymous-quota refusal. */
export function isQuotaError(message: string | null | undefined): boolean {
  if (!message) return false;
  return /zerogpu|quota|runs limit|gpu limit/i.test(message);
}

/** Honest, user-facing explanation for identity-generation failures. */
export function friendlyIdentityError(message: string | null | undefined): string {
  if (isQuotaError(message)) {
    return (
      'The free face-matching service has used up its anonymous GPU quota ' +
      'for now (it resets about once a day). Your photo was not charged or ' +
      'stored by this app. Try again later, or use Concept-only mode — ' +
      'note concept frames do not match your faces.'
    );
  }
  if (message && /no face|face.*not.*detect|could not detect/i.test(message)) {
    return 'No clear face was found in that photo. Upload a clear, front-facing photo where the main face is large and sharp.';
  }
  return message?.trim()
    ? `Face-matched generation failed: ${message.trim()}`
    : 'Face-matched generation failed. Please try again.';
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
