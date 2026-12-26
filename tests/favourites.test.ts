import { describe, expect, it } from 'vitest';
import {
  addFavourite,
  isFavourite,
  parseFavourites,
  removeFavourite,
  serializeFavourites,
  MAX_FAVOURITES,
  type FavouriteCombo,
} from '../lib/favourites';
import { outfitOptions, sceneOptions } from '../constants';

const haldi: FavouriteCombo = {
  sceneKey: 'haldiMorning',
  outfitKey: 'haldiYellow',
  label: 'Haldi Morning × Haldi Yellow',
  createdAt: 1,
};
const sangeet: FavouriteCombo = {
  sceneKey: 'sangeetNight',
  outfitKey: 'sangeetSequin',
  label: 'Sangeet Night × Sangeet Sequin Glam',
  createdAt: 2,
};

describe('favourites', () => {
  it('adds newest first and dedupes by combo', () => {
    let favs = addFavourite([], haldi);
    favs = addFavourite(favs, sangeet);
    expect(favs.map((f) => f.sceneKey)).toEqual(['sangeetNight', 'haldiMorning']);
    favs = addFavourite(favs, { ...haldi, createdAt: 3 });
    expect(favs).toHaveLength(2);
    expect(favs[0].sceneKey).toBe('haldiMorning');
  });

  it('caps the list and reports membership', () => {
    let favs: FavouriteCombo[] = [];
    for (let i = 0; i < MAX_FAVOURITES + 5; i += 1) {
      favs = addFavourite(favs, { ...haldi, label: `combo ${i}`, createdAt: i, outfitKey: i % 2 ? 'haldiYellow' : 'mehndiGreenPink', sceneKey: i % 2 ? 'haldiMorning' : 'mehndiGarden' });
    }
    expect(favs.length).toBeLessThanOrEqual(MAX_FAVOURITES);
    expect(isFavourite([haldi], 'haldiMorning', 'haldiYellow')).toBe(true);
    expect(isFavourite([haldi], 'haldiMorning', 'sangeetSequin')).toBe(false);
  });

  it('removes a combo', () => {
    expect(removeFavourite([haldi, sangeet], 'haldiMorning', 'haldiYellow')).toEqual([sangeet]);
  });

  it('round-trips through storage serialisation', () => {
    const raw = serializeFavourites([haldi, sangeet]);
    const parsed = parseFavourites(raw, Object.keys(sceneOptions), Object.keys(outfitOptions));
    expect(parsed).toEqual([haldi, sangeet]);
  });

  it('drops malformed or stale entries instead of crashing', () => {
    expect(parseFavourites(null, [], [])).toEqual([]);
    expect(parseFavourites('not json', [], [])).toEqual([]);
    expect(parseFavourites('{"a":1}', [], [])).toEqual([]);
    const raw = JSON.stringify([
      haldi,
      { sceneKey: 'goneScene', outfitKey: 'haldiYellow', label: 'stale', createdAt: 9 },
      { sceneKey: 'haldiMorning' },
      'junk',
      haldi,
    ]);
    const parsed = parseFavourites(raw, Object.keys(sceneOptions), Object.keys(outfitOptions));
    expect(parsed).toEqual([haldi]);
  });
});
