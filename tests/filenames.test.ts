import { describe, expect, it } from 'vitest';
import {
  contactSheetDownloadName,
  frameDownloadName,
  MAX_SLUG_LENGTH,
  sanitizeFileName,
} from '../lib/filenames';

describe('sanitizeFileName', () => {
  it('lowercases and hyphenates a normal title', () => {
    expect(sanitizeFileName('1. Candidly dancing, sparklers!')).toBe('1-candidly-dancing-sparklers');
  });

  it('collapses runs of punctuation and trims hyphens', () => {
    expect(sanitizeFileName('  --Hello   World--  ')).toBe('hello-world');
  });

  it('strips accents via unicode normalisation', () => {
    expect(sanitizeFileName('Café au lait — fiancé')).toBe('cafe-au-lait-fiance');
  });

  it('falls back to "untitled" when nothing usable remains', () => {
    expect(sanitizeFileName('!!! ???')).toBe('untitled');
    expect(sanitizeFileName('')).toBe('untitled');
  });

  it('caps length without leaving a trailing hyphen', () => {
    const slug = sanitizeFileName('word '.repeat(40));
    expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('download names', () => {
  it('builds a frame filename', () => {
    expect(frameDownloadName('2. Walking hand-in-hand')).toBe('pre-wedding-2-walking-hand-in-hand.png');
  });

  it('builds a contact-sheet filename from the scene', () => {
    expect(contactSheetDownloadName('Kyoto Cherry Blossoms')).toBe(
      'pre-wedding-contact-sheet-kyoto-cherry-blossoms.png',
    );
  });
});
