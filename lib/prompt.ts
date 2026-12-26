import type { Outfit, Scene } from '../types';

/**
 * Prompt construction for one photoshoot set. Extracted from App.tsx so the
 * exact wording that locks scene/outfit/lighting across all four frames is
 * unit-tested (tests/prompt.test.ts) and reviewable in one place.
 */

export interface PosePick {
  description: string;
  title: string;
  index: number;
}

/**
 * Pick `count` distinct poses from a scene. When the scene has fewer poses
 * than requested, poses repeat only after every pose has been used once.
 * `random` is injectable so tests are deterministic.
 */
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

/** Short human title for a pose direction (text before the first colon). */
export function poseTitle(description: string): string {
  const title = description.split(':')[0].trim();
  return title.length > 0 ? title : 'Photoshoot frame';
}

/**
 * The shared instruction block for a set. This is what keeps colour tone,
 * mood, lighting and outfit identical across all four frames.
 */
export function buildSetInstructions(scene: Scene, outfit: Outfit): string {
  return [
    '**PHOTO MANDATE (Cinematic Quality):** Generate a cohesive photoshoot collection. The emotional tone must be **lively, sweet, romantic, and intensely candid**, capturing genuine joy and deep connection. The style must mimic **cinematic storytelling** and **top fashion influencers**. Ensure the images look like professional, top-tier pre-wedding photos with dynamic action and genuine feeling.',
    `**CRITICAL LOCK (Same Filter/Light/Mood):** The color tone, mood, filter, and cinematic lighting setup (based on the selected style: **${scene.styleLock}**) must be **ABSOLUTELY IDENTICAL and LOCKED** across all four images, simulating a single photographer's session with fixed camera settings (premium full-frame sensor, 85mm prime lens).`,
    `**SCENE:** ${scene.scene}`,
    `**OUTFIT (MUST BE IDENTICAL IN ALL SHOTS):** ${outfit.description}.`,
  ].join('\n');
}

/** Full prompt for one frame: shared set instructions + this frame's pose. */
export function buildFramePrompt(scene: Scene, outfit: Outfit, poseDescription: string): string {
  return `${buildSetInstructions(scene, outfit)}\nThe couple is having a pre-wedding photoshoot. Create a photorealistic 9:16 image that captures: ${poseDescription}`;
}
