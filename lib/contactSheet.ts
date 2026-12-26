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
  labelHeight: 88,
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
      labelY: y + cellHeight + Math.round(labelHeight * 0.38),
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


export interface CaptionLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
}

/**
 * Fit a frame title under its cell without ever squashing it.
 * Canvas fillText's maxWidth argument scales text horizontally, which
 * made long pose titles illegible; instead wrap onto up to two lines at
 * a readable size and truncate the last line with an ellipsis if needed.
 * `measure` returns the rendered width of text at the given font size.
 */
export function layoutCaption(
  title: string,
  maxWidth: number,
  measure: (text: string, fontSize: number) => number,
  options: { fontSize?: number; maxLines?: number } = {},
): CaptionLayout {
  const fontSize = options.fontSize ?? 28;
  const maxLines = options.maxLines ?? 2;
  const lineHeight = Math.round(fontSize * 1.25);
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [], fontSize, lineHeight };

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate, fontSize) <= maxWidth || current === '') {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);

  // Truncate any line that is still too wide (single long word, or the
  // final line when words were dropped) with a clean ellipsis.
  const fitted = lines.slice(0, maxLines).map((line, i) => {
    const isLast = i === Math.min(lines.length, maxLines) - 1;
    const droppedWords = lines.length > maxLines || (isLast && words.join(' ') !== lines.join(' '));
    let text = line;
    if (measure(text, fontSize) > maxWidth || (isLast && droppedWords)) {
      while (text.length > 1 && measure(`${text}…`, fontSize) > maxWidth) {
        text = text.slice(0, -1).trimEnd();
      }
      text = `${text}…`;
    }
    return text;
  });
  return { lines: fitted, fontSize, lineHeight };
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
    const caption = layoutCaption(frames[i].title, cell.width - 16, (text, size) => {
      ctx.font = `500 ${size}px Inter, system-ui, sans-serif`;
      return ctx.measureText(text).width;
    });
    ctx.font = `500 ${caption.fontSize}px Inter, system-ui, sans-serif`;
    caption.lines.forEach((line, lineIndex) => {
      // No maxWidth argument: it would squash the glyphs horizontally.
      ctx.fillText(line, cell.x + cell.width / 2, cell.labelY + lineIndex * caption.lineHeight);
    });
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Contact sheet could not be encoded as PNG.'));
    }, 'image/png');
  });
}
