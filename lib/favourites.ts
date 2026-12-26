import type { OutfitKey, SceneKey } from '../types';

/**
 * Favourite scene+outfit combinations, persisted in localStorage by the UI.
 * All logic here is pure and unit-tested (tests/favourites.test.ts);
 * storage access itself stays in App.tsx.
 */

export interface FavouriteCombo {
  sceneKey: SceneKey;
  outfitKey: OutfitKey;
  /** Human label shown in the UI, e.g. "Haldi Morning × Haldi Yellow". */
  label: string;
  createdAt: number;
}

export const FAVOURITES_STORAGE_KEY = 'pre-nano-favourites-v1';
export const MAX_FAVOURITES = 12;

export function comboId(combo: Pick<FavouriteCombo, 'sceneKey' | 'outfitKey'>): string {
  return `${combo.sceneKey}::${combo.outfitKey}`;
}

export function isFavourite(
  favourites: FavouriteCombo[],
  sceneKey: SceneKey,
  outfitKey: OutfitKey,
): boolean {
  return favourites.some((fav) => fav.sceneKey === sceneKey && fav.outfitKey === outfitKey);
}

/**
 * Add a combo newest-first. Re-adding an existing combo moves it to the
 * front instead of duplicating it. The list is capped at MAX_FAVOURITES.
 */
export function addFavourite(
  favourites: FavouriteCombo[],
  combo: FavouriteCombo,
): FavouriteCombo[] {
  const rest = favourites.filter((fav) => comboId(fav) !== comboId(combo));
  return [combo, ...rest].slice(0, MAX_FAVOURITES);
}

export function removeFavourite(
  favourites: FavouriteCombo[],
  sceneKey: SceneKey,
  outfitKey: OutfitKey,
): FavouriteCombo[] {
  return favourites.filter((fav) => !(fav.sceneKey === sceneKey && fav.outfitKey === outfitKey));
}

export function serializeFavourites(favourites: FavouriteCombo[]): string {
  return JSON.stringify(favourites);
}

/**
 * Parse stored favourites defensively: anything malformed, or pointing at a
 * scene/outfit that no longer exists, is dropped rather than crashing the UI.
 */
export function parseFavourites(
  raw: string | null,
  validSceneKeys: readonly string[],
  validOutfitKeys: readonly string[],
): FavouriteCombo[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const scenes = new Set(validSceneKeys);
  const outfits = new Set(validOutfitKeys);
  const seen = new Set<string>();
  const result: FavouriteCombo[] = [];
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { sceneKey, outfitKey, label, createdAt } = entry as Record<string, unknown>;
    if (typeof sceneKey !== 'string' || !scenes.has(sceneKey)) continue;
    if (typeof outfitKey !== 'string' || !outfits.has(outfitKey)) continue;
    const id = `${sceneKey}::${outfitKey}`;
    if (seen.has(id)) continue;
    seen.add(id);
    result.push({
      sceneKey: sceneKey as SceneKey,
      outfitKey: outfitKey as OutfitKey,
      label: typeof label === 'string' && label.trim() ? label : id,
      createdAt: typeof createdAt === 'number' ? createdAt : 0,
    });
    if (result.length >= MAX_FAVOURITES) break;
  }
  return result;
}
