"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

interface BrailleLifeLogoProps {
  /** Text mask (space vs. non-space) used to seed the grid. */
  mask?: string;
  /** SVG paths to rasterise into a mask at runtime. Takes precedence over mask. */
  paths?: readonly string[];
  viewBox?: string;
  /** Change this value to restart growth from the seed. */
  replayKey?: number | string;
  /** Colour of the advancing edge and young dots. */
  accent?: string;
  className?: string;
}

type Grid = {
  cols: number;
  rows: number;
  mask: Uint8Array;
};

const DEFAULT_ACCENT = "#F17735";

// Each grid cell holds one Braille character: 2 columns x 4 rows of thick dots.
const CELL_W = 8;
const CELL_H = 14;
const MAX_COLS = 256;
const STEP_MS = 150;

const GROWTH_TICKS = 28;
const GROWTH_REVEAL = 0.85;

const MATURITY = 7;
const MAX_DENSITY = 0.95;
const GROWTH_RATE = 0.06;
const MAX_BIRTHS_PER_TICK = 24;
const SEASON_TICKS = 30;
const DIVISION_RATE = 0.003;
const MAX_DIVISIONS_PER_TICK = 6;
const MAX_AGE = 255;

const NEIGHBOURS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
] as const;

// Braille dot layout: 2 columns x 4 rows, bit index = Unicode dot order - 1.
const DOTS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0],
  [0, 1, 1],
  [0, 2, 2],
  [1, 0, 3],
  [1, 1, 4],
  [1, 2, 5],
  [0, 3, 6],
  [1, 3, 7],
];

const YOUNG_PATTERNS = [
  0b00000001,
  0b00000101,
  0b00010101,
  0b01010101,
  0b01110101,
  0b01111101,
  0b01111111,
  0b11111111,
];

const FULL_CELL = 0b11111111;

function parseMask(raw: string): Grid | null {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start += 1;
  while (end > start && !lines[end - 1].trim()) end -= 1;

  const rowsRaw = lines.slice(start, end);
  let minX = Number.POSITIVE_INFINITY;
  let maxX = -1;
  for (const line of rowsRaw) {
    for (let x = 0; x < line.length; x += 1) {
      if (line[x] !== " ") {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (maxX < minX) return null;

  const width = maxX - minX + 1;
  const stride = Math.max(1, Math.ceil(width / MAX_COLS));
  const cols = Math.ceil(width / stride);
  const rows = Math.ceil(rowsRaw.length / stride);
  const mask = new Uint8Array(cols * rows);

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      let on = 0;
      for (let dy = 0; dy < stride && !on; dy += 1) {
        const line = rowsRaw[y * stride + dy] ?? "";
        for (let dx = 0; dx < stride; dx += 1) {
          if ((line[minX + x * stride + dx] ?? " ") !== " ") {
            on = 1;
            break;
          }
        }
      }
      mask[y * cols + x] = on;
    }
  }

  return { cols, rows, mask };
}

function parseViewBox(viewBox: string): [number, number, number, number] | null {
  const parts = viewBox.trim().split(/\s+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [x, y, w, h] = parts;
  if (w <= 0 || h <= 0) return null;
  return [x, y, w, h];
}

function trimGrid(grid: Grid): Grid {
  const { cols, rows, mask } = grid;
  let minX = cols;
  let minY = rows;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!mask[y * cols + x]) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return grid;
  const outCols = maxX - minX + 1;
  const outRows = maxY - minY + 1;
  if (outCols === cols && outRows === rows) return grid;
  const next = new Uint8Array(outCols * outRows);
  for (let y = 0; y < outRows; y += 1) {
    for (let x = 0; x < outCols; x += 1) {
      next[y * outCols + x] = mask[(y + minY) * cols + (x + minX)];
    }
  }
  return { cols: outCols, rows: outRows, mask: next };
}

function rasterizePaths(
  paths: readonly string[],
  viewBox: string,
): Grid | null {
  const vb = parseViewBox(viewBox);
  if (!vb || !paths.length) return null;
  const [vx, vy, vw, vh] = vb;
  const cols = MAX_COLS;
  const rows = Math.max(
    1,
    Math.round((cols * CELL_W * vh) / (CELL_H * vw)),
  );

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let compiled: Path2D[];
  try {
    compiled = paths.map((d) => new Path2D(d));
  } catch {
    return null;
  }

  const mask = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const px = vx + ((x + 0.5) / cols) * vw;
      const py = vy + ((y + 0.5) / rows) * vh;
      for (const path of compiled) {
        if (ctx.isPointInPath(path, px, py)) {
          mask[y * cols + x] = 1;
          break;
        }
      }
    }
  }
  return trimGrid({ cols, rows, mask });
}

function cellNoise(i: number): number {
  let h = (i * 2654435761) >>> 0;
  h ^= h >>> 13;
  h = (h * 2246822519) >>> 0;
  h ^= h >>> 16;
  return h / 4294967296;
}

function buildGrowthThresholds(
  cols: number,
  rows: number,
  mask: Uint8Array,
): Float32Array {
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!mask[y * cols + x]) continue;
      sumX += x;
      sumY += y;
      count += 1;
    }
  }
  const cx = count ? sumX / count : cols / 2;
  const cy = count ? sumY / count : rows / 2;

  const distances = new Float32Array(mask.length);
  let maxDist = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * cols + x;
      if (!mask[i]) continue;
      const d = Math.hypot(x - cx, y - cy);
      distances[i] = d;
      if (d > maxDist) maxDist = d;
    }
  }

  const thresholds = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i += 1) {
    if (!mask[i]) continue;
    const radial = maxDist ? distances[i] / maxDist : 0;
    thresholds[i] = radial * 0.92 + cellNoise(i) * 0.08;
  }
  return thresholds;
}

function dotPosition(bit: number): readonly [number, number] {
  const dot = DOTS[bit];
  const dx = dot ? dot[0] : 0;
  const dy = dot ? dot[1] : 0;
  return [dx, dy] as const;
}

function addBrailleCellPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pattern: number,
  radiusScale = 1,
) {
  const subW = CELL_W / 2;
  const subH = CELL_H / 4;
  const radius = Math.min(subW, subH) * 0.42 * radiusScale;
  for (let bit = 0; bit < 8; bit += 1) {
    if (!(pattern & (1 << bit))) continue;
    const [dx, dy] = dotPosition(bit);
    const cx = x + (dx + 0.5) * subW;
    const cy = y + (dy + 0.5) * subH;
    ctx.moveTo(cx + radius, cy);
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  }
}

function maturePattern(x: number, y: number, tick: number): number {
  // Thick braille: mostly full 8-dot cells, with a slow one-dot shimmer.
  const phase = (tick + x * 7 + y * 11) % 17;
  if (phase !== 0) return FULL_CELL;
  const bit = (x * 5 + y * 3 + (tick >> 1)) % 8;
  return FULL_CELL & ~(1 << bit);
}

/**
 * A living colony living inside a logo, rendered as thick Braille dots.
 *
 * The mask can come from a text silhouette or straight from SVG paths:
 * each cell becomes a 2x4 dot matrix and grows outward from its centre.
 * Young dots are accent-coloured; mature cells fill the logo with dense
 * Braille cells. Click to replay growth from the seed.
 */
export function BrailleLifeLogo({
  mask,
  paths,
  viewBox = "0 0 100 100",
  replayKey = 0,
  accent = DEFAULT_ACCENT,
  className,
}: BrailleLifeLogoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskGrid = useMemo(() => (mask ? parseMask(mask) : null), [mask]);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const grid =
      maskGrid ??
      (paths?.length ? rasterizePaths(paths, viewBox) : null);
    if (!grid) return;

    const { cols, rows, mask: cells } = grid;
    const total = cols * rows;
    const maskCount = cells.reduce((sum, cell) => sum + cell, 0);
    if (!maskCount) return;
    const thresholds = buildGrowthThresholds(cols, rows, cells);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = cols * CELL_W;
    canvas.height = rows * CELL_H;

    let color = getComputedStyle(canvas).color || "#111";
    const theme = new MutationObserver(() => {
      color = getComputedStyle(canvas).color || color;
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    const ages = new Uint8Array(total);
    let tick = 0;

    const neighbours = (x: number, y: number) => {
      let n = 0;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (ages[ny * cols + nx]) n += 1;
      }
      return n;
    };

    const grow = () => {
      const t = Math.min(tick / GROWTH_TICKS, 1);
      const progress = t * t * (3 - 2 * t) * GROWTH_REVEAL;

      for (let i = 0; i < total; i += 1) {
        if (ages[i] && ages[i] < MAX_AGE) ages[i] += 1;
      }
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i] || ages[i] || thresholds[i] > progress) continue;
          ages[i] = 1;
        }
      }
    };

    const live = () => {
      let alive = 0;
      for (let i = 0; i < total; i += 1) {
        if (!ages[i]) continue;
        if (ages[i] < MAX_AGE) ages[i] += 1;
        alive += 1;
      }

      const density = alive / maskCount;
      const room = Math.max(0, 1 - density / MAX_DENSITY);
      const season = 0.55 + 0.45 * Math.sin(tick / SEASON_TICKS);
      const birthRate = GROWTH_RATE * room * season;
      let births = 0;

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (births >= MAX_BIRTHS_PER_TICK) return;
          const i = y * cols + x;
          if (ages[i] < MATURITY || Math.random() >= birthRate) continue;
          const start = Math.floor(Math.random() * NEIGHBOURS.length);
          for (let k = 0; k < NEIGHBOURS.length; k += 1) {
            const [dx, dy] = NEIGHBOURS[(start + k) % NEIGHBOURS.length];
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const j = ny * cols + nx;
            if (cells[j] && ages[j] === 0) {
              ages[j] = 1;
              births += 1;
              break;
            }
          }
        }
      }

      if (density < MAX_DENSITY * 0.98) return;
      let divisions = 0;
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (divisions >= MAX_DIVISIONS_PER_TICK) return;
          const i = y * cols + x;
          if (ages[i] < MATURITY || Math.random() >= DIVISION_RATE) continue;
          const start = Math.floor(Math.random() * NEIGHBOURS.length);
          for (let k = 0; k < NEIGHBOURS.length; k += 1) {
            const [dx, dy] = NEIGHBOURS[(start + k) % NEIGHBOURS.length];
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const j = ny * cols + nx;
            if (!cells[j] || ages[j] === 0) continue;
            ages[i] = 1;
            ages[j] = 1;
            divisions += 1;
            break;
          }
        }
      }
    };

    const step = () => {
      tick += 1;
      if (tick <= GROWTH_TICKS) {
        grow();
      } else {
        live();
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Whisper of the not-yet-grown mark: a single faint Braille dot.
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i] || ages[i]) continue;
          addBrailleCellPath(ctx, x * CELL_W, y * CELL_H, 0b00010001, 0.55);
        }
      }
      ctx.fill();

      // Growing edge: empty cells next to life.
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i] || ages[i]) continue;
          if (neighbours(x, y) === 0) continue;
          addBrailleCellPath(ctx, x * CELL_W, y * CELL_H, 0b00010101, 0.7);
        }
      }
      ctx.fill();

      // Young cells: accent-coloured partial Braille cells.
      ctx.fillStyle = accent;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          const age = ages[i];
          if (!age || age >= MATURITY) continue;
          const stepIndex = Math.min(age - 1, YOUNG_PATTERNS.length - 1);
          addBrailleCellPath(
            ctx,
            x * CELL_W,
            y * CELL_H,
            YOUNG_PATTERNS[stepIndex],
          );
        }
      }
      ctx.fill();

      // Mature cells: thick, dense Braille cells.
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          const age = ages[i];
          if (age < MATURITY) continue;
          addBrailleCellPath(
            ctx,
            x * CELL_W,
            y * CELL_H,
            maturePattern(x, y, tick),
          );
        }
      }
      ctx.fill();

      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (let i = 0; i < total; i += 1) {
        if (!cells[i]) continue;
        const x = i % cols;
        const y = Math.floor(i / cols);
        addBrailleCellPath(ctx, x * CELL_W, y * CELL_H, FULL_CELL);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      theme.disconnect();
      return;
    }

    let raf = 0;
    let last = 0;
    let visible = true;

    const frame = (now: number) => {
      if (visible && now - last >= STEP_MS) {
        step();
        draw();
        last = now;
      }
      raf = window.requestAnimationFrame(frame);
    };

    const intersection = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    intersection.observe(canvas);

    draw();
    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      intersection.disconnect();
      theme.disconnect();
    };
  }, [accent, maskGrid, paths, reducedMotion, replayKey, viewBox]);

  const vb = paths?.length ? parseViewBox(viewBox) : null;
  const aspectRatio = maskGrid
    ? `${maskGrid.cols * CELL_W} / ${maskGrid.rows * CELL_H}`
    : vb
      ? `${vb[2]} / ${vb[3]}`
      : undefined;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("block h-auto w-full", className)}
      style={aspectRatio ? { aspectRatio } : undefined}
    />
  );
}

export default BrailleLifeLogo;
