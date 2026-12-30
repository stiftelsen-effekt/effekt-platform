import type { CellShape } from "./coverShapes";

/**
 * The cover's squares: they fly together into the year, move away from the pointer, jump when the
 * cover is pressed, and fall when the page scrolls on. Plain canvas; it only draws while something
 * moves.
 */
export type Area = { left: number; top: number; width: number; height: number };

type Square = {
  // Where it left, where it's going (centre and side, in CSS pixels)
  fromX: number;
  fromY: number;
  fromSize: number;
  toX: number;
  toY: number;
  toSize: number;
  // Where it is on that way, before the pointer's push
  x: number;
  y: number;
  size: number;
  // The push from the pointer, with its speed
  pushX: number;
  pushY: number;
  speedX: number;
  speedY: number;
  // Its own character: 0 to 1
  delay: number;
  random: number;
  bend: number;
};

const FLIGHT_MS = 1000;
const STAGGER_MS = 650;
const POINTER_RADIUS = 130;
/** A pointer at rest lets go of the squares, so it doesn't leave a hole in the year */
const POINTER_REST_MS = 700;
const MAX_PIXEL_RATIO = 2;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const createSquares = (canvas: HTMLCanvasElement, color: string, still: boolean) => {
  const context = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let squares: Square[] = [];
  let startedAt = 0;
  let frame = 0;
  let last = 0;
  let scrolled = 0;
  let pointer: { x: number; y: number } | null = null;
  let pointedAt = 0;

  const draw = (now: number) => {
    frame = 0;
    if (!context) return;
    const step = Math.min(2.5, (now - last) / 16.7 || 1);
    last = now;
    const ratio = canvas.width / width || 1;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    let moving = false;
    const grip = pointer ? Math.max(0, 1 - (now - pointedAt) / POINTER_REST_MS) : 0;
    if (grip > 0) moving = true;

    for (const s of squares) {
      const t = still
        ? 1
        : Math.min(1, Math.max(0, (now - startedAt - s.delay * STAGGER_MS) / FLIGHT_MS));
      const e = ease(t);
      const arc = Math.sin(Math.PI * e);
      const dx = s.toX - s.fromX;
      const dy = s.toY - s.fromY;
      // Off the straight line on the way, each to its own side
      s.x = s.fromX + dx * e - dy * arc * s.bend;
      s.y = s.fromY + dy * e + dx * arc * s.bend;
      s.size = s.fromSize + (s.toSize - s.fromSize) * e;
      if (t < 1) moving = true;

      if (pointer && grip > 0) {
        const px = s.x + s.pushX - pointer.x;
        const py = s.y + s.pushY - pointer.y;
        const distance = Math.hypot(px, py) || 1;
        if (distance < POINTER_RADIUS) {
          const force = Math.pow(1 - distance / POINTER_RADIUS, 2) * 6 * grip * step;
          s.speedX += (px / distance) * force;
          s.speedY += (py / distance) * force;
        }
      }
      s.speedX = (s.speedX - s.pushX * 0.045 * step) * Math.pow(0.86, step);
      s.speedY = (s.speedY - s.pushY * 0.045 * step) * Math.pow(0.86, step);
      s.pushX += s.speedX * step;
      s.pushY += s.speedY * step;
      const pushed = Math.abs(s.pushX) + Math.abs(s.pushY);
      if (pushed + Math.abs(s.speedX) + Math.abs(s.speedY) > 0.05) moving = true;
      else s.pushX = s.pushY = s.speedX = s.speedY = 0;

      const fall = scrolled * scrolled * height * (0.25 + s.random * 1.5);
      const x = s.x + s.pushX;
      const y = s.y + s.pushY + fall;
      const turn = arc * s.bend * 5 + s.pushX * 0.012 + scrolled * (s.random - 0.5) * 5;
      const half = s.size / 2;
      if (Math.abs(turn) < 0.01) {
        context.fillRect(x - half, y - half, s.size, s.size);
      } else {
        const cos = Math.cos(turn) * ratio;
        const sin = Math.sin(turn) * ratio;
        context.setTransform(cos, sin, -sin, cos, x * ratio, y * ratio);
        context.fillRect(-half, -half, s.size, s.size);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
    }
    if (moving) wake();
  };

  const wake = () => {
    // Nothing to see once the cover has scrolled away
    if (!frame && scrolled < 1) frame = requestAnimationFrame(draw);
  };

  return {
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      wake();
    },

    /** Makes sure there are this many squares; new ones lie loose all over the cover */
    scatter(count: number) {
      const added = Array.from({ length: Math.max(0, count - squares.length) }, (): Square => {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const size = 1 + Math.random() * 4;
        return {
          fromX: x,
          fromY: y,
          fromSize: size,
          toX: x,
          toY: y,
          toSize: size,
          x,
          y,
          size,
          pushX: 0,
          pushY: 0,
          speedX: 0,
          speedY: 0,
          delay: Math.random(),
          random: Math.random(),
          bend: (Math.random() - 0.5) * 0.9,
        };
      });
      squares = squares.concat(added);
      wake();
    },

    /** Sends the squares to the shape, as large as fits in the area */
    show(shape: CellShape, area: Area, instant = false) {
      if (!shape.cells.length) return;
      const cell = Math.min(area.width / shape.cols, area.height / shape.rows);
      const left = area.left + (area.width - cell * shape.cols) / 2;
      const top = area.top + (area.height - cell * shape.rows) / 2;
      // Left to right on both sides, roughly, so the squares move as a flock and don't just swap
      const order = squares
        .map((s) => ({ s, at: s.x + (s.random - 0.5) * width * 0.25 }))
        .sort((a, b) => a.at - b.at);
      const cells = [...shape.cells].sort((a, b) => a.x - b.x || a.y - b.y);
      order.forEach(({ s }, i) => {
        // With more squares than places, some share one
        const target = cells[Math.floor((i * cells.length) / order.length)];
        s.toX = left + target.x * cell;
        s.toY = top + target.y * cell;
        s.toSize = target.size * cell;
        s.fromX = instant ? s.toX : s.x;
        s.fromY = instant ? s.toY : s.y;
        s.fromSize = instant ? s.toSize : s.size;
        s.delay = (i / order.length) * 0.6 + s.random * 0.4;
      });
      startedAt = performance.now();
      wake();
    },

    point(at: { x: number; y: number } | null) {
      pointer = at;
      pointedAt = performance.now();
      wake();
    },

    /** A shock wave from a point */
    burst(x: number, y: number) {
      for (const s of squares) {
        const dx = s.x - x;
        const dy = s.y - y;
        const distance = Math.hypot(dx, dy) || 1;
        const force = 34 * Math.exp(-distance / 260) * (0.5 + s.random);
        s.speedX += (dx / distance) * force;
        s.speedY += (dy / distance) * force;
      }
      wake();
    },

    /** 0: the cover fills the screen; 1: scrolled past */
    scroll(share: number) {
      scrolled = still ? 0 : Math.min(1, Math.max(0, share));
      wake();
    },

    destroy() {
      cancelAnimationFrame(frame);
    },
  };
};
