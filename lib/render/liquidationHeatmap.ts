// ============================================================
// LIQUIDATION HEATMAP RENDERER
// Paints a LiquidationMap into an offscreen canvas with one pixel per
// (bar, price bin); the panel stretches it over the plot. The ramp runs
// from a faint violet through teal to a hot yellow, the convention traders
// know from public liquidation heatmaps, so the brightest bands read as
// the largest estimated clusters.
// ============================================================

import type { LiquidationMap } from "@/lib/engine/liquidationLevels";

type Stop = [t: number, r: number, g: number, b: number, a: number];

const STOPS: Stop[] = [
  [0.0, 38, 12, 66, 0],
  [0.08, 52, 18, 96, 0.45],
  [0.3, 58, 64, 150, 0.7],
  [0.5, 34, 140, 152, 0.82],
  [0.72, 96, 196, 92, 0.92],
  [1.0, 250, 228, 48, 1],
];

let lut: Uint32Array | null = null;

function colourLut(): Uint32Array {
  if (lut) return lut;
  lut = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 1;
    while (k < STOPS.length - 1 && STOPS[k][0] < t) k++;
    const [t0, r0, g0, b0, a0] = STOPS[k - 1];
    const [t1, r1, g1, b1, a1] = STOPS[k];
    const f = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
    const r = Math.round(r0 + (r1 - r0) * f);
    const g = Math.round(g0 + (g1 - g0) * f);
    const b = Math.round(b0 + (b1 - b0) * f);
    const a = Math.round((a0 + (a1 - a0) * f) * 255);
    lut[i] = (a << 24) | (b << 16) | (g << 8) | r; // little-endian RGBA
  }
  return lut;
}

/** CSS colour for intensity `t` (0..1), for legends. */
export function heatColour(t: number): string {
  const v = colourLut()[Math.max(0, Math.min(255, Math.round(t * 255)))];
  return `rgba(${v & 255}, ${(v >>> 8) & 255}, ${(v >>> 16) & 255}, ${(((v >>> 24) & 255) / 255).toFixed(2)})`;
}

/** Gamma below 1 lifts mid-sized clusters so they don't vanish next to the largest. */
const GAMMA = 0.6;

/**
 * Paint the map into `target` (resized to cols × bins). Row 0 is the highest
 * price. Returns false when there is nothing to paint.
 */
export function paintLiquidationMap(map: LiquidationMap, target: HTMLCanvasElement | OffscreenCanvas): boolean {
  const cols = map.times.length;
  const { bins } = map;
  if (!cols || !bins || !(map.scale > 0)) return false;
  if (target.width !== cols) target.width = cols;
  if (target.height !== bins) target.height = bins;
  const ctx = target.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return false;
  const image = ctx.createImageData(cols, bins);
  const pixels = new Uint32Array(image.data.buffer);
  const colours = colourLut();
  const inv = 1 / map.scale;
  for (let c = 0; c < cols; c++) {
    const offset = c * bins;
    for (let b = 0; b < bins; b++) {
      const v = map.long[offset + b] + map.short[offset + b];
      if (v <= 0) continue;
      const t = Math.min(1, Math.pow(v * inv, GAMMA));
      pixels[(bins - 1 - b) * cols + c] = colours[Math.round(t * 255)];
    }
  }
  ctx.putImageData(image, 0, 0);
  return true;
}
