import { describe, expect, it } from 'vitest';
import {
  buildFramePrompt,
  buildIdentitySetPrompt,
  buildPhotoMakerPrompt,
  buildSetInstructions,
  pickPoses,
  poseTitle,
  stripMarkdown,
} from '../lib/prompt';
import { outfitOptions, sceneOptions } from '../constants';

const scene = sceneOptions.kyotoCherry;
const outfit = outfitOptions.etherealKimono;

/** Deterministic RNG cycling through fixed values in [0, 1). */
function seededRandom(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('pickPoses', () => {
  it('picks distinct poses for a four-frame set', () => {
    const picks = pickPoses(scene, 4, seededRandom([0, 0.5, 0.99, 0.25]));
    expect(picks).toHaveLength(4);
    expect(new Set(picks.map((p) => p.index)).size).toBe(4);
    for (const pick of picks) {
      expect(scene.poseFocus).toContain(pick.description);
      expect(pick.title.length).toBeGreaterThan(0);
    }
  });

  it('only repeats poses after every pose has been used', () => {
    const picks = pickPoses(scene, scene.poseFocus.length + 2, seededRandom([0]));
    const firstRound = picks.slice(0, scene.poseFocus.length).map((p) => p.index);
    expect(new Set(firstRound).size).toBe(scene.poseFocus.length);
  });

  it('returns an empty list for a non-positive count', () => {
    expect(pickPoses(scene, 0)).toEqual([]);
  });
});

describe('poseTitle', () => {
  it('takes the text before the first colon', () => {
    expect(poseTitle('Close-up: faces lit by a sparkler')).toBe('Close-up');
  });

  it('falls back when the description starts with a colon', () => {
    expect(poseTitle(': no title here')).toBe('Photoshoot frame');
  });
});

describe('prompt building', () => {
  it('locks style, scene and outfit into the shared instructions', () => {
    const instructions = buildSetInstructions(scene, outfit);
    expect(instructions).toContain(stripMarkdown(scene.styleLock));
    expect(instructions).toContain(stripMarkdown(scene.scene));
    expect(instructions).toContain(stripMarkdown(outfit.description));
    expect(instructions).toContain('Consistent colour tone');
    expect(instructions).not.toContain('**');
  });

  it('appends the pose and 9:16 mandate to each frame prompt', () => {
    const prompt = buildFramePrompt(scene, outfit, scene.poseFocus[0]);
    expect(prompt).toContain(stripMarkdown(scene.poseFocus[0]));
    expect(prompt).toContain('Photorealistic vertical 9:16');
    expect(prompt.startsWith(buildSetInstructions(scene, outfit))).toBe(true);
  });

  it('keeps shared instructions identical across frames of a set', () => {
    const prompts = pickPoses(scene, 4, seededRandom([0.1, 0.4, 0.7, 0.9])).map((pose) =>
      buildFramePrompt(scene, outfit, pose.description),
    );
    const shared = buildSetInstructions(scene, outfit);
    for (const prompt of prompts) {
      expect(prompt.startsWith(shared)).toBe(true);
    }
  });
});

describe('identity prompts', () => {
  it('asks for exact main-face identity and varied poses in one set prompt', () => {
    const poses = pickPoses(scene, 4, seededRandom([0, 0.5, 0.99, 0.25]));
    const prompt = buildIdentitySetPrompt(scene, outfit, poses);
    expect(prompt).toContain('exact face identity from the reference photo');
    for (const pose of poses) expect(prompt).toContain(stripMarkdown(pose.description));
  });

  it('adds the PhotoMaker trigger word', () => {
    expect(buildPhotoMakerPrompt('at a Haldi ceremony')).toBe('a person img, at a Haldi ceremony');
  });

  it('strips markdown emphasis from catalogue copy', () => {
    expect(stripMarkdown('**bold**  and   spaced')).toBe('bold and spaced');
  });
});
