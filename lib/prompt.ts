import type { CoupleType, Outfit, Scene } from '../types';

export type { CoupleType };

/**
 * Prompt construction for one photoshoot set (unit-tested) — v0.7.0
 * photographer-grade prompt system.
 *
 * Why the rewrite: the v0.6.0 DreamO output was photographic but still
 * FLUX-smooth (airbrushed skin), oversaturated yellow, stiff posed
 * smiles, four near-identical framings, and captions whose action
 * (petal shower, turmeric dabbing) never actually happened in frame.
 * The catalogue copy also pushed the wrong way ("deeply saturated",
 * "soft focus", "glowing skin"). This system fixes that at the prompt
 * layer, shared by every scene/outfit:
 *
 * 1. Shot plan per frame — close / medium / wide / intimate, different
 *    lens, aperture, angle and composition, so a set reads like a real
 *    photographer's contact sheet, not four copies of one portrait.
 * 2. Physical action staging — the pose caption is turned into a
 *    visible, doable beat (petals frozen mid-air, turmeric smear on a
 *    cheek) with one simple, safe hand action.
 * 3. Skin + expression realism — pores, natural shine, candid
 *    mid-moment expression, never a stiff posed grin or beauty filter.
 * 4. Colour restraint — true-to-life RAW grade; saturation/glow/soft-
 *    focus language is sanitised out of catalogue copy before sending.
 * 5. Partner differentiation — the AI-generated partner is described
 *    as a clearly different person with a different hairstyle, so the
 *    identity model stops cloning the main face's hair onto them.
 * 6. Lighting direction derived from the scene (time, source, quality)
 *    instead of a generic "cinematic lighting" wish.
 *
 * Per-provider tuning lives in lib/identity.ts (buildProviderPrompt):
 * instruction editors (FireRed/Qwen) get a short command with an
 * explicit keep-unchanged list, FLUX.2 klein distilled gets <=130
 * words of prose (it drops clauses past ~100), DreamO/PuLID-FLUX get
 * descriptive identity prompts, SDXL/PhotoMaker batch get a compact
 * keyword prompt, Pollinations concept gets the 'concept' variant
 * (generic couple, no identity claim). All variants are built from
 * the same structured FrameBrief below so scene/action/wardrobe can
 * never drift between engines. The prompt viewer shows this frame
 * prompt (the full brief in prose).
 */

export interface PosePick {
  description: string;
  title: string;
  index: number;
}

export function pickPoses(
  scene: Scene,
  count: number,
  random: () => number = Math.random,
): PosePick[] {
  if (count < 1) return [];
  const picks: PosePick[] = [];
  let used = new Set<number>();

  for (let i = 0; i < count; i += 1) {
    let available = scene.poseFocus
      .map((_, index) => index)
      .filter((index) => !used.has(index));
    if (available.length === 0) {
      used = new Set<number>();
      available = scene.poseFocus.map((_, index) => index);
    }
    const index = available[Math.floor(random() * available.length)];
    used.add(index);
    const description = scene.poseFocus[index];
    picks.push({ description, title: poseTitle(description), index });
  }
  return picks;
}

export function poseTitle(description: string): string {
  const title = description.split(':')[0].trim();
  return title.length > 0 ? title : 'Photoshoot frame';
}

/** Strip markdown emphasis from catalogue copy for image-model prompts. */
export function stripMarkdown(text: string): string {
  return text.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Catalogue copy was written to sell a mood, not to brief a camera:
 * "deeply saturated", "soft focus", "glowing skin" and friends are
 * exactly what made frames look oversaturated and airbrushed. Strip
 * that vocabulary before it reaches a model; the realism blocks below
 * state what we actually want.
 */
const OVERCOOKED: [RegExp, string][] = [
  [/\bdeeply saturated\b/gi, 'natural'],
  [/\bhighly saturated\b/gi, 'natural'],
  [/\bsaturated colou?rs?\b/gi, 'true-to-life colour'],
  [/\bvibrant\b/gi, 'true-to-life'],
  [/\bsoft focus\b/gi, ''],
  [/\bglowing skin( tones)?\b/gi, 'natural skin tones'],
  [/\bglowing\b/gi, 'softly lit'],
  [/\bhyper-?realistic\b/gi, 'photographic'],
  [/\bultra-?realistic\b/gi, 'photographic'],
  [/\bmagazine quality\b/gi, ''],
  [/\beditorial magazine quality\b/gi, ''],
  [/\bperfectly tailored\b/gi, 'well tailored'],
  [/\bflawless\b/gi, 'natural'],
  [/\badded cinematic filmy grain\b/gi, 'subtle fine film grain'],
  [/\bcinematic filmy grain\b/gi, 'subtle fine film grain'],
  [/\bfilmy grain\b/gi, 'fine film grain'],
];

export function restrainCatalogueCopy(text: string): string {
  let out = stripMarkdown(text);
  for (const [pattern, replacement] of OVERCOOKED) {
    out = out.replace(pattern, replacement);
  }
  return out
    .replace(/\s+([,.;])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}


/**
 * Explicit couple composition (v0.9.5). Live 2026-12-29: conditional
 * wording ("if the woman… if the man…") let FireRed/DreamO render two
 * women in 2 of 4 frames. The user now states who is in the photo and
 * every prompt names Person 1 / Person 2 exactly, with a never-render
 * clause for the wrong presentation.
 */
export const COUPLE_OPTIONS: Array<{ id: CoupleType; label: string }> = [
  { id: 'woman-man', label: 'Woman + Man' },
  { id: 'woman-woman', label: 'Woman + Woman' },
  { id: 'man-man', label: 'Man + Man' },
];

export function coupleLabel(couple: CoupleType): string {
  return COUPLE_OPTIONS.find((o) => o.id === couple)?.label ?? 'Woman + Man';
}

/** Exact per-person instruction injected into every provider prompt. */
export function coupleInstruction(couple: CoupleType = 'woman-man'): string {
  switch (couple) {
    case 'woman-woman':
      return 'Person 1 is a woman and Person 2 is a woman: exactly two women, ' +
        'two distinct women with different faces and hairstyles. Never render ' +
        'either person as a man, never masculinise either woman.';
    case 'man-man':
      return 'Person 1 is a man and Person 2 is a man: exactly two men, ' +
        'two distinct men with different faces and hairstyles. Never render ' +
        'either person as a woman, never feminise either man, no bob or fringe.';
    default:
      return 'Person 1 is a woman, Person 2 is a man — exactly one woman and ' +
        'one man, each as in the reference. Never render Person 2 as a woman ' +
        'or feminise him (no bob, ' +
        'no fringe); never render Person 1 as a man.';
  }
}

/** Short form for word-budgeted distilled prompts. */
export function coupleInstructionShort(couple: CoupleType = 'woman-man'): string {
  switch (couple) {
    case 'woman-woman': return 'Exactly two distinct women; never render either as a man.';
    case 'man-man': return 'Exactly two distinct men; never render either as a woman.';
    default: return 'Person 1 is a woman, Person 2 is a man; never render the man as a woman.';
  }
}

/** Identity lock: front-loaded, because FLUX weights early tokens. */
export const IDENTITY_LOCK =
  'The main person is the exact person from the reference photo: same face geometry ' +
  '(eyes, nose, lips, jawline, cheekbones), age, gender, hairstyle, hairline, ' +
  'skin tone, build and marks, not beautified. A man stays clearly a man, never feminised; a woman stays clearly a woman, never masculinised. ' +
  'never given a bob, fringe, bangs unless in the reference.';

/**
 * The partner is AI-generated in identity mode; without an explicit
 * different-person description the model clones the main identity's
 * hair/face onto them (seen live: partner with the same fringe).
 * Conditional wording keeps it correct whichever person is the main
 * identity in the uploaded photo.
 */
export const PARTNER_DIFFERENTIATION =
  'Their partner is a clearly different person — own face shape, gender ' +
  'presentation and hairstyle, never a copy, twin, sibling or gender-swapped main ' +
  'person: if the woman, long dark wavy hair, no fringe, natural makeup; ' +
  'if the man, short neat dark hair, natural hairline, no bob and no fringe. ' +
  'Two hairstyles, two people.';

export const SKIN_AND_EXPRESSION =
  'Real unretouched matte skin, never waxy or plastic: visible pores, fine lines, uneven tone, ' +
  'small blemishes, no airbrushing, no beauty filter. Hair strands, natural ' +
  'teeth. Candid asymmetric smiles — never a stiff posed grin.';

export const COLOUR_RESTRAINT = 'True-to-life RAW colour, restrained saturation.';

export const SAFE_HANDS = 'One simple hand action only, relaxed hands, no interlocked fingers.';

export const WARDROBE_REALISM = 'Real fabric weave, soft folds.';

export const FRONTAL_FACES = 'Faces to camera, front/three-quarter, never in profile.';

export interface FramePlan {
  shot: string;
  lens: string;
  aperture: string;
  composition: string;
}

/**
 * One photographer's shot list for a four-frame set. Systematic
 * variation of scale/lens/angle/composition is what stops the set
 * reading as four copies of the same portrait.
 */
export const FRAME_PLANS: FramePlan[] = [
  {
    shot: 'chest-up close portrait',
    lens: '85mm',
    aperture: 'f/2.0',
    composition:
      'eye-level, faces large, soft bokeh background',
  },
  {
    shot: 'waist-up medium shot',
    lens: '50mm',
    aperture: 'f/2.8',
    composition:
      'eye-level, breathing room, action and props clear',
  },
  {
    shot: 'three-quarter-length wide environmental shot',
    lens: '35mm',
    aperture: 'f/4',
    composition:
      'slightly low angle, couple in lower half, location around them, faces clear',
  },
  {
    shot: 'medium-close intimate shot',
    lens: '70mm',
    aperture: 'f/2.2',
    composition:
      'off-centre rule-of-thirds line, soft foreground edge for depth',
  },
];

export function framePlan(frameIndex: number): FramePlan {
  const n = FRAME_PLANS.length;
  return FRAME_PLANS[((Math.floor(frameIndex) % n) + n) % n];
}

/**
 * Turn a pose caption into a physical, visible beat. Models ignore
 * mood words ("joyful moment") but render concrete staging ("petals
 * frozen mid-air"). Each rule names what is seen, where hands are,
 * and keeps the action simple enough for correct anatomy.
 */
const ACTION_STAGING: [RegExp, string, string][] = [
  [
    /smears on both cheeks|foreheads gently touching/i,
    'visible golden turmeric paste smears already on both cheeks, ' +
      'foreheads gently touching, eyes open and smiling at the camera, ' +
      'hands resting low and relaxed',
    'turmeric smears on both cheeks, foreheads gently touching',
  ],
  [
    /dabbing turmeric|turmeric paste/i,
    'one partner\u2019s fingertips, coated in golden turmeric paste, gently ' +
      'touch the other\u2019s cheek leaving a visible smear of paste; a small ' +
      'brass bowl of turmeric paste held low in the free hand; both mid-laugh',
    'dabbing turmeric paste on a cheek, brass bowl in hand',
  ],
  [
    /showering.*petals|petals.*shower|fallen petals/i,
    'loose petals frozen mid-air above and around them, petals falling ' +
      'through the frame, a few petals resting in their hair and on their ' +
      'shoulders, hands raised open after tossing the petals',
    'petals tossed in the air, falling around them',
  ],
  [
    /henna palms|hennaed hands.*camera|palms toward/i,
    'both hennaed palms held up toward the camera with fingers together, ' +
      'intricate henna patterns visible, faces smiling just behind the hands',
    'hennaed palms held up to the camera',
  ],
  [
    /applying.*henna|henna motif/i,
    'one partner carefully drawing a small henna motif on the other\u2019s ' +
      'open palm with a henna cone, both looking up mid-laugh',
    'drawing a henna motif on an open palm',
  ],
  [
    /twirl|spinning|dancing|mid-dance|dance/i,
    'caught mid-dance: skirt or dupatta fabric swinging with the turn, ' +
      'slight motion in the fabric only, faces sharp and laughing',
    'caught mid-dance, fabric swinging',
  ],
  [
    /dip/i,
    'a gentle supported dip, one arm securely around the partner\u2019s back, ' +
      'both laughing, faces turned to the camera',
    'a gentle supported dip, laughing',
  ],
  [
    /lift/i,
    'a playful lift with secure hands at the waist, dress fabric flowing, ' +
      'both laughing, faces clear',
    'a playful lift, laughing',
  ],
  [
    /walking|walk|stroll|chase|running|run/i,
    'caught mid-stride walking toward the camera, one foot forward, ' +
      'clothes moving naturally, glancing at each other then back to the lens',
    'walking toward the camera, mid-stride',
  ],
  [
    /sitting|seated|sit /i,
    'seated naturally side by side, knees angled toward each other, hands ' +
      'resting relaxed in laps or joined low between them',
    'sitting side by side, hands relaxed',
  ],
  [
    /forehead kiss|foreheads.*touch|forehead touch/i,
    'foreheads gently touching, eyes open and smiling toward the camera, ' +
      'faces in three-quarter view so both remain clearly visible',
    'foreheads touching, smiling at the camera',
  ],
  [
    /kiss/i,
    'a tender kiss on the cheek, the other partner smiling at the camera, ' +
      'both faces clearly visible',
    'a kiss on the cheek, smiling at the camera',
  ],
  [
    /back hug|hug|embrace/i,
    'a warm embrace with arms around shoulders and waist, cheeks close, ' +
      'both faces turned to the camera',
    'a warm embrace, faces to the camera',
  ],
  [
    /whisper|secret|private joke/i,
    'heads close together sharing a joke, both breaking into genuine ' +
      'laughter, faces turned toward the camera',
    'heads close, sharing a joke, laughing',
  ],
  [
    /sparkler/i,
    'sparklers held low and away from faces, bright spark trails in the ' +
      'air, warm sparkler light modelling their faces',
    'sparklers held low, warm light on faces',
  ],
  [
    /snowball|snow/i,
    'loose snow kicked up around their feet, snowflakes in the air, ' +
      'flushed cheeks from the cold, both laughing',
    'snow in the air, laughing',
  ],
  [
    /splash|shallow water/i,
    'bare feet in shallow water, small splashes frozen around their ' +
      'ankles, wet hems, both laughing',
    'bare feet in shallow water, splashing',
  ],
  [
    /umbrella|rain/i,
    'fine rain visible in the light, wet cobblestones reflecting softly, ' +
      'one umbrella held above them both, faces dry and clear',
    'one umbrella in fine rain',
  ],
  [
    /toast|glass of wine|drink|thermos/i,
    'glasses raised in a small toast at chest height, steam or bubbles ' +
      'visible, both smiling at the camera',
    'glasses raised in a small toast',
  ],
  [
    /blanket/i,
    'a shared blanket wrapped around both shoulders, hands holding its ' +
      'edges low, cosy and close',
    'wrapped in a shared blanket',
  ],
  [
    /holding hands|hand in hand|hand-in-hand|joined hands/i,
    'hands joined in one simple clasp held low between them, arms relaxed',
    'hands joined low between them',
  ],
];

export const GENERIC_STAGING =
  'caught mid-interaction rather than posed still, weight shifted ' +
  'naturally, genuine connection between them';

export function stageAction(poseDescription: string): string {
  for (const [pattern, staging] of ACTION_STAGING) {
    if (pattern.test(poseDescription)) return staging;
  }
  return GENERIC_STAGING;
}

/**
 * Short caption for the action actually staged in the prompt. Captions
 * used to repeat the raw catalogue pose while stageAction rewrote it
 * (live 2026-12-27: a "close-up, turmeric smears, foreheads touching"
 * caption sat under a medium dabbing shot), so the caption is now
 * derived from the same staging rule the prompt sends.
 */
export function stagedActionLabel(poseDescription: string): string {
  for (const [pattern, , label] of ACTION_STAGING) {
    if (pattern.test(poseDescription)) return label;
  }
  return cleanPoseForPrompt(poseDescription).split(',')[0].trim().toLowerCase();
}

/**
 * Frame caption = shot plan actually sent + staged action actually
 * sent, e.g. "Waist-up medium shot — dabbing turmeric paste on a
 * cheek, brass bowl in hand". This is the title shown in the gallery
 * and on the contact sheet, so it can never promise a framing or
 * action the prompt did not ask for.
 */
export function frameCaption(poseDescription: string, frameIndex: number): string {
  const plan = framePlan(frameIndex);
  const shot = plan.shot.charAt(0).toUpperCase() + plan.shot.slice(1);
  return `${shot} — ${stagedActionLabel(poseDescription)}`;
}

/**
 * Lighting direction from the scene's time/place cues — direction,
 * source and quality, the way a photographer would brief it. Faces
 * always stay exposed; that is the identity model's lifeline.
 */
export function lightingFor(scene: Scene): string {
  const text = `${scene.description} ${scene.scene}`.toLowerCase();
  if (/night|pitch dark|sparkler|fire|noir|bar\b/.test(text)) {
    return (
      'Warm practical light, soft face fill, faces fully exposed and sharp.'
    );
  }
  if (/snow/.test(text)) {
    return (
      'Daylight reflected off snow, faces exposed.'
    );
  }
  if (/twilight|dusk|blue hour|sunset|golden hour/.test(text)) {
    return (
      'Low warm sun from camera-left, faces gently filled, natural skin tones.'
    );
  }
  if (/dawn|misty|morning|sunrise|haze/.test(text)) {
    return (
      'Soft diffused early-morning light, gentle haze, faces evenly exposed.'
    );
  }
  if (/loft|window|indoor|studio|museum|hall|architectural space/.test(text)) {
    return (
      'Large soft window light from camera-left, no harsh overhead shadows.'
    );
  }
  if (/rain|overcast|moody/.test(text)) {
    return (
      'Soft overcast daylight, even on faces, muted true tones.'
    );
  }
  return (
    'Soft directional daylight from upper camera-left, couple in open ' +
    'shade, no harsh midday shadows on faces, background a stop darker ' +
    'so the couple separates from it.'
  );
}

/** Remove shot-size words from a pose so the frame plan owns framing. */
export function cleanPoseForPrompt(poseDescription: string): string {
  return restrainCatalogueCopy(poseDescription)
    .replace(/\b(close-up portrait|close-up|close portrait|wide shot|full-length shot)\b[:,]?\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type PromptVariant = 'identity' | 'concept';

function trimWords(text: string, max: number): string {
  return text.split(/\s+/).filter(Boolean).slice(0, max).join(' ').replace(/[,;:]$/, '');
}

/**
 * Structured brief for one frame — the single source every provider
 * prompt is built from (lib/identity.ts). Fields are pre-trimmed and
 * catalogue-restrained so per-provider builders can spend their word
 * budget on identity instructions, not mood copy. Editors
 * (FireRed/Qwen) and distilled FLUX.2 klein follow short, precise
 * instructions far better than a 300-word paragraph.
 */
export interface FrameBrief {
  /** e.g. "waist-up medium shot, 50mm at f/2.8, eye-level, ..." */
  shot: string;
  /** Physical staged action, no trailing period. */
  action: string;
  location: string;
  lighting: string;
  wardrobe: string;
  grade: string;
  couple: CoupleType;
}

export function buildFrameBrief(
  scene: Scene,
  outfit: Outfit,
  poseDescription: string,
  frameIndex = 0,
  couple: CoupleType = 'woman-man',
): FrameBrief {
  const plan = framePlan(frameIndex);
  const staging = stageAction(poseDescription);
  // A matched staging already says the action physically; repeating the
  // caption only wastes the model's token budget. Unmatched poses keep
  // their caption text plus the generic candid staging.
  const action =
    staging === GENERIC_STAGING
      ? `${cleanPoseForPrompt(poseDescription)} — ${staging}`
      : staging;
  return {
    shot: `${plan.shot}, ${plan.lens} at ${plan.aperture}, ${plan.composition}`,
    action: trimWords(action, 26),
    location: trimWords(restrainCatalogueCopy(scene.scene), 26),
    lighting: lightingFor(scene).replace(/\.$/, ''),
    wardrobe: trimWords(
      restrainCatalogueCopy(outfit.description).split('. ').slice(0, 2).join('. '),
      30,
    ),
    grade: trimWords(restrainCatalogueCopy(scene.styleLock), 8),
    couple,
  };
}

/**
 * Full photographer-grade prompt for one frame. `frameIndex` selects
 * the shot plan; `variant` is 'identity' (face-matched engines: lock
 * the main person, differentiate the partner) or 'concept'
 * (Pollinations text-to-image: generic couple, no identity claim).
 */
export function buildFramePrompt(
  scene: Scene,
  outfit: Outfit,
  poseDescription: string,
  frameIndex = 0,
  variant: PromptVariant = 'identity',
  couple: CoupleType = 'woman-man',
): string {
  const brief = buildFrameBrief(scene, outfit, poseDescription, frameIndex, couple);
  const subject =
    variant === 'identity'
      ? `Real vertical 9:16 pre-wedding photograph of a couple. ${coupleInstruction(couple)} ${IDENTITY_LOCK} ${PARTNER_DIFFERENTIATION}`
      : 'A real vertical 9:16 pre-wedding photograph of a young couple, two ' +
        `clearly different people. ${coupleInstruction(couple)} ${PARTNER_DIFFERENTIATION}`;
  return [
    `${subject} ${FRONTAL_FACES}`,
    `Shot: ${brief.shot}.`,
    `Action: ${brief.action}. ${SAFE_HANDS}`,
    `Location: ${brief.location}. ${brief.lighting}.`,
    `Wardrobe: ${brief.wardrobe}. ${WARDROBE_REALISM}`,
    `Grade: ${brief.grade}. ${COLOUR_RESTRAINT}`,
    SKIN_AND_EXPRESSION,
  ].join('\n');
}

/**
 * Shared set summary for the concept brief (not sent to a model as-is):
 * the locked scene/outfit/grade plus how frames vary.
 */
export function buildSetInstructions(scene: Scene, outfit: Outfit): string {
  return [
    'Photorealistic vertical 9:16 pre-wedding photographs of a couple, ' +
      'candid mid-moment expressions, real unretouched skin, true-to-life colour.',
    `Consistent colour tone, mood and lighting across the set: ${restrainCatalogueCopy(scene.styleLock)}`,
    `Scene: ${restrainCatalogueCopy(scene.scene)}`,
    `Outfit, identical in every frame: ${restrainCatalogueCopy(outfit.description)}`,
    'Frames vary like a photographer\u2019s shot list: 85mm close portrait, ' +
      '50mm medium action shot, 35mm wide environmental shot, 70mm intimate ' +
      'off-centre shot. Faces front-facing, never in profile.',
  ].join('\n');
}

/**
 * Compact keyword prompt for the last-resort SDXL batch providers
 * (PuLID-SDXL / PhotoMaker): CLIP-style encoders read short dense
 * phrases, not paragraphs, so this trades prose for signal density
 * while keeping identity, partner differentiation and realism terms.
 */
export function buildIdentitySetPrompt(scene: Scene, outfit: Outfit, poses: PosePick[], couple: CoupleType = 'woman-man'): string {
  const poseTitles = poses
    .map((pose) => pose.title.toLowerCase().split(/\s+/).slice(0, 8).join(' '))
    .join(', ');
  const sceneLine = restrainCatalogueCopy(scene.scene).split('.')[0].split(/\s+/).slice(0, 22).join(' ');
  const outfitLine = restrainCatalogueCopy(outfit.description)
    .replace(/^[^:]+:\s*/, '')
    .split('.')[0]
    .split(/\s+/)
    .slice(0, 22)
    .join(' ');
  return (
    `photorealistic pre-wedding photograph, ${coupleInstructionShort(couple)} exact face identity, gender and ` +
    'hairstyle of the main person unchanged, no bob, no fringe transfer, ' +
    'partner a clearly different person, different hairstyle, faces ' +
    `front-facing, candid laughter, ${sceneLine.toLowerCase()}, ` +
    `${outfitLine.toLowerCase()}, ` +
    `varied poses: ${poseTitles}, natural skin texture with visible pores, ` +
    'unretouched matte skin, no airbrushing, true-to-life colour, 85mm lens, sharp focus'
  );
}

/**
 * PhotoMaker needs the class word + trigger "img" for identity
 * conditioning. We cannot know the main person's gender from the photo,
 * so use the neutral class word "person img".
 */
export function buildPhotoMakerPrompt(prompt: string, couple: CoupleType = 'woman-man'): string {
  const cls = couple === 'man-man' ? 'a man img' : 'a woman img';
  return `${cls}, ${coupleInstructionShort(couple)} ${prompt}`;
}
