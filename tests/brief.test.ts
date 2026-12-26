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
    const brief = buildConceptBrief({ scene, outfit, frames, demoMode: false, date: '2026-12-26' });
    expect(brief).toContain('# Pre-Wedding Concept Brief');
    expect(brief).not.toContain('(DEMO)');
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

  it('labels demo briefs clearly', () => {
    const brief = buildConceptBrief({ scene, outfit, frames, demoMode: true, date: '2026-12-26' });
    expect(brief).toContain('# Pre-Wedding Concept Brief (DEMO)');
    expect(brief).toContain('placeholder concept cards, not AI generations');
  });

  it('handles an empty set honestly', () => {
    const brief = buildConceptBrief({ scene, outfit, frames: [], demoMode: false, date: '2026-12-26' });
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
