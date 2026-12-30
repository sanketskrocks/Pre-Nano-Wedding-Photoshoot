import { describe, expect, it, vi } from 'vitest';
import {
  IDENTITY_PROVIDERS,
  IDENTITY_SPACE_NAMES,
  IdentityGenerationError,
  buildEditFramePrompt,
  buildProviderData,
  buildProviderPrompt,
  buildFireRedEditData,
  buildFireRedEditPrompt,
  classifyIdentityError,
  extractImageUrls,
  extractProviderImageUrls,
  friendlyIdentityError,
  isQuotaError,
  parseSseBuffer,
  runIdentityChain,
} from '../lib/identity';
import { buildFrameBrief } from '../lib/prompt';
import { outfitOptions, sceneOptions } from '../constants';

const firered = IDENTITY_PROVIDERS[0];

describe('single engine (v0.9.7)', () => {
  it('FireRed-Image-Edit-1.0-Fast is the only face-matched engine', () => {
    expect(IDENTITY_PROVIDERS.map((p) => p.id)).toEqual(['firered']);
    expect(firered.preservesBothFaces).toBe(true);
    expect(IDENTITY_SPACE_NAMES).toBe('FireRed-Image-Edit-1.0-Fast by prithivMLmods');
  });

  it('builds FireRed edit data: base64 JSON input, guidance 1, 4 steps', () => {
    const data = buildFireRedEditData('edit prompt', 'data:image/jpeg;base64,AAA', 7);
    expect(data).toHaveLength(6);
    expect(JSON.parse(data[0] as string)).toEqual(['data:image/jpeg;base64,AAA']);
    expect(data[1]).toBe('edit prompt');
    expect(data[2]).toBe(7);
    expect(data[3]).toBe(false);
    expect(data[4]).toBe(1.0);
    expect(data[5]).toBe(4);
    expect(buildProviderData(firered, 'p', 'data:image/jpeg;base64,AAA', 1, 1)).toHaveLength(6);
    expect(firered.inputMode).toBe('base64');
    expect(firered.endpoint).toBe('edit_image');
  });
});

describe('precise FireRed prompt + couple selector', () => {
  const haldi = sceneOptions.haldiMorning;
  const briefFor = (couple: 'woman-man' | 'woman-woman' | 'man-man') =>
    buildFrameBrief(haldi, outfitOptions.haldiYellow, haldi.poseFocus[0], 0, couple);
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

  it('identity source first, keep-unchanged before change-only', () => {
    const prompt = buildFireRedEditPrompt(briefFor('woman-man'));
    expect(prompt.startsWith('Picture 1 is the only identity source')).toBe(true);
    expect(prompt).toContain('KEEP UNCHANGED');
    expect(prompt).toContain('CHANGE ONLY:');
    expect(prompt.indexOf('KEEP UNCHANGED')).toBeLessThan(prompt.indexOf('CHANGE ONLY:'));
    expect(prompt).toContain('identical face geometry');
    expect(prompt).toContain('(eyes, nose, lips, jawline, cheekbones)');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('Avoid: waxy/plastic skin');
  });

  it('names Person 1/2 exactly for woman+man, never conditional', () => {
    const prompt = buildProviderPrompt(firered, 'Base.', briefFor('woman-man'));
    expect(prompt).toMatch(/Person 1 is a woman/);
    expect(prompt).toMatch(/Person 2 is a man/);
    expect(prompt).toMatch(/never render (Person 2|the man) as a woman/i);
  });

  it('woman+woman and man+man never instruct the opposite', () => {
    const ww = buildProviderPrompt(firered, 'Base.', briefFor('woman-woman'));
    expect(ww).toContain('exactly two women');
    expect(ww).not.toContain('Person 2 is a man');
    const mm = buildProviderPrompt(firered, 'Base.', briefFor('man-man'));
    expect(mm).toContain('exactly two men');
    expect(mm).toContain('Never render either person as a woman');
  });

  it('legacy path without brief still injects couple + both-faces lock', () => {
    const prompt = buildEditFramePrompt('Palace scene.', 'man-man');
    expect(prompt).toContain('Edit this photo');
    expect(prompt).toContain('exactly two men');
    expect(prompt).toContain('Keep both people exactly the same');
    expect(prompt).toContain('do not swap their identities');
    expect(buildProviderPrompt(firered, 'Base.', undefined, 'man-man')).toContain('exactly two men');
  });

  it('word budget holds for every scene/outfit/frame, no fake-look copy', () => {
    for (const scene of Object.values(sceneOptions)) {
      for (const outfit of Object.values(outfitOptions)) {
        for (let i = 0; i < 4; i += 1) {
          const b = buildFrameBrief(scene, outfit, scene.poseFocus[i % scene.poseFocus.length], i);
          const prompt = buildFireRedEditPrompt(b);
          expect(words(prompt)).toBeLessThanOrEqual(240);
          expect(prompt).not.toMatch(/deeply saturated|glowing skin|soft focus/i);
        }
      }
    }
  });
});

describe('quota error classification', () => {
  it('detects the explicit ZeroGPU quota message', () => {
    const live =
      "'You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token for more quota'";
    expect(classifyIdentityError(live)).toBe('quota');
    expect(isQuotaError(live)).toBe(true);
    expect(friendlyIdentityError(live)).toContain('2 minutes per day');
    expect(friendlyIdentityError(live)).toContain('24 hours');
  });

  it('treats bare SSE error/null detail as quota refusal', () => {
    expect(classifyIdentityError(null)).toBe('quota');
    expect(classifyIdentityError('')).toBe('quota');
    expect(classifyIdentityError('null')).toBe('quota');
    expect(new IdentityGenerationError('').quota).toBe(true);
    expect(friendlyIdentityError('')).toContain('do not match your faces');
  });

  it('classifies face, blocked and other errors separately', () => {
    expect(classifyIdentityError('No face detected in image')).toBe('face');
    expect(friendlyIdentityError('No face detected')).toContain('No clear face');
    expect(classifyIdentityError('blocked by safety filter')).toBe('blocked');
    expect(classifyIdentityError('CUDA out of memory')).toBe('other');
    expect(isQuotaError('CUDA out of memory')).toBe(false);
  });
});

describe('extractProviderImageUrls', () => {
  it('FireRed: extracts inline data-URI image, blocked returns none', () => {
    const uri = 'data:image/png;base64,iVBORw0KGgo=';
    expect(extractProviderImageUrls(firered, [{ image: uri, seed: 7, status: 'ok' }], 'https://f.hf.space')).toEqual([uri]);
    expect(extractProviderImageUrls(firered, [{ image: '', seed: 7, status: 'blocked' }], 'https://f.hf.space')).toEqual([]);
    expect(extractImageUrls(null, 'https://f.hf.space')).toEqual([]);
  });
});

describe('runIdentityChain (single engine, partials kept)', () => {
  it('FireRed fills all frames when quota allows', async () => {
    const attemptFrame = vi.fn(async (_p: unknown, i: number) => `firered-${i}`);
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame,
    });
    expect(outcome.frames.map((f) => f?.url)).toEqual(['firered-0', 'firered-1', 'firered-2', 'firered-3']);
    expect(outcome.frames.every((f) => f?.provider.id === 'firered')).toBe(true);
  });

  it('quota refusal mid-set keeps finished frames, stops, substitutes nothing', async () => {
    const seen: number[] = [];
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async (_p, i) => {
        seen.push(i);
        if (i >= 2) throw new IdentityGenerationError('');
        return `firered-${i}`;
      },
    });
    expect(outcome.frames.map((f) => f?.url ?? null)).toEqual(['firered-0', 'firered-1', null, null]);
    expect(seen).toEqual([0, 1, 2]);
    expect(outcome.failures).toHaveLength(1);
  });

  it('returns nulls (never random faces) when FireRed refuses outright', async () => {
    const outcome = await runIdentityChain({
      frameCount: 2,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async () => {
        throw new IdentityGenerationError('');
      },
    });
    expect(outcome.frames).toEqual([null, null]);
  });

  it('a transient error loses only that frame, the set continues', async () => {
    const outcome = await runIdentityChain({
      frameCount: 3,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async (_p, i) => {
        if (i === 1) throw new Error('network blip');
        return `firered-${i}`;
      },
    });
    expect(outcome.frames.map((f) => f?.url ?? null)).toEqual(['firered-0', null, 'firered-2']);
  });
});

describe('parseSseBuffer', () => {
  it('parses complete events and keeps the remainder', () => {
    const { events, rest } = parseSseBuffer(
      'event: generating\ndata: null\n\nevent: complete\ndata: [[{"path":"/a.png"}]]\n\nevent: heart',
    );
    expect(events).toEqual([
      { event: 'generating', data: 'null' },
      { event: 'complete', data: '[[{"path":"/a.png"}]]' },
    ]);
    expect(rest).toBe('event: heart');
  });

  it('parses the bare quota error event', () => {
    const { events } = parseSseBuffer('event: error\ndata: null\n\n');
    expect(events).toEqual([{ event: 'error', data: 'null' }]);
  });
});
