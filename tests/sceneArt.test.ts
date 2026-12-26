import { describe, expect, it } from 'vitest';
import { SCENE_IMAGE_KEYS } from '../lib/sceneImages';
import { sceneOptions, outfitOptions } from '../constants';
import {
  SCENE_ART,
  OUTFIT_SWATCHES,
  sceneArt,
  sceneReference,
  sceneTitle,
  outfitSwatch,
} from '../lib/sceneArt';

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

  it('embeds a lazy sample reference thumbnail for every scene', async () => {
    expect(SCENE_IMAGE_KEYS).toHaveLength(24);
    expect([...SCENE_IMAGE_KEYS].sort()).toEqual(Object.keys(sceneOptions).sort());
    for (const key of Object.keys(sceneOptions)) {
      const ref = await sceneReference(key);
      expect(ref, key).toMatch(/^data:image\/jpeg;base64,\/9j\//);
      // ~12-32 KB JPEGs -> ~16-44k base64 chars; bounds catch empty or
      // accidentally unoptimised (multi-hundred-KB) thumbnails.
      expect(ref!.length, `${key} thumbnail size`).toBeGreaterThan(10_000);
      expect(ref!.length, `${key} thumbnail size`).toBeLessThan(80_000);
      const bytes = Buffer.from(ref!.split(',')[1], 'base64');
      expect(bytes[0], `${key} JPEG magic`).toBe(0xff);
      expect(bytes[1], `${key} JPEG magic`).toBe(0xd8);
      expect(bytes.length, `${key} decoded size`).toBeGreaterThan(8_000);
      expect(bytes.length, `${key} decoded size`).toBeLessThan(60_000);
    }
    await expect(sceneReference('nope')).resolves.toBeNull();
  });

  it('derives short card titles from catalogue descriptions', () => {
    expect(sceneTitle('Haldi Morning: Turmeric, Marigolds & Laughter')).toBe('Haldi Morning');
    expect(sceneTitle('Modern Architecture at Golden Hour')).toBe('Modern Architecture at Golden Hour');
  });
});
