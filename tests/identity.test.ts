import { describe, expect, it } from 'vitest';
import {
  IDENTITY_PROVIDERS,
  buildPhotoMakerData,
  buildPuLIDData,
  extractImageUrls,
  friendlyIdentityError,
  isQuotaError,
  parseSseBuffer,
} from '../lib/identity';

describe('identity providers', () => {
  it('tries PuLID first, PhotoMaker V2 second', () => {
    expect(IDENTITY_PROVIDERS.map((p) => p.id)).toEqual(['pulid', 'photomaker']);
  });

  it('builds PuLID /run data in verified argument order', () => {
    const data = buildPuLIDData('haldi prompt', '/tmp/gradio/x/face.jpg', 42, 4);
    expect(data).toHaveLength(15);
    expect(data[0]).toEqual({ path: '/tmp/gradio/x/face.jpg' });
    expect(data[1]).toBeNull();
    expect(data[4]).toBe('haldi prompt');
    expect(data[7]).toBe(4); // samples: whole set in one GPU run
    expect(data[8]).toBe(42); // seed
    expect(data[10]).toBe(1152); // height
    expect(data[11]).toBe(768); // width
    expect(data[13]).toBe('fidelity');
    expect(data[14]).toBe(false); // never blend two identities
  });

  it('clamps PuLID samples to 1..4', () => {
    expect(buildPuLIDData('p', '/x.jpg', 1, 99)[7]).toBe(4);
    expect(buildPuLIDData('p', '/x.jpg', 1, 0)[7]).toBe(1);
  });

  it('builds PhotoMaker data with portrait aspect and low style strength', () => {
    const data = buildPhotoMakerData('a person img, haldi', '/tmp/x/face.jpg', 7, 4);
    expect(data[0]).toEqual([{ path: '/tmp/x/face.jpg' }]);
    expect(data[1]).toBe('a person img, haldi');
    expect(data[3]).toBe('35mm film / Portrait (2:3)');
    expect(data[6]).toBe(20); // style strength: low = stronger identity
    expect(data[7]).toBe(4); // outputs
  });
});

describe('quota errors', () => {
  it('detects the live ZeroGPU quota message', () => {
    const live =
      "'You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token for more quota - https://huggingface.co/settings/tokens'";
    expect(isQuotaError(live)).toBe(true);
    expect(friendlyIdentityError(live)).toContain('anonymous GPU quota');
    expect(friendlyIdentityError(live)).toContain('faces');
  });

  it('explains missing-face failures', () => {
    expect(friendlyIdentityError('No face detected in image')).toContain('No clear face');
  });

  it('passes through other errors honestly', () => {
    expect(friendlyIdentityError('CUDA out of memory')).toContain('CUDA out of memory');
    expect(friendlyIdentityError(null)).toContain('failed');
  });
});

describe('extractImageUrls', () => {
  it('finds nested FileData urls and paths, deduped', () => {
    const output = [
      [
        { path: '/tmp/gradio/a/out1.png', url: 'https://x.hf.space/gradio_api/file=/tmp/gradio/a/out1.png' },
        { path: '/tmp/gradio/a/out2.jpg' },
        { path: '/tmp/gradio/a/out2.jpg' },
      ],
      { path: '/tmp/gradio/a/debug.txt' },
    ];
    expect(extractImageUrls(output, 'https://x.hf.space')).toEqual([
      'https://x.hf.space/gradio_api/file=/tmp/gradio/a/out1.png',
      'https://x.hf.space/gradio_api/file=/tmp/gradio/a/out2.jpg',
    ]);
  });

  it('returns empty for no images', () => {
    expect(extractImageUrls(null, 'https://x.hf.space')).toEqual([]);
    expect(extractImageUrls([['text']], 'https://x.hf.space')).toEqual([]);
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
});
