import { describe, expect, it } from 'vitest';
import {
  isValidApiKey,
  maskApiKey,
  normalizeApiKey,
  parseStoredApiKey,
} from '../lib/apiKey';

describe('normalizeApiKey', () => {
  it('trims surrounding whitespace from a pasted key', () => {
    expect(normalizeApiKey('  AIzaSyExampleKey123  ')).toBe('AIzaSyExampleKey123');
    expect(normalizeApiKey('\nAIzaSyExampleKey123\n')).toBe('AIzaSyExampleKey123');
  });

  it('rejects empty and missing values', () => {
    expect(normalizeApiKey('')).toBeNull();
    expect(normalizeApiKey('   ')).toBeNull();
    expect(normalizeApiKey(null)).toBeNull();
    expect(normalizeApiKey(undefined)).toBeNull();
  });

  it('rejects values containing whitespace (wrong paste)', () => {
    expect(normalizeApiKey('my api key')).toBeNull();
    expect(normalizeApiKey('AIzaSyExample Key123')).toBeNull();
  });

  it('accepts non-Google-shaped keys (loose validation)', () => {
    expect(normalizeApiKey('some-future-key_format.123')).toBe('some-future-key_format.123');
  });
});

describe('isValidApiKey', () => {
  it('mirrors normalizeApiKey', () => {
    expect(isValidApiKey('AIzaSyExampleKey123')).toBe(true);
    expect(isValidApiKey('')).toBe(false);
    expect(isValidApiKey(undefined)).toBe(false);
  });
});

describe('maskApiKey', () => {
  it('shows only the last four characters', () => {
    expect(maskApiKey('AIzaSyExampleKeyWXYZ')).toBe('••••WXYZ');
  });

  it('fully masks short values', () => {
    expect(maskApiKey('abc')).toBe('••••');
    expect(maskApiKey('abcd')).toBe('••••');
    expect(maskApiKey('')).toBe('••••');
  });

  it('never reveals the full key', () => {
    const key = 'AIzaSyExampleKey1234567890';
    expect(maskApiKey(key)).not.toContain(key.slice(0, -4));
  });
});

describe('parseStoredApiKey', () => {
  it('returns a stored key and rejects junk', () => {
    expect(parseStoredApiKey('AIzaSyExampleKey123')).toBe('AIzaSyExampleKey123');
    expect(parseStoredApiKey(null)).toBeNull();
    expect(parseStoredApiKey('not a key')).toBeNull();
  });
});
