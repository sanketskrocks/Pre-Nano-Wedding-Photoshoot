import { describe, expect, it } from 'vitest';
import { sceneOptions, outfitOptions } from '../constants';
import { SCENE_ART, OUTFIT_SWATCHES, sceneArt, sceneTitle, outfitSwatch } from '../lib/sceneArt';

describe('scene preset art', () => {
  it('covers every scene in the catalogue with category + gradient', () => {
    for (const key of Object.keys(sceneOptions)) {
      expect(SCENE_ART[key], key).toBeDefined();
      expect(sceneArt(key).category.length).toBeGreaterThan(0);
      expect(sceneArt(key).background).toContain('linear-gradient');
    }
    expect(Object.keys(SCENE_ART)).toHaveLength(Object.keys(sceneOptions).length);
  });

  it('falls back gracefully for unknown keys', () => {
    expect(sceneArt('nope').background).toContain('linear-gradient');
    expect(outfitSwatch('nope')).toMatch(/^#/);
  });

  it('covers every outfit with a swatch colour', () => {
    for (const key of Object.keys(outfitOptions)) {
      expect(OUTFIT_SWATCHES[key], key).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('derives short card titles from catalogue descriptions', () => {
    expect(sceneTitle('Haldi Morning: Turmeric, Marigolds & Laughter')).toBe('Haldi Morning');
    expect(sceneTitle('Modern Architecture at Golden Hour')).toBe('Modern Architecture at Golden Hour');
  });
});
