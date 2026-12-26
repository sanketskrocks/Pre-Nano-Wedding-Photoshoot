/**
 * Preset-card art direction: each scene gets a real AI-generated sample
 * reference thumbnail (embedded base64 JPEG in lib/sceneImages/<key>.ts,
 * lazy-loaded per card; see docs/SCENE-REFERENCES.md for prompts/seeds
 * and why thumbnails ship as text modules) so users can see the result
 * they are choosing, layered over a cinematic CSS gradient that remains
 * the fallback while loading, if the image fails, or offline.
 * Pure data + lookup, unit-tested for full catalogue coverage.
 */

import { SCENE_IMAGE_LOADERS } from './sceneImages';

export interface SceneArt {
  category: string;
  /** CSS background for the preset card thumbnail. */
  background: string;
}

const art = (category: string, background: string): SceneArt => ({ category, background });

export const SCENE_ART: Record<string, SceneArt> = {
  cinematicTwilightSparkles: art('Twilight', 'linear-gradient(160deg,#1b2340 0%,#3a2b4f 45%,#b45a2d 100%)'),
  pinkFlowerCandid: art('Garden', 'linear-gradient(160deg,#7fae6d 0%,#c9d8a3 45%,#e8b7c8 100%)'),
  sareeKurtaModern: art('Editorial', 'linear-gradient(160deg,#2b2b2e 0%,#6b5a44 55%,#d9a45b 100%)'),
  nightSparklesFlash: art('Night', 'linear-gradient(160deg,#050607 0%,#1c1a17 55%,#8a4b1f 100%)'),
  blackAndWhiteStudio: art('Studio', 'linear-gradient(160deg,#f0ede8 0%,#8f8c86 55%,#232323 100%)'),
  mistyMornLake: art('Dawn', 'linear-gradient(160deg,#cfd8d4 0%,#93a8a4 55%,#4d625e 100%)'),
  mountainSunset: art('Golden hour', 'linear-gradient(160deg,#3d4a6b 0%,#b06a4a 55%,#e8b06a 100%)'),
  goldenFieldModern: art('Golden hour', 'linear-gradient(160deg,#8a6a2f 0%,#d9a94f 55%,#f0d48a 100%)'),
  dawnBeachMoody: art('Coastal', 'linear-gradient(160deg,#33424a 0%,#7a6a5e 55%,#c8a583 100%)'),
  tuscanVineyardPastel: art('Estate', 'linear-gradient(160deg,#a8b98a 0%,#d8c9a3 55%,#e8dcc0 100%)'),
  redwoodForestAdventure: art('Forest', 'linear-gradient(160deg,#16241c 0%,#2f4a38 55%,#7a8a5e 100%)'),
  kyotoCherry: art('Blossom', 'linear-gradient(160deg,#f2d7dd 0%,#e3aebc 55%,#a86a7d 100%)'),
  urbanLoftMinimal: art('Interior', 'linear-gradient(160deg,#e8e4dc 0%,#b8b2a6 55%,#55504a 100%)'),
  minimalistFilm: art('Interior', 'linear-gradient(160deg,#ddd5c6 0%,#a89a84 55%,#4c463c 100%)'),
  modernUrban: art('City', 'linear-gradient(160deg,#1d2739 0%,#3d4f6e 55%,#c98a4b 100%)'),
  bollywoodRoyaltyPastel: art('Palace', 'linear-gradient(160deg,#e5d3c0 0%,#c9a184 55%,#7d5540 100%)'),
  luxurySnow: art('Alpine', 'linear-gradient(160deg,#dfe9f2 0%,#9db8cc 55%,#3d5a73 100%)'),
  rainParis: art('City', 'linear-gradient(160deg,#3a3f4a 0%,#6e6258 55%,#c9a06a 100%)'),
  artDecoBar: art('Noir', 'linear-gradient(160deg,#10241f 0%,#1f4038 55%,#b08a3e 100%)'),
  haldiMorning: art('Haldi', 'linear-gradient(160deg,#f0c94f 0%,#e09a2e 55%,#b45a1d 100%)'),
  mehndiGarden: art('Mehndi', 'linear-gradient(160deg,#2f5d3a 0%,#7d9a4a 45%,#c94f7d 100%)'),
  sangeetNight: art('Sangeet', 'linear-gradient(160deg,#141c2e 0%,#4a2f4f 55%,#d98a3e 100%)'),
  templeEditorial: art('Temple', 'linear-gradient(160deg,#cbb79a 0%,#9a7d5c 55%,#57452f 100%)'),
  palaceEditorialDaylight: art('Palace', 'linear-gradient(160deg,#efe6d4 0%,#c9a86a 55%,#6e4f3a 100%)'),
};

const FALLBACK: SceneArt = art('Scene', 'linear-gradient(160deg,#2a2a2e,#55504a)');

export function sceneArt(key: string): SceneArt {
  return SCENE_ART[key] ?? FALLBACK;
}

const referenceCache = new Map<string, Promise<string | null>>();

/**
 * Sample reference thumbnail for a scene preset, as an embedded
 * `data:image/jpeg` URI. Each thumbnail is its own lazily-imported
 * module/chunk, so nothing is fetched until a card asks for it and
 * the initial bundle stays light; results are cached per scene.
 * These are AI-generated indicative previews (labelled "Sample
 * preview" in the UI), never user results. Unknown keys and load
 * failures resolve to null (gradient-only card).
 */
export function sceneReference(key: string): Promise<string | null> {
  const loader = SCENE_IMAGE_LOADERS[key];
  if (!loader || !SCENE_ART[key]) return Promise.resolve(null);
  let pending = referenceCache.get(key);
  if (!pending) {
    pending = loader().catch(() => null);
    referenceCache.set(key, pending);
  }
  return pending;
}

/** Short display title: text before the colon in the catalogue description. */
export function sceneTitle(description: string): string {
  return description.split(':')[0].trim();
}

/** Colour dot for outfit chips, keyed by outfit id with a neutral fallback. */
export const OUTFIT_SWATCHES: Record<string, string> = {
  elegantNightFormal: '#1c1c1e',
  pastelSpringInfluencer: '#cfe3c0',
  boldModernIndian: '#26262a',
  darkMoodyInfluencer: '#5e2430',
  monochromaticInfluencer: '#3a3a3e',
  chicKnits: '#e6dcc8',
  elegantBoho: '#e3b7a4',
  rusticCasual: '#e8d48a',
  resortWear: '#c96f4a',
  minimalistChic: '#f2ede2',
  adventureLook: '#4a5d43',
  etherealKimono: '#f0c9d4',
  modernMinimalism: '#8a8d91',
  fusionWear: '#a8bfa5',
  indianRoyalty: '#f0d3dd',
  winterLuxury: '#2c3e57',
  parisianFormal: '#c9b498',
  vintageGlam: '#6e2434',
  haldiYellow: '#e8b13e',
  mehndiGreenPink: '#c94f7d',
  sangeetSequin: '#3d4f8a',
};

export function outfitSwatch(key: string): string {
  return OUTFIT_SWATCHES[key] ?? '#a7a29a';
}
