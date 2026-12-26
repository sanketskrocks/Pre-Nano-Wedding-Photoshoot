import { describe, expect, it } from 'vitest';
import { computeContactSheetLayout, FRAME_ASPECT } from '../lib/contactSheet';

describe('computeContactSheetLayout', () => {
  it('lays four frames out as a 2x2 grid', () => {
    const layout = computeContactSheetLayout(4);
    expect(layout.columns).toBe(2);
    expect(layout.rows).toBe(2);
    expect(layout.cells).toHaveLength(4);
  });

  it('keeps every cell at the 9:16 frame ratio', () => {
    const layout = computeContactSheetLayout(4, { cellWidth: 450 });
    expect(layout.cellHeight).toBe(Math.round(450 / FRAME_ASPECT));
    for (const cell of layout.cells) {
      expect(cell.width).toBe(450);
      expect(cell.height).toBe(layout.cellHeight);
    }
  });

  it('positions cells without overlap and inside the canvas', () => {
    const layout = computeContactSheetLayout(4);
    const [a, b, c] = layout.cells;
    expect(b.x).toBeGreaterThan(a.x + a.width - 1);
    expect(c.y).toBeGreaterThan(a.y + a.height - 1);
    for (const cell of layout.cells) {
      expect(cell.x + cell.width).toBeLessThanOrEqual(layout.canvasWidth);
      expect(cell.labelY).toBeLessThanOrEqual(layout.canvasHeight);
      expect(cell.y).toBeGreaterThanOrEqual(layout.headerHeight);
    }
  });

  it('handles a single frame and a forced column count', () => {
    expect(computeContactSheetLayout(1).columns).toBe(1);
    const strip = computeContactSheetLayout(4, { columns: 4 });
    expect(strip.rows).toBe(1);
    expect(strip.canvasWidth).toBeGreaterThan(strip.canvasHeight);
  });

  it('clamps a column count larger than the frame count', () => {
    expect(computeContactSheetLayout(2, { columns: 9 }).columns).toBe(2);
  });

  it('rejects empty or invalid counts', () => {
    expect(() => computeContactSheetLayout(0)).toThrow(RangeError);
    expect(() => computeContactSheetLayout(-1)).toThrow(RangeError);
    expect(() => computeContactSheetLayout(2.5)).toThrow(RangeError);
  });
});

import { layoutCaption } from '../lib/contactSheet';

// Fake measure: every character is half the font size wide.
const measure = (text: string, fontSize: number) => text.length * fontSize * 0.5;

describe('layoutCaption', () => {
  it('keeps a short title on one line at full size', () => {
    const caption = layoutCaption('1. Golden Hour', 524, measure);
    expect(caption.lines).toEqual(['1. Golden Hour']);
    expect(caption.fontSize).toBe(28);
  });

  it('wraps a long pose title onto two lines instead of squashing it', () => {
    const title = '2. Walking Hand in Hand Through the Palace Courtyard at Sunset';
    const caption = layoutCaption(title, 524, measure);
    expect(caption.lines).toHaveLength(2);
    for (const line of caption.lines) {
      expect(measure(line, caption.fontSize)).toBeLessThanOrEqual(524);
    }
    expect(caption.lines.join(' ')).toContain('Walking Hand in Hand');
  });

  it('truncates with an ellipsis when two lines are not enough', () => {
    const title = Array.from({ length: 30 }, (_, i) => `word${i}`).join(' ');
    const caption = layoutCaption(title, 300, measure);
    expect(caption.lines).toHaveLength(2);
    expect(caption.lines[1].endsWith('…')).toBe(true);
    for (const line of caption.lines) {
      expect(measure(line, caption.fontSize)).toBeLessThanOrEqual(300);
    }
  });

  it('handles empty titles', () => {
    expect(layoutCaption('   ', 524, measure).lines).toEqual([]);
  });
});
