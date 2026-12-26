import type { Outfit, Scene } from '../types';
import { buildSetInstructions } from './prompt';

/**
 * Shareable concept brief: a Markdown document a photographer can shoot
 * from — scene, outfit, style lock, per-frame poses and the exact prompts.
 * Pure builder, unit-tested in tests/brief.test.ts.
 */

export interface BriefFrame {
  title: string;
  prompt: string | null;
}

export interface ConceptBriefInput {
  scene: Scene;
  outfit: Outfit;
  frames: BriefFrame[];
  /** True for instant-preview placeholder sets; the brief is labelled PREVIEW. */
  previewMode: boolean;
  /** True when frames were face-matched to the uploaded photo. */
  faceMatched?: boolean;
  /** ISO date string (yyyy-mm-dd) injected by the caller for determinism. */
  date: string;
}

export function buildConceptBrief({ scene, outfit, frames, previewMode, faceMatched, date }: ConceptBriefInput): string {
  const lines: string[] = [
    `# Pre-Wedding Concept Brief${previewMode ? ' (PREVIEW)' : ''}`,
    '',
    `Generated ${date} with Pre-Nano Wedding Photoshoot.`,
    '',
  ];
  if (previewMode) {
    lines.push(
      '> PREVIEW brief: frames are placeholder concept cards, not AI generations.',
      '> The scene, outfit, poses and prompts below are the real plan — use',
      '> the free face-matched generator in the app to generate the frames.',
      '',
    );
  } else if (faceMatched) {
    lines.push(
      '> Face-matched concept frames: the main person\'s face identity comes',
      '> from the uploaded reference photo (free identity model). The partner',
      '> is AI-generated. Concepts only — not photographs of a real event.',
      '',
    );
  } else {
    lines.push(
      '> Concept-only frames: faces are generic AI-generated people and do',
      '> NOT match any uploaded photo. Use them for scene/outfit/pose planning.',
      '',
    );
  }
  lines.push(
    '## Scene',
    '',
    `**${scene.description}**`,
    '',
    scene.scene,
    '',
    '## Outfit direction',
    '',
    `**${outfit.name}**`,
    '',
    outfit.description,
    '',
    '## Style lock (identical across all frames)',
    '',
    scene.styleLock,
    '',
    '## Shot list',
    '',
  );
  if (frames.length === 0) {
    lines.push('_No frames generated yet — generate a set in the app first._', '');
  } else {
    frames.forEach((frame, i) => {
      lines.push(`${i + 1}. **${frame.title}** — 9:16 portrait, faces clear and in focus.`);
    });
    lines.push('');
  }
  lines.push(
    '## Photographer notes',
    '',
    '- One session, one lighting setup: keep colour tone, mood and filter',
    '  locked across the set, as in the style lock above.',
    '- Candid energy over stiff posing: genuine laughter, movement, connection.',
    '- Faces visible in every frame; check expressions before moving on.',
    '- Face-matched frames preserve the main person only; plan the partner\'s',
    '  look with the couple directly.',
    '- Shoot vertical 9:16 masters; crop for print from the full frame.',
    '',
    '## Prompt summary (shared set instructions)',
    '',
    '```text',
    buildSetInstructions(scene, outfit),
    '```',
    '',
  );
  const withPrompts = frames.filter((frame) => frame.prompt);
  if (withPrompts.length > 0) {
    lines.push('## Full frame prompts', '');
    withPrompts.forEach((frame) => {
      lines.push(`### ${frame.title}`, '', '```text', frame.prompt!, '```', '');
    });
  }
  lines.push(
    '---',
    '',
    'Concepts only: agree the look with the couple before booking locations,',
    'outfits and crew. Only use photos of people who consented to this use.',
    '',
  );
  return lines.join('\n');
}
