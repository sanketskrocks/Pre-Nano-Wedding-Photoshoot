import { describe, expect, it } from 'vitest';
import {
  FRAME_PLANS,
  buildFramePrompt,
  buildIdentitySetPrompt,
  buildPhotoMakerPrompt,
  buildSetInstructions,
  cleanPoseForPrompt,
  frameCaption,
  framePlan,
  lightingFor,
  pickPoses,
  poseTitle,
  restrainCatalogueCopy,
  stageAction,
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
  it('locks scene and outfit into the shared set summary, restrained', () => {
    const instructions = buildSetInstructions(scene, outfit);
    expect(instructions).toContain(restrainCatalogueCopy(scene.scene));
    expect(instructions).toContain(restrainCatalogueCopy(outfit.description));
    expect(instructions).toContain('Consistent colour tone');
    expect(instructions).not.toContain('**');
    expect(instructions).not.toMatch(/deeply saturated|soft focus|glowing skin/i);
  });

  it('builds a photographer-grade frame prompt: identity, camera, action, skin, colour', () => {
    const prompt = buildFramePrompt(scene, outfit, scene.poseFocus[0], 0, 'identity');
    expect(prompt).toContain('exact person from the reference photo');
    expect(prompt).toContain('85mm');
    expect(prompt).toContain('f/2.0');
    expect(prompt).toContain('chest-up close portrait');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('restrained');
    expect(prompt).toContain('never in profile');
    expect(prompt).toContain('vertical 9:16');
    expect(prompt).not.toContain('**');
  });

  it('concept variant makes no identity claim', () => {
    const prompt = buildFramePrompt(scene, outfit, scene.poseFocus[0], 0, 'concept');
    expect(prompt).not.toContain('reference photo');
    expect(prompt).toContain('two clearly different people');
  });

  it('varies shot scale, lens and composition across the four frames', () => {
    const prompts = [0, 1, 2, 3].map((i) =>
      buildFramePrompt(scene, outfit, scene.poseFocus[i], i, 'identity'),
    );
    expect(new Set(FRAME_PLANS.map((f) => f.lens)).size).toBe(4);
    expect(prompts[0]).toContain('85mm');
    expect(prompts[1]).toContain('50mm');
    expect(prompts[2]).toContain('35mm');
    expect(prompts[2]).toContain('wide environmental');
    expect(prompts[3]).toContain('70mm');
    expect(prompts[3]).toContain('rule-of-thirds');
    expect(new Set(prompts).size).toBe(4);
    expect(framePlan(4)).toEqual(FRAME_PLANS[0]);
    expect(framePlan(-1)).toEqual(FRAME_PLANS[3]);
  });

  it('differentiates the partner so the identity is not cloned', () => {
    const prompt = buildFramePrompt(sceneOptions.haldiMorning, outfitOptions.haldiYellow,
      sceneOptions.haldiMorning.poseFocus[0], 0, 'identity');
    expect(prompt).toContain('clearly different person');
    expect(prompt).toContain('own face shape');
    expect(prompt).toContain('never a copy, twin, sibling');
    expect(prompt).toContain('long dark wavy hair');
    expect(prompt).toContain('short neat dark hair');
  });

  it('stages caption actions physically (turmeric dab, petal shower)', () => {
    const haldi = sceneOptions.haldiMorning;
    const dab = buildFramePrompt(haldi, outfitOptions.haldiYellow, haldi.poseFocus[0], 1);
    expect(dab).toContain('visible smear of paste');
    expect(dab).toContain('brass bowl of turmeric paste');
    const petals = buildFramePrompt(haldi, outfitOptions.haldiYellow, haldi.poseFocus[2], 1);
    expect(petals).toContain('petals frozen mid-air');
    expect(petals).toContain('resting in their hair');
    expect(stageAction('walking hand in hand')).toContain('mid-stride');
    expect(stageAction('standing together')).toContain('mid-interaction');
  });

  it('keeps hands simple and safe in every frame', () => {
    for (let i = 0; i < 4; i += 1) {
      const prompt = buildFramePrompt(scene, outfit, scene.poseFocus[i], i);
      expect(prompt).toContain('One simple hand action only');
      expect(prompt).toContain('no interlocked fingers');
    }
  });

  it('sanitises oversaturation/glow/soft-focus catalogue language', () => {
    const cleaned = restrainCatalogueCopy(
      'Deeply saturated colors, soft focus, glowing skin tones, vibrant HDR, ultra-realistic, added cinematic filmy grain',
    );
    expect(cleaned).not.toMatch(/deeply saturated|soft focus|glowing|vibrant|ultra-realistic/i);
    expect(cleaned).toContain('subtle fine film grain');
    for (const s of Object.values(sceneOptions)) {
      for (let i = 0; i < 4; i += 1) {
        const prompt = buildFramePrompt(s, outfit, s.poseFocus[i % s.poseFocus.length], i);
        expect(prompt).not.toMatch(/deeply saturated|glowing skin/i);
        expect(prompt).toContain('visible pores');
      }
    }
  });

  it('derives lighting direction from the scene', () => {
    expect(lightingFor(sceneOptions.haldiMorning)).toContain('early-morning light');
    expect(lightingFor(sceneOptions.nightSparklesFlash)).toContain('practical light');
    expect(lightingFor(sceneOptions.mountainSunset)).toContain('Low warm sun');
    expect(lightingFor(sceneOptions.urbanLoftMinimal)).toContain('window light');
    expect(lightingFor(sceneOptions.luxurySnow)).toContain('reflected off snow');
  });

  it('stays inside the FLUX token budget for every scene/outfit/frame', () => {
    for (const s of Object.values(sceneOptions)) {
      for (const o of Object.values(outfitOptions)) {
        for (let i = 0; i < 4; i += 1) {
          const prompt = buildFramePrompt(s, o, s.poseFocus[i % s.poseFocus.length], i);
          expect(prompt.split(/\s+/).length).toBeLessThan(360);
        }
      }
    }
  });

  it('frame plan owns framing: pose shot-size words are stripped', () => {
    expect(cleanPoseForPrompt('close-up portrait with turmeric cheeks')).not.toContain('close-up');
    const prompt = buildFramePrompt(sceneOptions.haldiMorning, outfitOptions.haldiYellow,
      sceneOptions.haldiMorning.poseFocus[3], 2);
    expect(prompt).toContain('wide environmental shot');
    expect(prompt).not.toContain('close-up portrait');
  });
});

describe('identity prompts', () => {
  it('compact SDXL set prompt keeps identity, partner split and realism terms', () => {
    const poses = pickPoses(scene, 4, seededRandom([0, 0.5, 0.99, 0.25]));
    const prompt = buildIdentitySetPrompt(scene, outfit, poses);
    expect(prompt).toContain('exact face identity, gender and');
    expect(prompt).toContain('partner a clearly different person, different hairstyle');
    expect(prompt).toContain('visible pores');
    expect(prompt).toContain('true-to-life colour');
    for (const pose of poses) {
      expect(prompt).toContain(pose.title.toLowerCase().split(/\s+/).slice(0, 6).join(' '));
    }
    // Keyword-dense and short enough for CLIP-style encoders.
    expect(prompt.split(/\s+/).length).toBeLessThan(140);
  });

  it('adds the PhotoMaker trigger word', () => {
    expect(buildPhotoMakerPrompt('at a Haldi ceremony')).toContain('a woman img, Person 1 is a woman');
    expect(buildPhotoMakerPrompt('at a Haldi ceremony', 'man-man')).toContain('a man img, Exactly two distinct men');
  });

  it('strips markdown emphasis from catalogue copy', () => {
    expect(stripMarkdown('**bold**  and   spaced')).toBe('bold and spaced');
  });
});

describe('identity lock + caption honesty (v0.9.2 live-test fixes)', () => {
  it('locks gender presentation and hairstyle, forbids bob/fringe transfer', () => {
    const prompt = buildFramePrompt(sceneOptions.haldiMorning, outfitOptions.haldiYellow,
      sceneOptions.haldiMorning.poseFocus[0], 0, 'identity');
    expect(prompt).toContain('gender presentation');
    expect(prompt).toContain('face geometry');
    expect(prompt).toContain('never feminised');
    expect(prompt).toContain('never given a bob, fringe, bangs');
    expect(prompt).toContain('no bob and no fringe');
    expect(prompt).toContain('never waxy or plastic');
    expect(prompt).toContain('no airbrushing, no beauty filter');
  });

  it('caption matches the shot plan and staged action actually sent', () => {
    const haldi = sceneOptions.haldiMorning;
    // Regression: this pose used to caption "close-up ... smears ...
    // foreheads touching" while the prompt staged a dabbing action.
    const smear = frameCaption(haldi.poseFocus[3], 1);
    expect(smear).toBe('Waist-up medium shot — turmeric smears on both cheeks, foreheads gently touching');
    const prompt = buildFramePrompt(haldi, outfitOptions.haldiYellow, haldi.poseFocus[3], 1);
    expect(prompt).toContain('waist-up medium shot');
    expect(prompt).toContain('smears already on both cheeks');
    expect(prompt).not.toContain('dabbing');
    expect(frameCaption(haldi.poseFocus[0], 0)).toContain('dabbing turmeric paste');
    expect(frameCaption(haldi.poseFocus[1], 2)).toContain('wide environmental shot');
    expect(frameCaption(haldi.poseFocus[1], 2)).toContain('sitting side by side');
  });
});
