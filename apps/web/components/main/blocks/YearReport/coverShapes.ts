/**
 * The year as squares: drawn on a tiny canvas where one pixel is one square, and read back as a
 * list of squares.
 */

/** x, y: the square's centre; size: its side. All in squares, from the shape's top left */
export type Cell = { x: number; y: number; size: number };
export type CellShape = { cols: number; rows: number; cells: Cell[] };

type Ctx = CanvasRenderingContext2D;

/** A drawn pixel fainter than this (of 255) gets no square */
const MIN_ALPHA = 70;

const smallCanvas = (cols: number, rows: number): Ctx | null => {
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  return canvas.getContext("2d", { willReadFrequently: true });
};

/** Squares are smaller where the drawing only partly covers them, which smooths the edges */
const readCells = (c: Ctx, cols: number, rows: number): CellShape => {
  const { data } = c.getImageData(0, 0, cols, rows);
  const cells: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const alpha = data[(y * cols + x) * 4 + 3];
      if (alpha < MIN_ALPHA) continue;
      cells.push({ x: x + 0.5, y: y + 0.5, size: 0.4 + 0.46 * (alpha / 255) });
    }
  }
  return { cols, rows, cells };
};

/** The year in the site's typeface: on one line, or two digits per line on upright screens */
export const yearShape = (year: number, fontFamily: string, stacked: boolean): CellShape | null => {
  const text = String(year);
  const lines = stacked ? [text.slice(0, 2), text.slice(2)] : [text];
  const digitRows = stacked ? 27 : 36;
  const gap = stacked ? 4 : 0;

  const probe = smallCanvas(1, 1);
  if (!probe) return null;
  const font = (px: number) => `400 ${px}px ${fontFamily}`;
  probe.font = font(100);
  const box = probe.measureText(text);
  const px = (100 * digitRows) / (box.actualBoundingBoxAscent + box.actualBoundingBoxDescent);
  probe.font = font(px);
  const boxes = lines.map((l) => probe.measureText(l));
  const cols = Math.ceil(
    Math.max(...boxes.map((b) => b.actualBoundingBoxLeft + b.actualBoundingBoxRight)) + 2,
  );
  const rows = digitRows * lines.length + gap * (lines.length - 1) + 2;

  const c = smallCanvas(cols, rows);
  if (!c) return null;
  c.font = font(px);
  // A little heavier than the typeface, so its thin strokes hold together as squares
  c.lineWidth = px * 0.025;
  lines.forEach((l, i) => {
    const x = 1 + boxes[i].actualBoundingBoxLeft;
    const y = 1 + i * (digitRows + gap) + boxes[i].actualBoundingBoxAscent;
    c.fillText(l, x, y);
    c.strokeText(l, x, y);
  });
  return readCells(c, cols, rows);
};
