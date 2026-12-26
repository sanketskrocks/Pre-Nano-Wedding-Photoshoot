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
