import type { Outfit, Scene } from '../types';

/**
 * Prompt construction for one photoshoot set (unit-tested).
 *
 * Face-matched mode sends one prompt per frame with the uploaded photo
 * to a free identity/edit model (DreamO first; see lib/identity.ts).
 * Identity models preserve ONE identity — the largest/clearest face. Concept-only mode sends the same prompt to
 * a free text-to-image generator with no photo, so faces are generic
 * AI-generated people. Prompts therefore describe the couple generically
 * and never claim an uploaded identity the text model cannot see.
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
 * Shared instruction block for a set: consistent colour tone, mood,
 * lighting, scene and outfit across all frames. Plain text, concise —
 * free generators work best with direct photographic description.
 */
export function buildSetInstructions(scene: Scene, outfit: Outfit): string {
  return [
    'Photorealistic vertical 9:16 pre-wedding photograph of a happy young couple, ' +
      'lively, sweet, romantic and candid, genuine joy and deep connection, ' +
      'cinematic storytelling, professional top-tier pre-wedding photography, ' +
      'faces clear and in focus, natural anatomy and hands.',
    `Consistent colour tone, mood, filter and cinematic lighting across the set: ${stripMarkdown(scene.styleLock)}`,
    `Scene: ${stripMarkdown(scene.scene)}`,
    `Outfit, identical in every frame: ${stripMarkdown(outfit.description)}`,
  ].join('\n');
}

/** Full prompt for one frame: shared set instructions + this frame's pose. */
export function buildFramePrompt(scene: Scene, outfit: Outfit, poseDescription: string): string {
  return `${buildSetInstructions(scene, outfit)}\nPose: ${stripMarkdown(poseDescription)}`;
}

/**
 * One prompt for a whole face-matched set, used only by the last-resort
 * batch providers (PuLID-SDXL / PhotoMaker return up to 4 samples from a
 * single call), so it asks for varied candid poses across variations.
 */
export function buildIdentitySetPrompt(scene: Scene, outfit: Outfit, poses: PosePick[]): string {
  const poseList = poses.map((pose) => stripMarkdown(pose.description)).join('; ');
  return (
    `${buildSetInstructions(scene, outfit)}\n` +
    'The main person keeps the exact face identity from the reference photo. ' +
    `Varied candid poses across the variations, such as: ${poseList}.`
  );
}

/**
 * PhotoMaker needs the class word + trigger "img" for identity
 * conditioning. We cannot know the main person's gender from the photo,
 * so use the neutral class word "person img".
 */
export function buildPhotoMakerPrompt(prompt: string): string {
  return `a person img, ${prompt}`;
}
