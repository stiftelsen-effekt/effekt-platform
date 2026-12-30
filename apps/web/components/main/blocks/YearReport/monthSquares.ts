/**
 * The year's kroner as squares that fall into a column per month. Plain canvas; it only draws while
 * squares fall or the highlighted month changes.
 */
export type Stage = {
  /** Where the columns stand, within the canvas, in CSS pixels */
  left: number;
  top: number;
  width: number;
  height: number;
};

const MONTH_MS = 170;
const POUR_MS = 420;
const FALL_MS = 650;
const BOUNCE_MS = 260;
const MAX_PIXEL_RATIO = 2;

export type RowScale = {
  /** Kroner per row of squares */
  perRow: number;
  /** False when some month isn't a whole number of rows, and is rounded to the nearest */
  exact: boolean;
};

/**
 * Columns are whole rows of equal squares, so their tops are flat. A row stands for the smallest
 * round amount that fits the largest month in `maxRows`, or one up to four times that if it makes
 * every month come out exactly.
 */
export const rowScale = (months: number[], maxRows: number): RowScale => {
  const least = Math.max(1, Math.max(...months) / Math.max(1, maxRows));
  const amounts: number[] = [];
  for (let power = 1; power <= least * 4; power *= 10) {
    // 25 only from the tens: 2.5 kroner isn't a round amount
    for (const step of power >= 10 ? [1, 2, 2.5, 5] : [1, 2, 5]) {
      if (step * power >= least) amounts.push(step * power);
    }
  }
  const fits = (perRow: number) =>
    months.every((sum) => Math.abs(sum / perRow - Math.round(sum / perRow)) < 1e-6);
  const exact = amounts.find((perRow) => perRow <= least * 4 && fits(perRow));
  return exact ? { perRow: exact, exact: true } : { perRow: amounts[0], exact: false };
};

/** At least one row for a month with a gift */
export const rowsFor = (sum: number, perRow: number) =>
  sum > 0 ? Math.max(1, Math.round(sum / perRow)) : 0;

type MonthLayout = RowScale & { across: number; cell: number; column: number };

const monthLayout = (months: number[], width: number, height: number): MonthLayout => {
  const column = width / months.length;
  const across = column < 40 ? 3 : column < 80 ? 4 : 6;
  // A square's width of air between the months
  const cell = column / (across + 0.8);
  return { ...rowScale(months, Math.floor(height / cell)), across, cell, column };
};

type Square = {
  month: number;
  x: number;
  y: number;
  size: number;
  amount: number;
  delay: number;
  turn: number;
};

export const createMonthSquares = (
  canvas: HTMLCanvasElement,
  color: string,
  months: number[],
  /** Kroner that have landed so far */
  onLanded: (amount: number) => void,
) => {
  const context = canvas.getContext("2d");
  const total = months.reduce((sum, m) => sum + m, 0);
  let width = 0;
  let height = 0;
  let squares: Square[] = [];
  let startedAt: number | null = null;
  let done = false;
  let active: number | null = null;
  let frame = 0;

  const draw = (now: number) => {
    frame = 0;
    if (!context) return;
    const ratio = canvas.width / width || 1;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (startedAt === null && !done) return;
    context.fillStyle = color;
    let landed = 0;
    let moving = false;

    for (const s of squares) {
      const time = done ? Infinity : now - (startedAt ?? now) - s.delay;
      if (time < FALL_MS + BOUNCE_MS) moving = true;
      if (time < 0) continue;
      const fallen = Math.min(1, time / FALL_MS);
      let y = -s.size + (s.y + s.size) * fallen * fallen;
      if (fallen === 1) {
        landed += s.amount;
        const bounce = Math.min(1, (time - FALL_MS) / BOUNCE_MS);
        y -= Math.sin(Math.PI * bounce) * s.size * 0.7;
      }
      // Never while they fall: they land in full colour
      context.globalAlpha = !done || active === null || active === s.month ? 1 : 0.35;
      const angle = s.turn * (1 - fallen);
      const cos = Math.cos(angle) * ratio;
      const sin = Math.sin(angle) * ratio;
      context.setTransform(cos, sin, -sin, cos, s.x * ratio, y * ratio);
      context.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
    }
    context.globalAlpha = 1;
    if (moving) {
      onLanded(landed);
      wake();
    } else if (!done) {
      done = true;
      onLanded(total);
      if (active !== null) wake();
    }
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  return {
    layout(canvasWidth: number, canvasHeight: number, stage: Stage): MonthLayout {
      width = canvasWidth;
      height = canvasHeight;
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const result = monthLayout(months, stage.width, stage.height);
      const { perRow, across, cell, column } = result;
      squares = months.flatMap((sum, month) => {
        const count = rowsFor(sum, perRow) * across;
        return Array.from({ length: count }, (_, i): Square => {
          return {
            month,
            amount: sum / count,
            x: stage.left + month * column + ((i % across) + 0.5) * cell,
            y: stage.top + stage.height - (Math.floor(i / across) + 0.5) * cell,
            size: cell * 0.86,
            delay: month * MONTH_MS + (i / count) * POUR_MS + Math.random() * 60,
            turn: (Math.random() - 0.5) * 6,
          };
        });
      });
      wake();
      return result;
    },
    start(instant: boolean) {
      if (instant) {
        done = true;
        onLanded(total);
      } else startedAt ??= performance.now();
      wake();
    },
    highlight(month: number | null) {
      active = month;
      wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
};
