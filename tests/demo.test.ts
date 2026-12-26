import { describe, expect, it } from 'vitest';
import { createDemoImages, demoCardDataUri, wrapText } from '../lib/demo';
import { isApiKeyConfigured } from '../services/geminiService';
import { outfitOptions, sceneOptions } from '../constants';

const scene = sceneOptions.mountainSunset;
const outfit = outfitOptions.elegantBoho;

describe('demo mode', () => {
  it('creates a full labelled set with no API key or photo', () => {
    const images = createDemoImages(scene, outfit, 4, () => 0);
    expect(images).toHaveLength(4);
    for (const [i, image] of images.entries()) {
      expect(image.id).toBe(i + 1);
      expect(image.status).toBe('success');
      expect(image.prompt).toContain(scene.scene);
      expect(image.prompt).toContain(outfit.description);
      expect(image.url).toMatch(/^data:image\/svg\+xml/);
      const svg = decodeURIComponent(image.url!.split(',')[1]);
      expect(svg).toContain('DEMO');
      expect(svg).toContain('Placeholder concept card');
      expect(svg).toContain('Add a Gemini API key for real AI frames');
    }
  });

  it('escapes XML in card text', () => {
    const uri = demoCardDataUri({
      sceneDescription: 'A <b>bold</b> & "quoted" scene',
      outfitName: 'Silk & Satin',
      poseTitle: 'Kiss <now>',
      frameNumber: 1,
    });
    const svg = decodeURIComponent(uri.split(',')[1]);
    expect(svg).not.toContain('<b>bold</b>');
    expect(svg).toContain('&lt;b&gt;');
    expect(svg).toContain('Silk &amp; Satin');
  });
});

describe('wrapText', () => {
  it('wraps on word boundaries within the width', () => {
    const lines = wrapText('walking hand in hand along the trail together', 16);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(16);
    }
    expect(lines.join(' ')).toBe('walking hand in hand along the trail together');
  });

  it('handles empty input', () => {
    expect(wrapText('', 10)).toEqual([]);
  });
});

describe('isApiKeyConfigured', () => {
  it('treats missing or blank keys as not configured', () => {
    expect(isApiKeyConfigured(undefined)).toBe(false);
    expect(isApiKeyConfigured('')).toBe(false);
    expect(isApiKeyConfigured('   ')).toBe(false);
  });

  it('accepts a non-empty key', () => {
    expect(isApiKeyConfigured('test-key-value')).toBe(true);
  });
});
