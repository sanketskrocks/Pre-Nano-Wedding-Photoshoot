import type { GeneratedImage, Outfit, Scene } from '../types';
import { buildFramePrompt, frameCaption, pickPoses } from './prompt';

/**
 * Instant preview: lets anyone explore the full UI — scene/outfit
 * selection, the single-frame flow, preview, downloads and the contact
 * sheet — instantly, with no generation at all.
 *
 * Preview frames are clearly labelled placeholder concept cards rendered
 * as inline SVG. They are never presented as AI generations: every card
 * says PREVIEW and points to the free face-matched generator.
 */

const GRADIENTS: Array<[string, string]> = [
  ['#2a2113', '#8a6a2f'],
  ['#141c2e', '#4a2f4f'],
  ['#16241c', '#2f4a38'],
  ['#1b2340', '#b45a2d'],
  ['#10241f', '#b08a3e'],
  ['#232323', '#55504a'],
];

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Wrap text to a max character width for the SVG card. */
export function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line.length > 0 && line.length + 1 + word.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export interface PreviewCardInput {
  sceneDescription: string;
  outfitName: string;
  poseTitle: string;
  frameNumber: number;
  /** Total cards in this preview set; omit/1 for the one-frame flow. */
  frameCount?: number;
}

/** One labelled DEMO placeholder card as an SVG data URI (9:16, 540x960). */
export function previewCardDataUri({ sceneDescription, outfitName, poseTitle, frameNumber, frameCount = 1 }: PreviewCardInput): string {
  const cardLabel =
    frameCount > 1
      ? `Placeholder concept card ${frameNumber} of ${frameCount}`
      : 'Placeholder concept card';
  const [from, to] = GRADIENTS[(frameNumber - 1) % GRADIENTS.length];
  const poseLines = wrapText(poseTitle, 26).slice(0, 4);
  const sceneLines = wrapText(sceneDescription, 34).slice(0, 2);
  const poseText = poseLines
    .map((line, i) => `<text x="270" y="${470 + i * 44}" font-size="34" font-weight="600" fill="#ffffff" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${escapeXml(line)}</text>`)
    .join('');
  const sceneText = sceneLines
    .map((line, i) => `<text x="270" y="${700 + i * 34}" font-size="24" fill="#e3b86b" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${escapeXml(line)}</text>`)
    .join('');

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960" viewBox="0 0 540 960">',
    '<defs>',
    `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`,
    '</defs>',
    '<rect width="540" height="960" fill="url(#g)"/>',
    '<circle cx="270" cy="300" r="86" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="3"/>',
    '<circle cx="270" cy="300" r="34" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="3"/>',
    `<text x="270" y="120" font-size="30" font-weight="800" letter-spacing="8" fill="#ffffff" text-anchor="middle" font-family="Inter, system-ui, sans-serif">PREVIEW</text>`,
    `<text x="270" y="162" font-size="21" fill="#e3b86b" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${cardLabel}</text>`,
    poseText,
    sceneText,
    `<text x="270" y="800" font-size="24" fill="#ffffff" text-anchor="middle" font-family="Inter, system-ui, sans-serif">Outfit: ${escapeXml(outfitName)}</text>`,
    '<text x="270" y="884" font-size="20" fill="#e3b86b" text-anchor="middle" font-family="Inter, system-ui, sans-serif">Free face-matched generation: no key, no payment</text>',
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Build a full preview set for a scene/outfit, in the same shape the generators produce, so preview/download/contact-sheet all work unchanged.
 */
export function createPreviewImages(
  scene: Scene,
  outfit: Outfit,
  count = 1,
  random: () => number = Math.random,
): GeneratedImage[] {
  return pickPoses(scene, count, random).map((pose, i) => ({
    id: i + 1,
    url: previewCardDataUri({
      sceneDescription: scene.description,
      outfitName: outfit.name,
      poseTitle: frameCaption(pose.description, i),
      frameNumber: i + 1,
      frameCount: count,
    }),
    title: `${i + 1}. ${frameCaption(pose.description, i)}`,
    // Carry the real prompt so prompt transparency and the concept brief
    // work identically in preview mode.
    prompt: buildFramePrompt(scene, outfit, pose.description, i, 'identity'),
    status: 'success' as const,
  }));
}
