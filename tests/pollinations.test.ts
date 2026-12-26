import { describe, expect, it } from 'vitest';
import {
  buildPollinationsUrl,
  computeFreeSlotWaitMs,
  frameSeeds,
  isFreeLimitStatus,
  normalizeSeed,
  parseRetryAfterFromText,
  parseRetryAfterHeader,
  runSequentialQueue,
} from '../lib/pollinations';

describe('buildPollinationsUrl', () => {
  it('builds the free no-key URL with size, seed and safe flag', () => {
    const url = buildPollinationsUrl('a couple at Haldi, marigolds & laughter', 42);
    expect(url).toBe(
      'https://image.pollinations.ai/prompt/a%20couple%20at%20Haldi%2C%20marigolds%20%26%20laughter?width=432&height=768&seed=42&safe=true',
    );
  });

  it('encodes slashes and newlines in prompts', () => {
    const url = buildPollinationsUrl('scene: palace/jharokha\npose: laughing', 7);
    expect(url).not.toContain('palace/jharokha');
    expect(url).toContain(encodeURIComponent('scene: palace/jharokha\npose: laughing'));
  });
});

describe('seeds', () => {
  it('normalises seeds to non-negative integers', () => {
    expect(normalizeSeed(-5)).toBe(5);
    expect(normalizeSeed(3.9)).toBe(3);
    expect(normalizeSeed(Number.NaN)).toBe(0);
  });

  it('gives distinct deterministic frame seeds', () => {
    const seeds = frameSeeds(100, 4);
    expect(seeds).toHaveLength(4);
    expect(new Set(seeds).size).toBe(4);
    expect(frameSeeds(100, 4)).toEqual(seeds);
  });
});

describe('free-limit detection and retry parsing', () => {
  it('treats 402 and 429 as free-limit responses', () => {
    expect(isFreeLimitStatus(402)).toBe(true);
    expect(isFreeLimitStatus(429)).toBe(true);
    expect(isFreeLimitStatus(200)).toBe(false);
    expect(isFreeLimitStatus(500)).toBe(false);
  });

  it('parses JSON retry fields', () => {
    expect(parseRetryAfterFromText('{"error":"FREE_LIMIT","retryAfter":32}')).toBe(32);
    expect(parseRetryAfterFromText('{"retry_after": 45.2}')).toBe(46);
  });

  it('parses prose retry messages', () => {
    expect(parseRetryAfterFromText('Rate limited. Retry after 30 seconds.')).toBe(30);
    expect(parseRetryAfterFromText('Please try again in 45s')).toBe(45);
    expect(parseRetryAfterFromText('wait 1 minute before retrying')).toBe(60);
  });

  it('returns null when nothing is parseable', () => {
    expect(parseRetryAfterFromText('something broke')).toBeNull();
    expect(parseRetryAfterFromText('')).toBeNull();
    expect(parseRetryAfterFromText(null)).toBeNull();
  });

  it('parses Retry-After headers (seconds and HTTP date)', () => {
    expect(parseRetryAfterHeader('45')).toBe(45);
    const now = Date.parse('2026-12-26T12:00:00Z');
    expect(parseRetryAfterHeader('Sat, 26 Dec 2026 12:00:30 GMT', now)).toBe(30);
    expect(parseRetryAfterHeader('nonsense', now)).toBeNull();
    expect(parseRetryAfterHeader(null)).toBeNull();
  });

  it('computes the wait for the next free slot', () => {
    expect(computeFreeSlotWaitMs(null, 100_000)).toBe(0);
    expect(computeFreeSlotWaitMs(100_000, 110_000)).toBe(35_000);
    expect(computeFreeSlotWaitMs(100_000, 200_000)).toBe(0);
  });
});

describe('runSequentialQueue', () => {
  it('runs items strictly in order, one at a time', async () => {
    const order: string[] = [];
    let active = 0;
    let maxActive = 0;
    const results = await runSequentialQueue([1, 2, 3], async (item) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      order.push(`start-${item}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push(`end-${item}`);
      active -= 1;
      return item * 10;
    });
    expect(maxActive).toBe(1);
    expect(order).toEqual(['start-1', 'end-1', 'start-2', 'end-2', 'start-3', 'end-3']);
    expect(results).toEqual([
      { status: 'fulfilled', value: 10 },
      { status: 'fulfilled', value: 20 },
      { status: 'fulfilled', value: 30 },
    ]);
  });

  it('continues after a failed item and reports progress', async () => {
    const started: number[] = [];
    const results = await runSequentialQueue(
      ['a', 'b', 'c'],
      async (item) => {
        if (item === 'b') throw new Error('boom');
        return item.toUpperCase();
      },
      { onItemStart: (_item, index) => started.push(index) },
    );
    expect(started).toEqual([0, 1, 2]);
    expect(results[0]).toEqual({ status: 'fulfilled', value: 'A' });
    expect(results[1].status).toBe('rejected');
    expect(results[2]).toEqual({ status: 'fulfilled', value: 'C' });
  });

  it('stops before the next item when shouldStop is true', async () => {
    let stop = false;
    const results = await runSequentialQueue(
      [1, 2, 3],
      async (item) => {
        stop = true;
        return item;
      },
      { shouldStop: () => stop },
    );
    expect(results).toHaveLength(1);
  });
});
