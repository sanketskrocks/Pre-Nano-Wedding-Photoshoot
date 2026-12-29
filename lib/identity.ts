/**
 * Face-matched generation via free Hugging Face identity/edit Spaces —
 * pure helpers (unit-tested). Network code lives in
 * services/identityService.ts.
 *
 * Engine chain (v0.9.3, research 2026-12-27 — DreamO live output was
 * judged not top-notch: feminised bob, waxy skin):
 *   1. FireRed-Image-Edit-1.0-Fast (prithivMLmods) — image EDIT from
 *      the whole photo, so BOTH faces best-effort; only a 10s ZeroGPU
 *      duration request, the best quota fit found. Base64 in/out.
 *   2. FLUX.2 [klein] 9B (official Black Forest Labs Space) — best
 *      skin/portrait realism in class tests, 4-step distilled edit.
 *   3. ByteDance DreamO (FLUX, "id" task) — previous primary.
 *   4. Qwen-Image-Edit-2511-Fast (linoyts) — both-faces edit.
 *   5. PuLID-FLUX, then PuLID-SDXL / PhotoMaker V2 batch fill.
 * Live A/B on a fresh visitor IP still pending (VM quota exhausted
 * during integration); chain order is the research ranking, and any
 * provider refusal hands remaining frames to the next service.
 * Concept/random faces are NEVER substituted silently: if every
 * provider refuses, the UI says so and keeps any partial frames.
 *
 * All providers run on ZeroGPU. Anonymous quota is ~2 GPU-minutes/day
 * per visitor IP and resets ~24h after first use, so a provider can
 * refuse mid-set; the chain then moves to the next provider for the
 * remaining frames and partial results are kept. Quota refusal often
 * surfaces as a bare SSE `event: error / data: null` with no message.
 *
 * Identity models (DreamO/PuLID/PhotoMaker, FLUX.2 klein single-ref)
 * preserve ONE identity — the largest/clearest face; the partner is
 * AI-generated. Only the edit steps (FireRed, Qwen) work from the
 * whole photo and can keep both faces, best-effort. The UI never
 * claims both faces are matched as a guarantee.
 */

import { buildPhotoMakerPrompt, coupleInstruction, coupleInstructionShort, type CoupleType, type FrameBrief } from './prompt';

export type IdentityProviderId =
  | 'firered'
  | 'flux2-klein'
  | 'dreamo'
  | 'qwen2511'
  | 'pulid-flux'
  | 'pulid'
  | 'photomaker';

export interface IdentityProvider {
  id: IdentityProviderId;
  label: string;
  shortLabel: string;
  baseUrl: string;
  endpoint: string;
  spaceUrl: string;
  /** 'per-frame': one call per frame. 'batch': one call fills the set. */
  kind: 'per-frame' | 'batch';
  /** True only for whole-photo edit steps (FireRed, Qwen). */
  preservesBothFaces: boolean;
  /** 'upload': Gradio file upload first. 'base64': photo sent inline. */
  inputMode: 'upload' | 'base64';
}

export const IDENTITY_PROVIDERS: IdentityProvider[] = [
  {
    id: 'firered',
    label: 'FireRed-Image-Edit-1.0-Fast (Hugging Face Space by prithivMLmods)',
    shortLabel: 'FireRed Edit',
    baseUrl: 'https://prithivmlmods-firered-image-edit-1-0-fast.hf.space',
    endpoint: 'edit_image',
    spaceUrl: 'https://huggingface.co/spaces/prithivMLmods/FireRed-Image-Edit-1.0-Fast',
    kind: 'per-frame',
    preservesBothFaces: true,
    inputMode: 'base64',
  },
  {
    id: 'flux2-klein',
    label: 'FLUX.2 [klein] 9B (Hugging Face Space by Black Forest Labs)',
    shortLabel: 'FLUX.2 klein',
    baseUrl: 'https://black-forest-labs-flux-2-klein-9b.hf.space',
    endpoint: 'generate',
    spaceUrl: 'https://huggingface.co/spaces/black-forest-labs/FLUX.2-klein-9B',
    kind: 'per-frame',
    preservesBothFaces: false,
    inputMode: 'upload',
  },
  {
    id: 'dreamo',
    label: 'DreamO (Hugging Face Space by ByteDance)',
    shortLabel: 'DreamO',
    baseUrl: 'https://bytedance-dreamo.hf.space',
    endpoint: 'generate_image',
    spaceUrl: 'https://huggingface.co/spaces/ByteDance/DreamO',
    kind: 'per-frame',
    preservesBothFaces: false,
    inputMode: 'upload',
  },
  {
    id: 'qwen2511',
    label: 'Qwen-Image-Edit-2511-Fast (Hugging Face Space by linoyts)',
    shortLabel: 'Qwen Image Edit',
    baseUrl: 'https://linoyts-qwen-image-edit-2511-fast.hf.space',
    endpoint: 'infer',
    spaceUrl: 'https://huggingface.co/spaces/linoyts/Qwen-Image-Edit-2511-Fast',
    kind: 'per-frame',
    preservesBothFaces: true,
    inputMode: 'upload',
  },
  {
    id: 'pulid-flux',
    label: 'PuLID-FLUX (Hugging Face Space by yanze)',
    shortLabel: 'PuLID-FLUX',
    baseUrl: 'https://yanze-pulid-flux.hf.space',
    endpoint: 'generate_image',
    spaceUrl: 'https://huggingface.co/spaces/yanze/PuLID-FLUX',
    kind: 'per-frame',
    preservesBothFaces: false,
    inputMode: 'upload',
  },
  {
    id: 'pulid',
    label: 'PuLID (Hugging Face Space by yanze)',
    shortLabel: 'PuLID',
    baseUrl: 'https://yanze-pulid.hf.space',
    endpoint: 'run',
    spaceUrl: 'https://huggingface.co/spaces/yanze/PuLID',
    kind: 'batch',
    preservesBothFaces: false,
    inputMode: 'upload',
  },
  {
    id: 'photomaker',
    label: 'PhotoMaker V2 (Hugging Face Space by TencentARC)',
    shortLabel: 'PhotoMaker V2',
    baseUrl: 'https://tencentarc-photomaker-v2.hf.space',
    endpoint: 'generate_image',
    spaceUrl: 'https://huggingface.co/spaces/TencentARC/PhotoMaker-V2',
    kind: 'batch',
    preservesBothFaces: false,
    inputMode: 'upload',
  },
];

/** Names every Space the photo may be uploaded to (consent/privacy copy). */
export const IDENTITY_SPACE_NAMES =
  'FireRed-Image-Edit-1.0-Fast by prithivMLmods, FLUX.2 [klein] 9B by Black Forest Labs, DreamO by ByteDance, Qwen-Image-Edit-2511-Fast by linoyts, PuLID-FLUX and PuLID by yanze, or PhotoMaker V2 by TencentARC';

export const IDENTITY_NEGATIVE_PROMPT =
  'waxy skin, plastic skin, airbrushed, beauty filter, oversmoothed skin, ' +
  'CGI, 3d render, cartoon, illustration, painting, doll-like, uncanny, ' +
  'oversaturated, neon colours, HDR glow, orange-teal filter, blown highlights, ' +
  'identical twins, same face on both people, same hairstyle on both people, ' +
  'gender swap, feminised man, masculinised woman, bob haircut on a man, ' +
  'fringe transfer, bangs on the wrong person, hairstyle change, ' +
  'stiff posed smile, stock-photo stiffness, studio backdrop, ' +
  'flaws in the eyes, flaws in the face, asymmetric eyes, distorted face, ' +
  'deformed hands, extra fingers, missing fingers, fused fingers, extra limbs, ' +
  'lowres, low quality, worst quality, text, watermark, logo, blurry';

/**
 * Anti-waxy negative for the FLUX engines: the rejected SDXL output
 * looked airbrushed/plastic, so name that failure mode explicitly.
 */
export const ANTI_WAXY_NEGATIVE_PROMPT =
  'waxy skin, plastic skin, airbrushed, oversmoothed skin, beauty filter, ' +
  'porcelain skin, doll-like, uncanny valley, CGI, 3d render, cartoon, ' +
  'illustration, painting, oversaturated, neon colours, HDR glow, ' +
  'orange-teal filter, blown highlights, shiny forehead, identical twins, ' +
  'same face on both people, same hairstyle on both people, siblings, ' +
  'gender swap, feminised man, masculinised woman, bob haircut on a man, ' +
  'fringe or bangs transferred from the partner, hairstyle change, ' +
  'stiff posed smile, frozen grin, stock-photo stiffness, studio backdrop, ' +
  'deformed hands, extra fingers, missing fingers, fused fingers, extra limbs, ' +
  'distorted face, asymmetric eyes, crossed eyes, bad teeth, ' +
  'text, watermark, logo, low quality, blurry, out of focus faces';

/** Photorealism block appended to every FLUX identity prompt. */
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
 * Per-provider prompt construction (v0.9.4, research 2026-12-27).
 * Models follow precise, model-shaped instructions, not one long
 * paragraph for all:
 * - Instruction editors (FireRed, Qwen-Image-Edit): a direct command,
 *   an explicit KEEP-UNCHANGED list (face geometry, gender, hair,
 *   skin tone, age, marks), then CHANGE-ONLY items (location,
 *   wardrobe, action, framing, light), then finish + avoid list.
 *   Naming invariants is what stops identity drift; re-describing
 *   the whole photo or stacking mood copy weakens the edit.
 * - FLUX.2 [klein] distilled: connected prose, subject first, and
 *   SHORT — distilled klein drops clauses past ~100 words, so the
 *   brief is trimmed hard and identity is stated once, precisely.
 * - DreamO / PuLID-FLUX (identity conditioning, not editors):
 *   descriptive scene/clothing/expression prose with the identity
 *   lock front-loaded; negative prompt carries the failure modes.
 * Word budgets are unit-tested for every scene/outfit/frame.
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

function changeOnly(brief: FrameBrief): string {
  return (
    `CHANGE ONLY — location: ${trimWords(brief.location, 7)}; wardrobe: ${trimWords(brief.wardrobe, 7)}; ` +
    `action: ${trimWords(brief.action, 26)}; framing: vertical 9:16 ${trimWords(brief.shot, 8)}; ` +
    `lighting: ${trimWords(brief.lighting.charAt(0).toLowerCase() + brief.lighting.slice(1), 9)}; ` +
    `grade: ${trimWords(brief.grade, 4)}. Faces front/three-quarter, never ` +
    'in profile, large, sharp. One simple hand action, relaxed hands.'
  );
}

/** FireRed-Image-Edit: instruction edit, both faces, invariants first. */
export function buildFireRedEditPrompt(brief: FrameBrief): string {
  return [
    'Picture 1 is the only identity source. New vertical 9:16 photograph, same couple, new scene.',
    coupleInstruction(brief.couple),
    KEEP_BOTH,
    changeOnly(brief),
    FINISH,
    AVOID,
  ].join('\n');
}

/**
 * Qwen-Image-Edit-2511: command first ("show the same couple..."),
 * one clear transformation, keep-list repeated at the end where this
 * family weighs it. Rewrite stays off so it arrives verbatim.
 */
export function buildQwenEditPrompt(brief: FrameBrief): string {
  return [
    'Show the same couple from Picture 1 in a new vertical 9:16 pre-wedding ' +
      `photograph: ${trimWords(brief.action, 26)}, at ${trimWords(brief.location, 12)}, ` +
      `wearing ${trimWords(brief.wardrobe, 12)}. Framing: ${trimWords(brief.shot, 10)}. ` +
      `Lighting: ${brief.lighting.charAt(0).toLowerCase()}${brief.lighting.slice(1)}. ` +
      'Both faces front or gentle three-quarter to camera, never in profile; ' +
      'one simple hand action only, relaxed hands.',
    coupleInstruction(brief.couple),
    FINISH,
    `Keep unchanged: ${KEEP_BOTH.replace('KEEP UNCHANGED — both people exactly as in Picture 1: ', 'both people exactly as in Picture 1 — ')}`,
    AVOID,
  ].join('\n');
}

/**
 * FLUX.2 [klein] 9B distilled: short connected prose (<=130 words),
 * subject -> identity -> action -> place -> wardrobe -> camera/light
 * -> finish. Positive phrasing; no tag lists, no quality spam.
 */
export function buildFlux2KleinPrompt(brief: FrameBrief): string {
  return (
    'Using Picture 1 only for the main person\u2019s identity, create a real ' +
    'vertical 9:16 pre-wedding photograph of a couple. Preserve their exact ' +
    'face geometry, age, gender, hairstyle, ' +
    'hairline and skin tone — never beautified, feminised or masculinised, ' +
    'no bob or fringe added. Partner: a clearly different person, own face ' +
    'and hairstyle, never a copy/twin. ' + coupleInstructionShort(brief.couple) + ' ' +
    `They are ${trimWords(brief.action, 6)}, at ${trimWords(brief.location, 7)}, ` +
    `wearing ${trimWords(brief.wardrobe, 7)}. ${trimWords(brief.shot, 7)}. ` +
    `${trimWords(brief.lighting, 6)}. Both faces to camera, front or gentle three-quarter, ` +
    'never in profile. Unretouched matte skin, visible pores, candid smiles, ' +
    'true-to-life colour, no text/watermark.'
  );
}

/**
 * DreamO (id task): descriptive prose — clothing, environment and
 * expression for the referenced person, identity lock front-loaded.
 * Negative prompt (payload) carries waxy/twin/gender-swap failures.
 */
export function buildDreamOPrompt(brief: FrameBrief): string {
  return [
    'Real vertical 9:16 pre-wedding photograph of a couple, candid ' +
      'mid-moment, photographed like a well-exposed RAW wedding photograph.',
    `Identity first: ${coupleInstruction(brief.couple)} ${KEEP_MAIN} ${PARTNER_SPLIT}`,
    `Action: ${trimWords(brief.action, 26)}. One simple hand action only, relaxed hands, ` +
      'no interlocked fingers. Both faces to camera, front or gentle ' +
      'three-quarter, never in profile, large and in sharp focus.',
    `Location: ${trimWords(brief.location, 14)}. ${trimWords(brief.lighting, 10)}.`,
    `Wardrobe: ${trimWords(brief.wardrobe, 14)}. Real fabric weave, soft folds.`,
    `Shot: ${trimWords(brief.shot, 10)}. Grade: ${trimWords(brief.grade, 4)}.`,
    FINISH,
  ].join('\n');
}

/** PuLID-FLUX: DreamO shape with a stronger, repeated identity lock. */
export function buildPuLIDFluxPrompt(brief: FrameBrief): string {
  return [
    buildDreamOPrompt(brief),
    'Strong identity preservation: the main person must be recognisably the ' +
      'same individual as in Picture 1. Do not transfer their face, gender ' +
      'or hairstyle onto the partner, or the partner\u2019s onto them.',
  ].join('\n');
}

/**
 * Legacy wrappers (bare base prompt, no structured brief): keep the
 * identity/frontal/realism assertions for callers without a brief.
 */
export function buildIdentityFramePrompt(basePrompt: string, couple: CoupleType = 'woman-man'): string {
  const base = basePrompt.trim();
  const realism = base.includes('visible pores') ? '' : `\n${PHOTOREALISM_BLOCK}`;
  const frontal = base.includes('never in profile') ? '' : ` ${FRONTAL_FACE_INSTRUCTION}`;
  return (
    `${base}\n${coupleInstruction(couple)} Identity first: the main person keeps the exact face, gender ` +
    `presentation, hairstyle, hair length and skin tone from the reference ` +
    `photo — never feminised or masculinised, never given a bob or fringe ` +
    `that is not in the reference; the partner stays a clearly different ` +
    `person with a different hairstyle.${frontal}${realism}`
  );
}

export function buildPuLIDFluxFramePrompt(basePrompt: string, couple: CoupleType = 'woman-man'): string {
  const base = basePrompt.trim();
  const realism = base.includes('visible pores') ? '' : `\n${PHOTOREALISM_BLOCK}`;
  const frontal = base.includes('never in profile') ? '' : ` ${FRONTAL_FACE_INSTRUCTION}`;
  return (
    `${base}\n${coupleInstruction(couple)} Strong identity preservation: the main person must be ` +
    `recognisably the same individual as in the reference photo — same face ` +
    `structure, eyes, nose, smile, gender presentation and hairstyle, hair ` +
    `length unchanged, no bob or fringe added. Do not transfer the main ` +
    `person's face, gender or hairstyle onto the partner, or the partner's ` +
    `onto them.${frontal}${realism}`
  );
}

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

/**
 * The exact prompt sent to each provider. With a structured brief
 * (normal path) each engine gets its model-shaped precise prompt;
 * without one, the legacy wrappers assert identity on the base text.
 * Batch tail gets the compact keyword set prompt (PhotoMaker with
 * its trigger word). Pure + unit-tested; the service just calls this.
 */
export function buildProviderPrompt(
  provider: IdentityProvider,
  basePrompt: string,
  brief?: FrameBrief,
  couple: CoupleType = brief?.couple ?? 'woman-man',
): string {
  switch (provider.id) {
    case 'firered':
      return brief ? buildFireRedEditPrompt(brief) : buildEditFramePrompt(basePrompt, couple);
    case 'flux2-klein':
      return brief ? buildFlux2KleinPrompt(brief) : buildIdentityFramePrompt(basePrompt, couple);
    case 'dreamo':
      return brief ? buildDreamOPrompt(brief) : buildIdentityFramePrompt(basePrompt, couple);
    case 'qwen2511':
      return brief ? buildQwenEditPrompt(brief) : buildEditFramePrompt(basePrompt, couple);
    case 'pulid-flux':
      return brief ? buildPuLIDFluxPrompt(brief) : buildPuLIDFluxFramePrompt(basePrompt, couple);
    case 'photomaker':
      return buildPhotoMakerPrompt(basePrompt, couple);
    case 'pulid':
      return `${coupleInstructionShort(couple)} ${basePrompt}`;
  }
}

function clampSeed(seed: number, max: number): number {
  return Math.abs(Math.floor(seed)) % max;
}

/**
 * FireRed-Image-Edit-1.0-Fast /edit_image argument order (verified
 * /gradio_api/info + Space source 2026-12-27): images_b64_json (JSON
 * string of base64 data-URI list — no file upload), prompt, seed,
 * randomize_seed, guidance_scale, steps. Frontend defaults guidance
 * 1.0 / steps 4 (distilled fast model). Output size follows the
 * INPUT image aspect (long side scaled to 1024), so the service
 * sends a portrait-normalised photo. Returns a dict
 * {image: "data:image/png;base64,...", seed, status}.
 */
export function buildFireRedData(prompt: string, photoDataUri: string, seed: number): unknown[] {
  return [
    JSON.stringify([photoDataUri]),
    prompt,
    clampSeed(seed, 2_147_483_647),
    false, // randomize_seed off: varied per-frame seeds stay reproducible
    1.0, // guidance_scale (Space frontend default)
    4, // steps (distilled fast model default)
  ];
}

/**
 * FLUX.2 [klein] 9B /generate argument order (verified
 * /gradio_api/info 2026-12-27): prompt, input_images gallery, mode,
 * seed, randomize_seed, width, height, steps, guidance,
 * prompt_upsampling (off: our prompt is final). Distilled 4-step
 * mode is the smallest ZeroGPU duration in the FLUX.2 family.
 * Returns [image, seed].
 */
export function buildFlux2KleinData(prompt: string, uploadedPath: string, seed: number): unknown[] {
  return [
    prompt,
    [{ image: { path: uploadedPath }, caption: null }],
    'Distilled (4 steps)',
    clampSeed(seed, 2_147_483_647),
    false, // randomize_seed
    768, // width
    1152, // height
    4, // num_inference_steps
    1.0, // guidance_scale (distilled default)
    false, // prompt_upsampling
  ];
}

/**
 * DreamO /generate_image argument order (verified against
 * /gradio_api/info): ref image 1, ref image 2, task 1, task 2, prompt,
 * seed (string), width, height, ref_res, steps, guidance, true_cfg,
 * cfg_start, cfg_end, negative, neg_guidance, first_step_guidance.
 * Task "id" = identity preservation. ref_res 768 / steps 16 (up from
 * the 512/12 defaults) for stronger face detail; 768×1152 portrait.
 * Returns [image, preprocessing gallery, seed] — the gallery holds the
 * extracted face crop and must NOT be shown as a frame.
 */
export function buildDreamOData(prompt: string, uploadedPath: string, seed: number): unknown[] {
  return [
    { path: uploadedPath },
    null,
    'id',
    'ip',
    prompt,
    String(clampSeed(seed, 4_294_967_295)),
    768, // width
    1152, // height
    768, // ref_res: higher = more identity detail from the reference
    16, // steps (default 12)
    4.5, // guidance
    1, // true_cfg
    0, // cfg_start_step
    0, // cfg_end_step
    ANTI_WAXY_NEGATIVE_PROMPT,
    3.5, // neg_guidance
    0, // first_step_guidance
  ];
}

/**
 * Qwen-Image-Edit-2511-Fast /infer argument order (verified):
 * gallery of {image, caption}, prompt, seed, randomize, true_guidance,
 * steps (4-step fast model), height, width, rewrite_prompt (off: our
 * prompt already carries the identity instructions verbatim).
 */
export function buildQwenEditData(prompt: string, uploadedPath: string, seed: number): unknown[] {
  return [
    [{ image: { path: uploadedPath }, caption: null }],
    prompt,
    clampSeed(seed, 2_147_483_647),
    false,
    1.0, // true_guidance (fast-model default)
    4, // steps
    1152, // height
    768, // width
    false, // rewrite_prompt
  ];
}

/**
 * PuLID-FLUX /generate_image argument order (verified): prompt, ID
 * image, start_step, guidance, seed (string), true_cfg, width, height,
 * steps, id_weight, negative, timestep_to_start_cfg, max_seq_len.
 * Returns [image, seed, output text].
 */
export function buildPuLIDFluxData(prompt: string, uploadedPath: string, seed: number): unknown[] {
  return [
    prompt,
    { path: uploadedPath },
    0, // start_step: insert identity from the first step
    4, // guidance
    String(clampSeed(seed, 4_294_967_295)),
    1, // true_cfg
    768, // width
    1152, // height
    24, // steps (default 28; 24 keeps the free-GPU run shorter)
    1.0, // id_weight: strongest identity
    ANTI_WAXY_NEGATIVE_PROMPT,
    1, // timestep_to_start_cfg
    512, // max_sequence_length
  ];
}

/**
 * PuLID-SDXL /run argument order (verified against /gradio_api/info):
 * main ID image, 3 auxiliary ID images, prompt, negative, CFG, samples,
 * seed, steps, height, width, ID scale, mode, ID mix. Last-resort batch
 * fill: one call returns up to 4 samples for a single GPU run.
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
    clampSeed(seed, 4_294_967_295),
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
    'nsfw, waxy skin, plastic skin, airbrushed, beauty filter, CGI, cartoon, ' +
      'oversaturated, HDR glow, identical twins, same hairstyle on both people, ' +
      'stiff posed smile, lowres, bad anatomy, bad hands, text, error, ' +
      'missing fingers, extra digit, fewer digits, fused fingers, cropped, ' +
      'worst quality, low quality, jpeg artifacts, signature, watermark, blurry',
    '35mm film / Portrait (2:3)',
    'Photographic (Default)',
    30, // steps
    20, // style strength % (low = stronger identity)
    Math.min(4, Math.max(1, Math.floor(outputs))),
    5, // guidance
    clampSeed(seed, 2_147_483_647),
    false, // doodle control off
    null, // canvas
    0.7, // adapter conditioning scale
    0.8, // adapter conditioning factor
  ];
}

/** Payload builder dispatch used by the service. */
export function buildProviderData(
  provider: IdentityProvider,
  prompt: string,
  uploadedPath: string,
  seed: number,
  samples: number,
): unknown[] {
  switch (provider.id) {
    case 'firered':
      return buildFireRedData(prompt, uploadedPath, seed);
    case 'flux2-klein':
      return buildFlux2KleinData(prompt, uploadedPath, seed);
    case 'dreamo':
      return buildDreamOData(prompt, uploadedPath, seed);
    case 'qwen2511':
      return buildQwenEditData(prompt, uploadedPath, seed);
    case 'pulid-flux':
      return buildPuLIDFluxData(prompt, uploadedPath, seed);
    case 'pulid':
      return buildPuLIDData(prompt, uploadedPath, seed, samples);
    case 'photomaker':
      return buildPhotoMakerData(prompt, uploadedPath, seed, samples);
  }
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
  'The free face-matching services run on a shared free GPU pool of about ' +
  '2 minutes per day for each visitor, and that allowance is used up for now ' +
  '(it resets roughly 24 hours after first use). Nothing was charged. ' +
  'Try again later — or use Concept-only mode meanwhile, noting concept ' +
  'frames do not match your faces.';

/** Honest, user-facing explanation for identity-generation failures. */
export function friendlyIdentityError(message: string | null | undefined): string {
  const kind = classifyIdentityError(message);
  if (kind === 'quota') return QUOTA_EXPLANATION;
  if (kind === 'blocked') {
    return 'A free service blocked that request on its safety filter. Try a different scene or photo.';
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
      // FireRed returns the frame inline as a base64 data URI.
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

/**
 * Provider-aware extraction. FireRed returns [{image: data-uri, seed,
 * status}] (status "blocked" carries an empty image — no URL, the
 * service turns that into a blocked error). FLUX.2 klein returns
 * [image, seed]. DreamO returns [image, preprocessing
 * gallery, seed] — the gallery contains the extracted face crop, which
 * must never be shown as a generated frame, so only element 0 counts.
 * PuLID-FLUX returns [image, seed, text]; Qwen returns [gallery, seed].
 * Batch providers return their samples as the whole output.
 */
export function extractProviderImageUrls(
  provider: IdentityProvider,
  output: unknown,
  baseUrl: string,
): string[] {
  if (provider.kind === 'per-frame' && Array.isArray(output)) {
    return extractImageUrls(output[0], baseUrl);
  }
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
 * Quota-aware provider chain (pure orchestration; network attempts are
 * injected). Per-frame providers generate one frame per call with a
 * varied seed/pose; on a quota (or no-face) refusal the provider is
 * abandoned and the NEXT provider takes the remaining frames — partial
 * results are always kept. Batch providers fill all remaining frames
 * in one call as a last resort. Never substitutes concept faces.
 */
export async function runIdentityChain(options: {
  frameCount: number;
  providers: IdentityProvider[];
  attemptFrame: (provider: IdentityProvider, frameIndex: number) => Promise<string>;
  attemptBatch: (provider: IdentityProvider, frameIndices: number[]) => Promise<string[]>;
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

    if (provider.kind === 'batch') {
      try {
        const urls = await options.attemptBatch(provider, todo);
        urls.slice(0, todo.length).forEach((url, i) => {
          const result = { url, provider };
          frames[todo[i]] = result;
          options.onFrame?.(todo[i], result);
        });
      } catch (error) {
        if (options.isAborted?.()) throw error;
        failures.push({ provider, error });
        options.onProviderFailure?.(provider, error, remaining().length);
      }
      continue;
    }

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
        // Quota/no-face refusals will repeat on every frame: stop
        // burning attempts on this provider, hand the rest onwards.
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
