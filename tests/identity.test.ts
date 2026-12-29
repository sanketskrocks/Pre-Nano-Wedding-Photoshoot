import { describe, expect, it, vi } from 'vitest';
import {
  IDENTITY_PROVIDERS,
  IDENTITY_SPACE_NAMES,
  IdentityGenerationError,
  buildEditFramePrompt,
  buildProviderData,
  buildProviderPrompt,
  buildQwenEditData,
  buildQwenEditPrompt,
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

const qwen = IDENTITY_PROVIDERS[0];

describe('single engine (v0.9.6)', () => {
  it('Qwen-Image-Edit-2511-Fast is the only face-matched engine', () => {
    expect(IDENTITY_PROVIDERS.map((p) => p.id)).toEqual(['qwen2511']);
    expect(qwen.preservesBothFaces).toBe(true);
    expect(IDENTITY_SPACE_NAMES).toBe('Qwen-Image-Edit-2511-Fast by linoyts');
  });

  it('builds Qwen edit data: gallery input, 4 steps, no prompt rewrite', () => {
    const data = buildQwenEditData('edit prompt', '/tmp/x/face.jpg', 7);
    expect(data).toHaveLength(9);
    expect(data[0]).toEqual([{ image: { path: '/tmp/x/face.jpg' }, caption: null }]);
    expect(data[1]).toBe('edit prompt');
    expect(data[2]).toBe(7);
    expect(data[3]).toBe(false);
    expect(data[5]).toBe(4);
    expect(data[6]).toBe(1152);
    expect(data[7]).toBe(768);
    expect(data[8]).toBe(false);
    expect(buildProviderData(qwen, 'p', '/x.jpg', 1, 1)).toHaveLength(9);
  });
});

describe('precise Qwen prompt + couple selector', () => {
  const haldi = sceneOptions.haldiMorning;
  const briefFor = (couple: 'woman-man' | 'woman-woman' | 'man-man') =>
    buildFrameBrief(haldi, outfitOptions.haldiYellow, haldi.poseFocus[0], 0, couple);
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

  it('command first, keep-list repeated at the end', () => {
    const prompt = buildQwenEditPrompt(briefFor('woman-man'));
    expect(prompt.startsWith('Show the same couple from Picture 1')).toBe(true);
    expect(prompt).toContain('Keep unchanged: both people exactly as in Picture 1');
    expect(prompt).toContain('identical face geometry');
    expect(prompt).toContain('(eyes, nose, lips, jawline, cheekbones)');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('Avoid: waxy/plastic skin');
    expect(prompt.indexOf('Keep unchanged')).toBeGreaterThan(prompt.indexOf('visible pores'));
  });

  it('names Person 1/2 exactly for woman+man, never conditional', () => {
    const prompt = buildProviderPrompt(qwen, 'Base.', briefFor('woman-man'));
    expect(prompt).toMatch(/Person 1 is a woman/);
    expect(prompt).toMatch(/Person 2 is a man/);
    expect(prompt).toMatch(/never render (Person 2|the man) as a woman/i);
  });

  it('woman+woman and man+man never instruct the opposite', () => {
    const ww = buildProviderPrompt(qwen, 'Base.', briefFor('woman-woman'));
    expect(ww).toContain('exactly two women');
    expect(ww).not.toContain('Person 2 is a man');
    const mm = buildProviderPrompt(qwen, 'Base.', briefFor('man-man'));
    expect(mm).toContain('exactly two men');
    expect(mm).toContain('Never render either person as a woman');
  });

  it('legacy path without brief still injects couple + both-faces lock', () => {
    const prompt = buildEditFramePrompt('Palace scene.', 'man-man');
    expect(prompt).toContain('Edit this photo');
    expect(prompt).toContain('exactly two men');
    expect(prompt).toContain('Keep both people exactly the same');
    expect(prompt).toContain('do not swap their identities');
    expect(buildProviderPrompt(qwen, 'Base.', undefined, 'man-man')).toContain('exactly two men');
  });

  it('word budget holds for every scene/outfit/frame, no fake-look copy', () => {
    for (const scene of Object.values(sceneOptions)) {
      for (const outfit of Object.values(outfitOptions)) {
        for (let i = 0; i < 4; i += 1) {
          const b = buildFrameBrief(scene, outfit, scene.poseFocus[i % scene.poseFocus.length], i);
          const prompt = buildQwenEditPrompt(b);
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
  it('Qwen: takes the result gallery only, not the seed', () => {
    const output = [[{ image: { path: '/tmp/q/out.png' } }], 7];
    expect(extractProviderImageUrls(qwen, output, 'https://q.hf.space')).toEqual([
      'https://q.hf.space/gradio_api/file=/tmp/q/out.png',
    ]);
    expect(extractImageUrls(null, 'https://q.hf.space')).toEqual([]);
  });
});

describe('runIdentityChain (single engine, partials kept)', () => {
  it('Qwen fills all frames when quota allows', async () => {
    const attemptFrame = vi.fn(async (_p: unknown, i: number) => `qwen-${i}`);
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame,
    });
    expect(outcome.frames.map((f) => f?.url)).toEqual(['qwen-0', 'qwen-1', 'qwen-2', 'qwen-3']);
    expect(outcome.frames.every((f) => f?.provider.id === 'qwen2511')).toBe(true);
  });

  it('quota refusal mid-set keeps finished frames, stops, substitutes nothing', async () => {
    const seen: number[] = [];
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async (_p, i) => {
        seen.push(i);
        if (i >= 2) throw new IdentityGenerationError('');
        return `qwen-${i}`;
      },
    });
    expect(outcome.frames.map((f) => f?.url ?? null)).toEqual(['qwen-0', 'qwen-1', null, null]);
    expect(seen).toEqual([0, 1, 2]);
    expect(outcome.failures).toHaveLength(1);
  });

  it('returns nulls (never random faces) when Qwen refuses outright', async () => {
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
        return `qwen-${i}`;
      },
    });
    expect(outcome.frames.map((f) => f?.url ?? null)).toEqual(['qwen-0', null, 'qwen-2']);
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
