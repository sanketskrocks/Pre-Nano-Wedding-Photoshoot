/**
 * Lazy loaders for embedded scene sample-preview thumbnails.
 * Each scene is its own module/chunk (base64 JPEG data URI), fetched
 * only when its preset card approaches the viewport, so the initial
 * bundle carries none of the image weight. Embedded as text because
 * the release pipeline pushes UTF-8 snapshots only (binary assets
 * cannot be pushed); see docs/SCENE-REFERENCES.md.
 */

export const SCENE_IMAGE_LOADERS: Record<string, () => Promise<string>> = {
  artDecoBar: () => import('./artDecoBar').then((m) => m.default),
  blackAndWhiteStudio: () => import('./blackAndWhiteStudio').then((m) => m.default),
  bollywoodRoyaltyPastel: () => import('./bollywoodRoyaltyPastel').then((m) => m.default),
  cinematicTwilightSparkles: () => import('./cinematicTwilightSparkles').then((m) => m.default),
  dawnBeachMoody: () => import('./dawnBeachMoody').then((m) => m.default),
  goldenFieldModern: () => import('./goldenFieldModern').then((m) => m.default),
  haldiMorning: () => import('./haldiMorning').then((m) => m.default),
  kyotoCherry: () => import('./kyotoCherry').then((m) => m.default),
  luxurySnow: () => import('./luxurySnow').then((m) => m.default),
  mehndiGarden: () => import('./mehndiGarden').then((m) => m.default),
  minimalistFilm: () => import('./minimalistFilm').then((m) => m.default),
  mistyMornLake: () => import('./mistyMornLake').then((m) => m.default),
  modernUrban: () => import('./modernUrban').then((m) => m.default),
  mountainSunset: () => import('./mountainSunset').then((m) => m.default),
  nightSparklesFlash: () => import('./nightSparklesFlash').then((m) => m.default),
  palaceEditorialDaylight: () => import('./palaceEditorialDaylight').then((m) => m.default),
  pinkFlowerCandid: () => import('./pinkFlowerCandid').then((m) => m.default),
  rainParis: () => import('./rainParis').then((m) => m.default),
  redwoodForestAdventure: () => import('./redwoodForestAdventure').then((m) => m.default),
  sangeetNight: () => import('./sangeetNight').then((m) => m.default),
  sareeKurtaModern: () => import('./sareeKurtaModern').then((m) => m.default),
  templeEditorial: () => import('./templeEditorial').then((m) => m.default),
  tuscanVineyardPastel: () => import('./tuscanVineyardPastel').then((m) => m.default),
  urbanLoftMinimal: () => import('./urbanLoftMinimal').then((m) => m.default),
};

export const SCENE_IMAGE_KEYS: string[] = Object.keys(SCENE_IMAGE_LOADERS);
