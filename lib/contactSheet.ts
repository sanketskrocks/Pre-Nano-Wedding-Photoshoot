/**
 * Contact-sheet composition: lay every generated variation out in one
 * labelled PNG so a couple/photographer can share the whole set at once.
 *
 * The layout maths is a pure function (unit-tested); only
 * composeContactSheet touches the DOM/canvas.
 */

export interface ContactSheetOptions {
  /** Width of one frame cell in px. Height follows the 9:16 frame ratio. */
  cellWidth?: number;
  /** Gap between cells and around the sheet edge, in px. */
  gap?: number;
  /** Height reserved under each frame for its title, in px. */
  labelHeight?: number;
  /** Height reserved at the top for the sheet heading, in px. */
  headerHeight?: number;
  /** Force a column count; defaults to a near-square grid. */
  columns?: number;
}

export interface ContactSheetCell {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  labelY: number;
}

export interface ContactSheetLayout {
  columns: number;
  rows: number;
  canvasWidth: number;
  canvasHeight: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
  labelHeight: number;
  headerHeight: number;
  cells: ContactSheetCell[];
}

const DEFAULTS = {
  cellWidth: 540,
  gap: 24,
  labelHeight: 56,
  headerHeight: 120,
} as const;

/** Frames are 9:16 portrait. */
export const FRAME_ASPECT = 9 / 16;

export function computeContactSheetLayout(
  count: number,
  options: ContactSheetOptions = {},
): ContactSheetLayout {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`Contact sheet needs at least one frame, got ${count}.`);
  }
  const cellWidth = options.cellWidth ?? DEFAULTS.cellWidth;
  const gap = options.gap ?? DEFAULTS.gap;
  const labelHeight = options.labelHeight ?? DEFAULTS.labelHeight;
  const headerHeight = options.headerHeight ?? DEFAULTS.headerHeight;
  const cellHeight = Math.round(cellWidth / FRAME_ASPECT);

  const columns =
    options.columns !== undefined
      ? Math.min(Math.max(1, Math.floor(options.columns)), count)
      : Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);

  const canvasWidth = gap + columns * cellWidth + (columns - 1) * gap + gap;
  const canvasHeight =
    headerHeight +
    gap +
    rows * (cellHeight + labelHeight) +
    (rows - 1) * gap +
    gap;

  const cells: ContactSheetCell[] = Array.from({ length: count }, (_, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = gap + col * (cellWidth + gap);
    const y = headerHeight + gap + row * (cellHeight + labelHeight + gap);
    return {
      index,
      x,
      y,
      width: cellWidth,
      height: cellHeight,
      labelY: y + cellHeight + Math.round(labelHeight * 0.65),
    };
  });

  return {
    columns,
    rows,
    canvasWidth,
    canvasHeight,
    cellWidth,
    cellHeight,
    gap,
    labelHeight,
    headerHeight,
    cells,
  };
}

export interface ContactSheetFrame {
  url: string;
  title: string;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('A frame could not be loaded for the contact sheet.'));
    img.src = url;
  });
}

/** Draw an image covering the cell box (centre-crop), like CSS object-cover. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const drawWidth = img.naturalWidth * scale;
  const drawHeight = img.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(img, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  ctx.restore();
}

/**
 * Compose frames into one PNG and return it as a Blob.
 * Browser-only; layout comes from computeContactSheetLayout.
 */
export async function composeContactSheet(
  frames: ContactSheetFrame[],
  heading: string,
  options: ContactSheetOptions = {},
): Promise<Blob> {
  if (frames.length === 0) {
    throw new RangeError('Contact sheet needs at least one frame, got 0.');
  }
  const layout = computeContactSheetLayout(frames.length, options);
  const images = await Promise.all(frames.map((frame) => loadImage(frame.url)));

  const canvas = document.createElement('canvas');
  canvas.width = layout.canvasWidth;
  canvas.height = layout.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is not available in this browser.');
  }

  // Background + heading
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  // Shrink the heading font until it fits, rather than squashing the text.
  let headingSize = 44;
  ctx.font = `600 ${headingSize}px Inter, system-ui, sans-serif`;
  while (ctx.measureText(heading).width > layout.canvasWidth - layout.gap * 2 && headingSize > 20) {
    headingSize -= 2;
    ctx.font = `600 ${headingSize}px Inter, system-ui, sans-serif`;
  }
  ctx.fillText(heading, layout.canvasWidth / 2, Math.round(layout.headerHeight * 0.62));

  layout.cells.forEach((cell, i) => {
    drawCover(ctx, images[i], cell.x, cell.y, cell.width, cell.height);
    ctx.fillStyle = '#f9a8d4';
    ctx.font = '500 30px Inter, system-ui, sans-serif';
    ctx.fillText(frames[i].title, cell.x + cell.width / 2, cell.labelY, cell.width);
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Contact sheet could not be encoded as PNG.'));
    }, 'image/png');
  });
}
