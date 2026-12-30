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
  /** Pointer-driven ripple/wave distortion of the dot field. */
  interactive?: boolean;
  /** Slow idle waves that keep the mark alive without interaction. */
  ambient?: boolean;
  /** Emit a single wave from the centre when the mark first appears. */
  waveOnMount?: boolean;
  /** Simulation tick duration in ms; lower values speed up growth. */
  stepMs?: number;
  className?: string;
}

type Wave = {
  x: number;
  y: number;
  start: number;
  strength: number;
  speed: number;
  band: number;
  life: number;
};

type Grid = {
  cols: number;
  rows: number;
  mask: Uint8Array;
};

const DEFAULT_ACCENT = "#F17735";

// Each grid cell holds one Braille character: 2 columns x 4 rows of thick dots.
const CELL_W = 8;
const CELL_H = 14;
const MAX_COLS = 320;
const STEP_MS = 150;

const GROWTH_TICKS = 28;
const GROWTH_REVEAL = 1;

const MATURITY = 7;
const MAX_DENSITY = 0.95;
const GROWTH_RATE = 0.06;
const MAX_BIRTHS_PER_TICK = 24;
const SEASON_TICKS = 30;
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

  // Size the scratch canvas to the viewBox before hit-testing. A default
  // 300x150 canvas clips isPointInPath to its bounds and would drop the
  // right/bottom parts of a wide logo like 1200x300.
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(vx + vw));
  canvas.height = Math.max(1, Math.ceil(vy + vh));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let compiled: Path2D[];
  try {
    compiled = paths.map((d) => new Path2D(d));
  } catch {
    return null;
  }

  const mask = new Uint8Array(cols * rows);
  const samples = [0.25, 0.75];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      let on = 0;
      outer: for (const oy of samples) {
        for (const ox of samples) {
          const px = vx + ((x + ox) / cols) * vw;
          const py = vy + ((y + oy) / rows) * vh;
          for (const path of compiled) {
            if (ctx.isPointInPath(path, px, py)) {
              on = 1;
              break outer;
            }
          }
        }
      }
      mask[y * cols + x] = on;
    }
  }
  // Keep the full viewBox framing (do not trim) so the whole mark stays
  // visible and its aspect ratio matches the SVG layout.
  return { cols, rows, mask };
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
  ox = 0,
  oy = 0,
) {
  const subW = CELL_W / 2;
  const subH = CELL_H / 4;
  const radius = Math.min(subW, subH) * 0.42 * radiusScale;
  for (let bit = 0; bit < 8; bit += 1) {
    if (!(pattern & (1 << bit))) continue;
    const [dx, dy] = dotPosition(bit);
    const cx = x + (dx + 0.5) * subW + ox;
    const cy = y + (dy + 0.5) * subH + oy;
    ctx.moveTo(cx + radius, cy);
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  }
}

/**
 * A living colony living inside a logo, rendered as thick Braille dots.
 *
 * The mask can come from a text silhouette or straight from SVG paths:
 * each cell becomes a 2x4 dot matrix and grows outward from its centre.
 * Young dots are accent-coloured; mature cells form a stable, detailed
 * Braille field that softly ripples on hover, click, and on idle.
 */
export function BrailleLifeLogo({
  mask,
  paths,
  viewBox = "0 0 100 100",
  replayKey = 0,
  accent = DEFAULT_ACCENT,
  interactive = false,
  ambient = false,
  waveOnMount = false,
  stepMs = STEP_MS,
  className,
}: BrailleLifeLogoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wavesRef = useRef<Wave[]>([]);
  const introWaveDoneRef = useRef(false);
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

      // Deliberately no cell division/death cycle: once filled, the mark
      // stays stable and only moves with the soft wave layer.
    };

    const step = () => {
      tick += 1;
      if (tick <= GROWTH_TICKS) {
        grow();
      } else {
        live();
      }
    };

    const waveAt = (cx: number, cy: number, now: number) => {
      let ox = 0;
      let oy = 0;
      let amount = 0;
      const waves = wavesRef.current;
      for (let wi = 0; wi < waves.length; wi += 1) {
        const w = waves[wi];
        const age = (now - w.start) / 1000;
        if (age < 0 || age > w.life) continue;
        const dx = cx - w.x;
        const dy = cy - w.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const radius = age * w.speed;
        const delta = dist - radius;
        if (delta > w.band || delta < -w.band) continue;
        const fall = 1 - Math.abs(delta) / w.band;
        const env = fall * fall * (3 - 2 * fall);
        const fade = 1 - age / w.life;
        const energy = env * fade * w.strength;
        const osc =
          Math.cos((delta / w.band) * Math.PI * 1.5) +
          Math.sin((delta / w.band) * Math.PI * 4) * 0.22;
        const swirl = Math.sin((delta / w.band) * Math.PI) * 0.16;
        const magnitude = energy * osc * 11;
        if (dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          ox += nx * magnitude - ny * energy * swirl * 11;
          oy += ny * magnitude + nx * energy * swirl * 11;
        }
        if (energy > amount) amount = energy;
      }
      return { ox, oy, amount };
    };

    const renderBase = (target: CanvasRenderingContext2D) => {
      target.clearRect(0, 0, canvas.width, canvas.height);

      // Whisper of the not-yet-grown mark: a single faint Braille dot.
      target.fillStyle = color;
      target.globalAlpha = 0.14;
      target.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i] || ages[i]) continue;
          addBrailleCellPath(target, x * CELL_W, y * CELL_H, 0b00010001, 0.55);
        }
      }
      target.fill();

      // Growing edge: empty cells next to life.
      target.fillStyle = accent;
      target.globalAlpha = 0.6;
      target.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i] || ages[i]) continue;
          if (neighbours(x, y) === 0) continue;
          addBrailleCellPath(target, x * CELL_W, y * CELL_H, 0b00010101, 0.7);
        }
      }
      target.fill();

      // Young cells: accent-coloured partial Braille cells.
      target.fillStyle = accent;
      target.globalAlpha = 1;
      target.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          const age = ages[i];
          if (!age || age >= MATURITY) continue;
          const stepIndex = Math.min(age - 1, YOUNG_PATTERNS.length - 1);
          addBrailleCellPath(
            target,
            x * CELL_W,
            y * CELL_H,
            YOUNG_PATTERNS[stepIndex],
          );
        }
      }
      target.fill();

      // Mature cells: stable, dense Braille cells.
      target.fillStyle = color;
      target.globalAlpha = 0.92;
      target.beginPath();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (ages[i] < MATURITY) continue;
          addBrailleCellPath(target, x * CELL_W, y * CELL_H, FULL_CELL);
        }
      }
      target.fill();
      target.globalAlpha = 1;
    };

    if (reducedMotion) {
      wavesRef.current = [];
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

    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = canvas.width;
    baseCanvas.height = canvas.height;
    const baseCtx = baseCanvas.getContext("2d");
    if (!baseCtx) {
      theme.disconnect();
      return;
    }

    const composite = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(baseCanvas, 0, 0);
      if (wavesRef.current.length === 0) return;

      // Only cells touched by a wavefront are redrawn over the cached
      // base layer, keeping ripples smooth at high grid detail.
      const active: number[] = [];
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (!cells[i]) continue;
          const wa = waveAt(
            x * CELL_W + CELL_W / 2,
            y * CELL_H + CELL_H / 2,
            now,
          );
          if (
            wa.amount > 0.01 ||
            Math.abs(wa.ox) > 0.05 ||
            Math.abs(wa.oy) > 0.05
          ) {
            active.push(i);
          }
        }
      }
      if (active.length === 0) return;

      for (let a = 0; a < active.length; a += 1) {
        const i = active[a];
        const x = i % cols;
        const y = Math.floor(i / cols);
        ctx.clearRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
      }

      const drawGroup = (
        patternFor: (
          x: number,
          y: number,
          age: number,
          amount: number,
        ) => number | null,
        radiusFor: (amount: number) => number,
        fill: string,
        alpha: number,
      ) => {
        ctx.fillStyle = fill;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        let drew = false;
        for (let a = 0; a < active.length; a += 1) {
          const i = active[a];
          const x = i % cols;
          const y = Math.floor(i / cols);
          const age = ages[i];
          const wa = waveAt(
            x * CELL_W + CELL_W / 2,
            y * CELL_H + CELL_H / 2,
            now,
          );
          const pattern = patternFor(x, y, age, wa.amount);
          if (pattern === null) continue;
          addBrailleCellPath(
            ctx,
            x * CELL_W,
            y * CELL_H,
            pattern,
            radiusFor(wa.amount),
            wa.ox,
            wa.oy,
          );
          drew = true;
        }
        if (drew) ctx.fill();
      };

      drawGroup(
        (_x, _y, age) => (age === 0 ? 0b00010001 : null),
        () => 0.55,
        color,
        0.14,
      );
      drawGroup(
        (x, y, age) =>
          age === 0 && neighbours(x, y) > 0 ? 0b00010101 : null,
        () => 0.7,
        accent,
        0.6,
      );
      drawGroup(
        (_x, _y, age) =>
          age > 0 && age < MATURITY
            ? YOUNG_PATTERNS[Math.min(age - 1, YOUNG_PATTERNS.length - 1)]
            : null,
        (amount) => 1 + amount * 0.25,
        accent,
        1,
      );
      drawGroup(
        (_x, _y, age) => (age >= MATURITY ? FULL_CELL : null),
        (amount) => 1 + Math.min(0.34, amount * 0.3),
        color,
        0.92,
      );
      drawGroup(
        (_x, _y, age, amount) =>
          age >= MATURITY && amount > 0.14 ? FULL_CELL : null,
        (amount) => 1 + Math.min(0.34, amount * 0.3),
        accent,
        0.42,
      );
      ctx.globalAlpha = 1;
    };

    let hoverActive = false;
    let hoverX = 0;
    let hoverY = 0;
    let lastHoverWave = 0;
    let nextAmbientWave = performance.now() + 1600;

    const spawnWave = (
      x: number,
      y: number,
      kind: "hover" | "click" | "ambient",
    ) => {
      const width = Math.max(1, canvas.width);
      const wave: Wave =
        kind === "click"
          ? {
              x,
              y,
              start: performance.now(),
              strength: 1.15,
              speed: width * 0.85,
              band: width * 0.042,
              life: 1.35,
            }
          : kind === "ambient"
            ? {
                x,
                y,
                start: performance.now(),
                strength: 0.3,
                speed: width * 0.4,
                band: width * 0.03,
                life: 1.9,
              }
            : {
                x,
                y,
                start: performance.now(),
                strength: 0.45,
                speed: width * 0.58,
                band: width * 0.033,
                life: 1.15,
              };
      wavesRef.current.push(wave);
      if (wavesRef.current.length > 9) wavesRef.current.shift();
    };

    const toCanvasPoint = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = rect.width > 0 ? canvas.width / rect.width : 1;
      const sy = rect.height > 0 ? canvas.height / rect.height : 1;
      return {
        x: (event.clientX - rect.left) * sx,
        y: (event.clientY - rect.top) * sy,
      };
    };

    const removeListeners: Array<() => void> = [];
    if (interactive) {
      const onEnter = (event: PointerEvent) => {
        const p = toCanvasPoint(event);
        hoverActive = true;
        hoverX = p.x;
        hoverY = p.y;
        lastHoverWave = performance.now();
        spawnWave(p.x, p.y, "hover");
      };
      const onMove = (event: PointerEvent) => {
        const p = toCanvasPoint(event);
        const moved = Math.hypot(p.x - hoverX, p.y - hoverY);
        hoverActive = true;
        hoverX = p.x;
        hoverY = p.y;
        const now = performance.now();
        if (moved > canvas.width * 0.015 && now - lastHoverWave > 170) {
          lastHoverWave = now;
          spawnWave(p.x, p.y, "hover");
        }
      };
      const onLeave = () => {
        hoverActive = false;
      };
      const onDown = (event: PointerEvent) => {
        const p = toCanvasPoint(event);
        lastHoverWave = performance.now();
        spawnWave(p.x, p.y, "click");
      };
      canvas.addEventListener("pointerenter", onEnter);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerleave", onLeave);
      canvas.addEventListener("pointerdown", onDown);
      removeListeners.push(() => {
        canvas.removeEventListener("pointerenter", onEnter);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerleave", onLeave);
        canvas.removeEventListener("pointerdown", onDown);
      });
    }

    let raf = 0;
    let lastSim = 0;
    let needsDraw = true;
    let hadWaves = false;
    let visible = true;

    const frame = (now: number) => {
      if (visible) {
        let stepped = false;
        if (now - lastSim >= stepMs) {
          step();
          renderBase(baseCtx);
          lastSim = now;
          stepped = true;
        }
        wavesRef.current = wavesRef.current.filter(
          (w) => now - w.start < w.life * 1000,
        );
        if (ambient && !hoverActive && now >= nextAmbientWave) {
          nextAmbientWave = now + 2600 + Math.random() * 1400;
          spawnWave(
            canvas.width * (0.14 + Math.random() * 0.72),
            canvas.height * (0.16 + Math.random() * 0.68),
            "ambient",
          );
        }
        if (interactive && hoverActive && now - lastHoverWave > 620) {
          lastHoverWave = now;
          spawnWave(hoverX, hoverY, "hover");
        }
        const hasWaves = wavesRef.current.length > 0;
        if (stepped || needsDraw || hasWaves || (hadWaves && !hasWaves)) {
          composite(now);
          needsDraw = false;
        }
        hadWaves = hasWaves;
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

    renderBase(baseCtx);
    if (waveOnMount && !introWaveDoneRef.current) {
      introWaveDoneRef.current = true;
      spawnWave(canvas.width / 2, canvas.height / 2, "click");
    }
    composite(performance.now());
    needsDraw = false;
    raf = window.requestAnimationFrame(frame);

    return () => {
      for (const remove of removeListeners) remove();
      window.cancelAnimationFrame(raf);
      intersection.disconnect();
      theme.disconnect();
    };
  }, [
    accent,
    ambient,
    interactive,
    maskGrid,
    paths,
    reducedMotion,
    replayKey,
    stepMs,
    viewBox,
    waveOnMount,
  ]);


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
