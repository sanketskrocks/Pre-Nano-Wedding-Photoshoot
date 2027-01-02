import { describe, expect, it } from 'vitest';
import { createPreviewImages, previewCardDataUri, wrapText } from '../lib/demo';
import { outfitOptions, sceneOptions } from '../constants';

const scene = sceneOptions.mountainSunset;
const outfit = outfitOptions.elegantBoho;

describe('instant preview', () => {
  it('creates a full labelled set instantly, no generation', () => {
    const images = createPreviewImages(scene, outfit, 4, () => 0);
    expect(images).toHaveLength(4);
    for (const [i, image] of images.entries()) {
      expect(image.id).toBe(i + 1);
      expect(image.status).toBe('success');
      expect(image.prompt).toContain(scene.scene);
      expect(image.prompt).toContain(outfit.description.replace(/\*\*/g, ''));
      expect(image.url).toMatch(/^data:image\/svg\+xml/);
      const svg = decodeURIComponent(image.url!.split(',')[1]);
      expect(svg).toContain('PREVIEW');
      expect(svg).toContain(`Placeholder concept card ${i + 1} of 4`);
      expect(svg).toContain('Free face-matched generation: no key, no payment');
    }
  });

  it('labels the one-frame preview without a stale set size', () => {
    const images = createPreviewImages(scene, outfit, 1, () => 0);
    expect(images).toHaveLength(1);
    const svg = decodeURIComponent(images[0].url!.split(',')[1]);
    expect(svg).toContain('Placeholder concept card</text>');
    expect(svg).not.toContain('of 4');
  });

  it('escapes XML in card text', () => {
    const uri = previewCardDataUri({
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

