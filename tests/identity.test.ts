import { describe, expect, it, vi } from 'vitest';
import {
  IDENTITY_PROVIDERS,
  IdentityGenerationError,
  buildDreamOData,
  buildFireRedData,
  buildFlux2KleinData,
  ANTI_WAXY_NEGATIVE_PROMPT,
  IDENTITY_NEGATIVE_PROMPT,
  buildEditFramePrompt,
  buildIdentityFramePrompt,
  buildProviderPrompt,
  buildFireRedEditPrompt,
  buildFlux2KleinPrompt,
  buildQwenEditPrompt,
  buildDreamOPrompt,
  buildPuLIDFluxFramePrompt,
  buildPhotoMakerData,
  buildProviderData,
  buildPuLIDData,
  buildPuLIDFluxData,
  buildQwenEditData,
  classifyIdentityError,
  extractImageUrls,
  extractProviderImageUrls,
  friendlyIdentityError,
  isQuotaError,
  parseSseBuffer,
  runIdentityChain,
  type IdentityProvider,
} from '../lib/identity';

const provider = (id: string): IdentityProvider =>
  IDENTITY_PROVIDERS.find((p) => p.id === id)!;

describe('identity provider chain', () => {
  it('orders FireRed, FLUX.2 klein, DreamO, Qwen, PuLID-FLUX, batch tail', () => {
    expect(IDENTITY_PROVIDERS.map((p) => p.id)).toEqual([
      'firered',
      'flux2-klein',
      'dreamo',
      'qwen2511',
      'pulid-flux',
      'pulid',
      'photomaker',
    ]);
    expect(IDENTITY_PROVIDERS.map((p) => p.kind)).toEqual([
      'per-frame',
      'per-frame',
      'per-frame',
      'per-frame',
      'per-frame',
      'batch',
      'batch',
    ]);
  });

  it('only whole-photo edit steps claim both faces (best-effort)', () => {
    expect(IDENTITY_PROVIDERS.filter((p) => p.preservesBothFaces).map((p) => p.id)).toEqual([
      'firered',
      'qwen2511',
    ]);
  });

  it('only FireRed sends the photo inline as base64', () => {
    expect(IDENTITY_PROVIDERS.filter((p) => p.inputMode === 'base64').map((p) => p.id)).toEqual([
      'firered',
    ]);
  });
});

describe('payload builders (verified /gradio_api/info schemas)', () => {
  it('builds FireRed data: b64 JSON list, guidance 1, steps 4', () => {
    const uri = 'data:image/jpeg;base64,/9j/abc';
    const data = buildFireRedData('edit prompt', uri, 42);
    expect(data).toHaveLength(6);
    expect(JSON.parse(String(data[0]))).toEqual([uri]);
    expect(data[1]).toBe('edit prompt');
    expect(data[2]).toBe(42);
    expect(data[3]).toBe(false); // randomize off
    expect(data[4]).toBe(1.0); // guidance (frontend default)
    expect(data[5]).toBe(4); // distilled fast steps
  });

  it('builds FLUX.2 klein data: distilled 4 steps, 768x1152, no upsampling', () => {
    const data = buildFlux2KleinData('haldi prompt', '/tmp/x/face.jpg', 7);
    expect(data).toHaveLength(10);
    expect(data[0]).toBe('haldi prompt');
    expect(data[1]).toEqual([{ image: { path: '/tmp/x/face.jpg' }, caption: null }]);
    expect(data[2]).toBe('Distilled (4 steps)');
    expect(data[3]).toBe(7);
    expect(data[4]).toBe(false);
    expect(data[5]).toBe(768);
    expect(data[6]).toBe(1152);
    expect(data[7]).toBe(4);
    expect(data[8]).toBe(1.0);
    expect(data[9]).toBe(false); // prompt upsampling off
  });

  it('builds DreamO id-task data: 768x1152, ref_res 768, steps 16', () => {
    const data = buildDreamOData('haldi prompt', '/tmp/gradio/x/face.jpg', 42);
    expect(data).toHaveLength(17);
    expect(data[0]).toEqual({ path: '/tmp/gradio/x/face.jpg' });
    expect(data[1]).toBeNull();
    expect(data[2]).toBe('id'); // identity task
    expect(data[4]).toBe('haldi prompt');
    expect(data[5]).toBe('42'); // seed is a string on this Space
    expect(data[6]).toBe(768); // width
    expect(data[7]).toBe(1152); // height
    expect(data[8]).toBe(768); // ref_res
    expect(data[9]).toBe(16); // steps
    expect(data[10]).toBe(4.5); // guidance
    expect(String(data[14])).toContain('waxy skin'); // anti-waxy negative
    expect(String(data[14])).toContain('oversaturated');
    expect(String(data[14])).toContain('identical twins');
    expect(String(data[14])).toContain('same hairstyle on both people');
    expect(String(data[14])).toContain('stiff posed smile');
  });

  it('builds Qwen edit data: gallery input, 4 steps, no prompt rewrite', () => {
    const data = buildQwenEditData('edit prompt', '/tmp/x/face.jpg', 7);
    expect(data).toHaveLength(9);
    expect(data[0]).toEqual([{ image: { path: '/tmp/x/face.jpg' }, caption: null }]);
    expect(data[1]).toBe('edit prompt');
    expect(data[2]).toBe(7);
    expect(data[3]).toBe(false); // randomize off: our seed
    expect(data[5]).toBe(4); // fast-model steps
    expect(data[6]).toBe(1152); // height before width on this Space
    expect(data[7]).toBe(768);
    expect(data[8]).toBe(false); // rewrite off: identity text verbatim
  });

  it('builds PuLID-FLUX data: id_weight 1, steps 24, 768x1152', () => {
    const data = buildPuLIDFluxData('flux prompt', '/tmp/x/face.jpg', 9);
    expect(data).toHaveLength(13);
    expect(data[0]).toBe('flux prompt');
    expect(data[1]).toEqual({ path: '/tmp/x/face.jpg' });
    expect(data[4]).toBe('9'); // seed string
    expect(data[6]).toBe(768);
    expect(data[7]).toBe(1152);
    expect(data[8]).toBe(24);
    expect(data[9]).toBe(1); // id_weight
    expect(String(data[10])).toContain('plastic skin');
  });

  it('dispatches buildProviderData per provider', () => {
    expect(buildProviderData(provider('firered'), 'p', 'data:image/jpeg;base64,x', 1, 1)).toHaveLength(6);
    expect(buildProviderData(provider('flux2-klein'), 'p', '/x.jpg', 1, 1)).toHaveLength(10);
    expect(buildProviderData(provider('dreamo'), 'p', '/x.jpg', 1, 1)).toHaveLength(17);
    expect(buildProviderData(provider('qwen2511'), 'p', '/x.jpg', 1, 1)).toHaveLength(9);
    expect(buildProviderData(provider('pulid-flux'), 'p', '/x.jpg', 1, 1)).toHaveLength(13);
    expect(buildProviderData(provider('pulid'), 'p', '/x.jpg', 1, 4)).toHaveLength(15);
    expect(buildProviderData(provider('photomaker'), 'p', '/x.jpg', 1, 4)).toHaveLength(14);
  });

  it('keeps PuLID-SDXL batch data in verified argument order', () => {
    const data = buildPuLIDData('haldi prompt', '/tmp/gradio/x/face.jpg', 42, 4);
    expect(data).toHaveLength(15);
    expect(data[0]).toEqual({ path: '/tmp/gradio/x/face.jpg' });
    expect(data[4]).toBe('haldi prompt');
    expect(data[7]).toBe(4); // samples: whole remainder in one GPU run
    expect(data[10]).toBe(1152);
    expect(data[11]).toBe(768);
    expect(data[13]).toBe('fidelity');
    expect(data[14]).toBe(false); // never blend two identities
    expect(buildPuLIDData('p', '/x.jpg', 1, 99)[7]).toBe(4);
    expect(buildPuLIDData('p', '/x.jpg', 1, 0)[7]).toBe(1);
  });

  it('keeps PhotoMaker data with portrait aspect and low style strength', () => {
    const data = buildPhotoMakerData('a person img, haldi', '/tmp/x/face.jpg', 7, 4);
    expect(data[0]).toEqual([{ path: '/tmp/x/face.jpg' }]);
    expect(data[3]).toBe('35mm film / Portrait (2:3)');
    expect(data[6]).toBe(20);
    expect(data[7]).toBe(4);
  });
});

describe('prompt engineering', () => {
  it('identity prompt forces frontal faces + photorealism', () => {
    const prompt = buildIdentityFramePrompt('Haldi scene.');
    expect(prompt).toContain('Haldi scene.');
    expect(prompt).toContain('look directly at the camera');
    expect(prompt).toContain('never in profile');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('exact face');
  });

  it('does not duplicate the realism block on full frame prompts', () => {
    const full = 'A frame with visible pores and fine texture.';
    const prompt = buildIdentityFramePrompt(full);
    expect(prompt.match(/visible pores/g)).toHaveLength(1);
  });

  it('PuLID-FLUX variant repeats the lock and bans partner cloning', () => {
    const prompt = buildPuLIDFluxFramePrompt('Haldi scene.');
    expect(prompt).toContain('Strong identity preservation');
    expect(prompt).toContain('Do not transfer the main');
    expect(prompt).toContain('never in profile');
  });

  it('edit prompt is instruction-style and keeps BOTH faces identical', () => {
    const prompt = buildEditFramePrompt('Palace scene.');
    expect(prompt).toContain('Edit this photo');
    expect(prompt).toContain('Keep both people exactly the same');
    expect(prompt).toContain('identical faces');
    expect(prompt).toContain('do not swap their identities');
    expect(prompt).toContain('Palace scene.');
  });

  it('buildProviderPrompt tunes wording per provider', () => {
    expect(buildProviderPrompt(provider('firered'), 'Base.')).toContain('Edit this photo');
    expect(buildProviderPrompt(provider('firered'), 'Base.')).toContain('both people exactly');
    expect(buildProviderPrompt(provider('flux2-klein'), 'Base.')).toContain('Identity first');
    expect(buildProviderPrompt(provider('dreamo'), 'Base.')).toContain('Identity first');
    expect(buildProviderPrompt(provider('qwen2511'), 'Base.')).toContain('Edit this photo');
    expect(buildProviderPrompt(provider('pulid-flux'), 'Base.')).toContain(
      'Strong identity preservation',
    );
    expect(buildProviderPrompt(provider('pulid'), 'compact set')).toContain('Person 1 is a woman, Person 2 is a man');
    expect(buildProviderPrompt(provider('photomaker'), 'compact set')).toBe(
      'a woman img, Person 1 is a woman, Person 2 is a man; never render the man as a woman. compact set',
    );
  });

  it('negatives name the judged failure modes', () => {
    for (const negative of [ANTI_WAXY_NEGATIVE_PROMPT, IDENTITY_NEGATIVE_PROMPT]) {
      expect(negative).toContain('plastic skin');
      expect(negative).toContain('oversaturated');
      expect(negative).toContain('HDR glow');
      expect(negative).toContain('identical twins');
      expect(negative).toContain('same hairstyle on both people');
      expect(negative).toContain('stiff posed smile');
      expect(negative).toContain('studio backdrop');
      expect(negative).toContain('fused fingers');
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

  it('classifies face and other errors separately', () => {
    expect(classifyIdentityError('No face detected in image')).toBe('face');
    expect(friendlyIdentityError('No face detected')).toContain('No clear face');
    expect(classifyIdentityError('blocked by safety filter')).toBe('blocked');
    expect(friendlyIdentityError('blocked by safety filter')).toContain('safety filter');
    expect(classifyIdentityError('CUDA out of memory')).toBe('other');
    expect(friendlyIdentityError('CUDA out of memory')).toContain('CUDA out of memory');
    expect(isQuotaError('CUDA out of memory')).toBe(false);
  });
});

describe('extractProviderImageUrls', () => {
  it('DreamO: takes the image, never the preprocessing face crop', () => {
    const output = [
      { path: '/tmp/gradio/a/frame.png', url: 'https://bytedance-dreamo.hf.space/gradio_api/file=/tmp/gradio/a/frame.png' },
      [{ path: '/tmp/gradio/a/face-crop.jpg' }],
      '42',
    ];
    expect(
      extractProviderImageUrls(provider('dreamo'), output, 'https://bytedance-dreamo.hf.space'),
    ).toEqual(['https://bytedance-dreamo.hf.space/gradio_api/file=/tmp/gradio/a/frame.png']);
  });

  it('FireRed: takes the inline base64 frame; blocked status yields none', () => {
    const uri = 'data:image/png;base64,iVBORw0KGgo=';
    expect(
      extractProviderImageUrls(provider('firered'), [{ image: uri, seed: 42, status: 'success' }], 'https://f.hf.space'),
    ).toEqual([uri]);
    expect(
      extractProviderImageUrls(provider('firered'), [{ image: '', seed: 42, status: 'blocked' }], 'https://f.hf.space'),
    ).toEqual([]);
  });

  it('FLUX.2 klein: takes the image, not the seed', () => {
    const output = [{ path: '/tmp/k/out.png' }, 7];
    expect(extractProviderImageUrls(provider('flux2-klein'), output, 'https://k.hf.space')).toEqual([
      'https://k.hf.space/gradio_api/file=/tmp/k/out.png',
    ]);
  });

  it('Qwen: takes the result gallery only', () => {
    const output = [[{ image: { path: '/tmp/q/out.png' } }], 7];
    expect(extractProviderImageUrls(provider('qwen2511'), output, 'https://q.hf.space')).toEqual([
      'https://q.hf.space/gradio_api/file=/tmp/q/out.png',
    ]);
  });

  it('batch providers: collects all samples, deduped', () => {
    const output = [
      [
        { path: '/tmp/a/out1.png', url: 'https://x.hf.space/gradio_api/file=/tmp/a/out1.png' },
        { path: '/tmp/a/out2.jpg' },
        { path: '/tmp/a/out2.jpg' },
      ],
      { path: '/tmp/a/debug.txt' },
    ];
    expect(extractProviderImageUrls(provider('pulid'), output, 'https://x.hf.space')).toEqual([
      'https://x.hf.space/gradio_api/file=/tmp/a/out1.png',
      'https://x.hf.space/gradio_api/file=/tmp/a/out2.jpg',
    ]);
    expect(extractImageUrls(null, 'https://x.hf.space')).toEqual([]);
  });
});

describe('runIdentityChain fallback', () => {
  it('first provider (FireRed) fills all frames when quota allows', async () => {
    const attemptFrame = vi.fn(async (p: IdentityProvider, i: number) => `${p.id}-${i}`);
    const attemptBatch = vi.fn(async () => [] as string[]);
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame,
      attemptBatch,
    });
    expect(outcome.frames.map((f) => f?.url)).toEqual([
      'firered-0',
      'firered-1',
      'firered-2',
      'firered-3',
    ]);
    expect(attemptBatch).not.toHaveBeenCalled();
  });

  it('quota refusal mid-set hands remaining frames to the next provider, keeping partials', async () => {
    const seen: string[] = [];
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async (p, i) => {
        seen.push(`${p.id}:${i}`);
        if (p.id === 'firered' && i >= 2) throw new IdentityGenerationError(''); // bare quota null
        return `${p.id}-${i}`;
      },
      attemptBatch: async () => {
        throw new Error('batch should not run');
      },
    });
    expect(outcome.frames.map((f) => f?.provider.id)).toEqual([
      'firered',
      'firered',
      'flux2-klein',
      'flux2-klein',
    ]);
    // FireRed abandoned after first quota refusal — no wasted attempts.
    expect(seen.filter((s) => s.startsWith('firered'))).toEqual(['firered:0', 'firered:1', 'firered:2']);
  });

  it('falls through per-frame providers to the batch tail fill', async () => {
    const outcome = await runIdentityChain({
      frameCount: 4,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async () => {
        throw new IdentityGenerationError('exceeded your ZeroGPU runs limit');
      },
      attemptBatch: async (p, indices) => indices.map((i) => `${p.id}-${i}`),
    });
    expect(outcome.frames.map((f) => f?.provider.id)).toEqual([
      'pulid',
      'pulid',
      'pulid',
      'pulid',
    ]);
    expect(outcome.failures).toHaveLength(5); // five per-frame providers refused
  });

  it('returns nulls (never random faces) when every provider refuses', async () => {
    const outcome = await runIdentityChain({
      frameCount: 2,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async () => {
        throw new IdentityGenerationError('');
      },
      attemptBatch: async () => {
        throw new IdentityGenerationError('');
      },
    });
    expect(outcome.frames).toEqual([null, null]);
    expect(outcome.failures.length).toBeGreaterThan(0);
  });

  it('a transient error leaves that frame for the next provider but keeps going', async () => {
    const outcome = await runIdentityChain({
      frameCount: 3,
      providers: IDENTITY_PROVIDERS,
      attemptFrame: async (p, i) => {
        if (p.id === 'firered' && i === 1) throw new Error('network blip');
        return `${p.id}-${i}`;
      },
      attemptBatch: async () => [],
    });
    expect(outcome.frames.map((f) => f?.url)).toEqual(['firered-0', 'flux2-klein-1', 'firered-2']);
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

describe('gender/hairstyle lock (v0.9.2)', () => {
  it('negatives forbid gender swap and bob/fringe transfer', () => {
    for (const neg of [ANTI_WAXY_NEGATIVE_PROMPT, IDENTITY_NEGATIVE_PROMPT]) {
      expect(neg).toContain('gender swap');
      expect(neg).toContain('feminised man');
      expect(neg).toContain('bob haircut on a man');
      expect(neg).toContain('hairstyle change');
    }
  });
  it('every provider prompt locks gender + hair', () => {
    expect(buildIdentityFramePrompt('base visible pores never in profile')).toContain('never feminised');
    expect(buildPuLIDFluxFramePrompt('base visible pores never in profile')).toContain('no bob or fringe added');
    expect(buildEditFramePrompt('base visible pores never in profile')).toContain('do not feminise or masculinise');
  });
});

import { buildFrameBrief } from '../lib/prompt';
import { outfitOptions, sceneOptions } from '../constants';

describe('precise per-provider prompts (v0.9.4)', () => {
  const haldi = sceneOptions.haldiMorning;
  const brief = buildFrameBrief(haldi, outfitOptions.haldiYellow, haldi.poseFocus[0], 1);
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

  it('FireRed: invariants first, change-only list, finish + avoid', () => {
    const prompt = buildFireRedEditPrompt(brief);
    expect(prompt).toContain('only identity source');
    expect(prompt).toContain('KEEP UNCHANGED');
    expect(prompt).toContain('identical face geometry');
    expect(prompt).toContain('(eyes, nose, lips, jawline, cheekbones)');
    expect(prompt).toContain('swap/merge their identities');
    expect(prompt).toContain('CHANGE ONLY');
    expect(prompt).toContain('brass bowl of turmeric paste');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('Avoid: waxy/plastic skin');
    expect(prompt.indexOf('KEEP UNCHANGED')).toBeLessThan(prompt.indexOf('CHANGE ONLY'));
  });

  it('Qwen: command first, keep-list repeated at the end', () => {
    const prompt = buildQwenEditPrompt(brief);
    expect(prompt.startsWith('Show the same couple from Picture 1')).toBe(true);
    expect(prompt).toContain('Keep unchanged: both people exactly as in Picture 1');
    expect(prompt).toContain('identical face geometry');
    expect(prompt.indexOf('Keep unchanged')).toBeGreaterThan(prompt.indexOf('visible pores'));
  });

  it('klein: short prose, identity once, partner split, no tag spam', () => {
    const prompt = buildFlux2KleinPrompt(brief);
    expect(prompt).toContain('only for the main person');
    expect(prompt).toContain('exact ' +
      'face geometry');
    expect(prompt).toContain('clearly different person');
    expect(prompt).toContain('never in profile');
    expect(prompt).not.toContain('KEEP UNCHANGED');
    expect(words(prompt)).toBeLessThanOrEqual(130);
  });

  it('DreamO: descriptive prose, identity front-loaded', () => {
    const prompt = buildDreamOPrompt(brief);
    expect(prompt).toContain('Identity first:');
    expect(prompt).toContain('identical face geometry');
    expect(prompt).toContain('Wardrobe:');
    expect(prompt).toContain('visible pores');
  });

  it('buildProviderPrompt uses the brief when given', () => {
    expect(buildProviderPrompt(provider('firered'), 'Base.', brief)).toContain('KEEP UNCHANGED');
    expect(buildProviderPrompt(provider('flux2-klein'), 'Base.', brief)).not.toContain('Base.');
    expect(buildProviderPrompt(provider('qwen2511'), 'Base.', brief)).toContain('Show the same couple');
    expect(buildProviderPrompt(provider('dreamo'), 'Base.', brief)).toContain('Identity first:');
    expect(buildProviderPrompt(provider('pulid-flux'), 'Base.', brief)).toContain('Strong identity preservation');
  });

  it('word budgets hold for every scene/outfit/frame', () => {
    for (const scene of Object.values(sceneOptions)) {
      for (const outfit of Object.values(outfitOptions)) {
        for (let i = 0; i < 4; i += 1) {
          const b = buildFrameBrief(scene, outfit, scene.poseFocus[i % scene.poseFocus.length], i);
          expect(words(buildFireRedEditPrompt(b))).toBeLessThanOrEqual(240);
          expect(words(buildQwenEditPrompt(b))).toBeLessThanOrEqual(240);
          expect(words(buildFlux2KleinPrompt(b))).toBeLessThanOrEqual(130);
          expect(words(buildDreamOPrompt(b))).toBeLessThanOrEqual(270);
          for (const prompt of [buildFireRedEditPrompt(b), buildFlux2KleinPrompt(b)]) {
            expect(prompt).not.toMatch(/deeply saturated|glowing skin|soft focus/i);
          }
        }
      }
    }
  });
});

describe('explicit couple composition (v0.9.5 gender-flip fix)', () => {
  const haldi = sceneOptions.haldiMorning;
  const briefFor = (couple: 'woman-man' | 'woman-woman' | 'man-man') =>
    buildFrameBrief(haldi, outfitOptions.haldiYellow, haldi.poseFocus[0], 0, couple);
  it('every provider prompt names Person 1/2 exactly for woman+man', () => {
    const b = briefFor('woman-man');
    for (const id of ['firered','flux2-klein','dreamo','qwen2511','pulid-flux','pulid','photomaker'] as const) {
      const prompt = buildProviderPrompt(provider(id), 'Base.', b);
      expect(prompt).toMatch(/Person 1 is a woman/);
      expect(prompt).toMatch(/Person 2 is a man/);
      expect(prompt).toMatch(/never render (Person 2|the man) as a woman/i);
    }
  });
  it('woman+woman and man+man never instruct the opposite', () => {
    const ww = buildProviderPrompt(provider('firered'), 'Base.', briefFor('woman-woman'));
    expect(ww).toContain('exactly two women');
    expect(ww).not.toContain('Person 2 is a man');
    const mm = buildProviderPrompt(provider('dreamo'), 'Base.', briefFor('man-man'));
    expect(mm).toContain('exactly two men');
    expect(mm).toContain('Never render either person as a woman');
  });
  it('legacy path without brief still injects couple', () => {
    expect(buildProviderPrompt(provider('firered'), 'Base.', undefined, 'man-man')).toContain('exactly two men');
  });
});
