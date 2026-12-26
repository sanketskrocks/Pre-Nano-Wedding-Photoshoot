import { describe, expect, it } from 'vitest';
import { buildConceptBrief } from '../lib/brief';
import { conceptBriefDownloadName } from '../lib/filenames';
import { buildFramePrompt } from '../lib/prompt';
import { outfitOptions, sceneOptions } from '../constants';

const scene = sceneOptions.haldiMorning;
const outfit = outfitOptions.haldiYellow;
const frames = scene.poseFocus.map((pose, i) => ({
  title: `${i + 1}. Pose ${i + 1}`,
  prompt: buildFramePrompt(scene, outfit, pose),
}));

describe('concept brief', () => {
  it('contains scene, outfit, style lock, shot list and prompts', () => {
    const brief = buildConceptBrief({ scene, outfit, frames, previewMode: false, date: '2026-12-26' });
    expect(brief).toContain('# Pre-Wedding Concept Brief');
    expect(brief).not.toContain('(PREVIEW)');
    expect(brief).toContain(scene.description);
    expect(brief).toContain(scene.scene);
    expect(brief).toContain(outfit.name);
    expect(brief).toContain(scene.styleLock);
    expect(brief).toContain('## Shot list');
    expect(brief).toContain('1. **1. Pose 1**');
    expect(brief).toContain('## Full frame prompts');
    expect(brief).toContain(frames[0].prompt!);
    expect(brief).toContain('2026-12-26');
  });

  it('labels preview briefs clearly', () => {
    const brief = buildConceptBrief({ scene, outfit, frames, previewMode: true, date: '2026-12-26' });
    expect(brief).toContain('# Pre-Wedding Concept Brief (PREVIEW)');
    expect(brief).toContain('placeholder concept cards, not AI generations');
    expect(brief).toContain('free face-matched generator');
  });

  it('handles an empty set honestly', () => {
    const brief = buildConceptBrief({ scene, outfit, frames: [], previewMode: false, date: '2026-12-26' });
    expect(brief).toContain('No frames generated yet');
    expect(brief).not.toContain('## Full frame prompts');
  });

  it('builds a safe brief filename', () => {
    expect(conceptBriefDownloadName('Haldi Morning: Turmeric & Laughter')).toBe(
      'pre-wedding-concept-brief-haldi-morning-turmeric-laughter.md',
    );
  });
});

describe('indian regional scene pack', () => {
  it('ships Haldi, Mehndi, Sangeet, temple and palace editorial scenes', () => {
    for (const key of ['haldiMorning', 'mehndiGarden', 'sangeetNight', 'templeEditorial', 'palaceEditorialDaylight'] as const) {
      expect(sceneOptions[key].poseFocus).toHaveLength(4);
      expect(sceneOptions[key].description.length).toBeGreaterThan(0);
      expect(sceneOptions[key].styleLock.length).toBeGreaterThan(0);
    }
    expect(Object.keys(sceneOptions)).toHaveLength(24);
    expect(Object.keys(outfitOptions)).toHaveLength(21);
  });
});

describe('brief honesty labels', () => {
  it('states main-face-only matching for face-matched sets', () => {
    const brief = buildConceptBrief({ scene, outfit, frames, previewMode: false, faceMatched: true, date: '2026-12-26' });
    expect(brief).toContain("main person's face identity");
    expect(brief).toContain('partner');
  });

  it('states faces are not matched for concept-only sets', () => {
    const brief = buildConceptBrief({ scene, outfit, frames, previewMode: false, faceMatched: false, date: '2026-12-26' });
    expect(brief).toContain('do');
    expect(brief).toContain('NOT match any uploaded photo');
  });
});
