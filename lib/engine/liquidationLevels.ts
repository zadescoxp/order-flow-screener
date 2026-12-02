// ============================================================
// ESTIMATED LIQUIDATION LEVELS (heatmap model)
// Exchanges don't publish where open positions would be liquidated, so
// this estimates it the way public liquidation heatmaps do:
//
//   1. When open interest rises during a bar, new positions were opened
//      near that bar's typical price. The bar's taker buy share splits
//      them into longs and shorts.
//   2. Those positions are spread over common leverage tiers, and each
//      tier's liquidation price is derived from the entry.
//   3. A level stays on the map until price trades through it (the
//      positions there are liquidated), and shrinks in proportion when
//      open interest falls (positions closed elsewhere).
//
// The output is one column per bar of the notional still waiting at each
// price, ready to draw as a price × time heatmap.
// ============================================================

export interface LevelBar {
  time: number; // bar open (ms)
  high: number;
  low: number;
  close: number;
  openInterest: number; // base units at the bar's close; 0 when unknown
  volume: number; // base
  buyVolume: number; // taker buy base volume
}

export interface LeverageTier {
  leverage: number;
  weight: number; // share of new positions at this leverage
}

/** Typical retail leverage mix used by public liquidation heatmaps. */
export const LEVERAGE_TIERS: readonly LeverageTier[] = [
  { leverage: 10, weight: 0.25 },
  { leverage: 25, weight: 0.3 },
  { leverage: 50, weight: 0.25 },
  { leverage: 100, weight: 0.2 },
];

/** Maintenance margin rate for the lowest tier on major venues. */
export const MAINTENANCE_MARGIN = 0.004;

export type PositionSide = "long" | "short";

/** Isolated-margin liquidation price for an entry at `entry` with `leverage`. */
export function liquidationPrice(entry: number, leverage: number, side: PositionSide, mmr = MAINTENANCE_MARGIN): number {
  return side === "long" ? entry * (1 - 1 / leverage + mmr) : entry * (1 + 1 / leverage - mmr);
}

export interface LiquidationMap {
  times: number[]; // column times (bar opens)
  closes: number[];
  highs: number[];
  lows: number[];
  priceMin: number;
  priceMax: number;
  bins: number;
  /** Column-major: index `col * bins + bin`. Bin 0 is the lowest price. */
  long: Float32Array;
  short: Float32Array;
  /** 99th percentile of non-empty cells (long + short), for colour scaling. */
  scale: number;
}

export interface PriceRange {
  min: number;
  max: number;
}

/** Window range widened so the nearer leverage tiers around the action are visible. */
export function liquidationPriceRange(bars: readonly LevelBar[], padFraction = 0.35, minHalfWidth = 0.04): PriceRange | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bars) {
    if (b.low > 0) lo = Math.min(lo, b.low);
    if (b.high > 0) hi = Math.max(hi, b.high);
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  const last = bars[bars.length - 1].close || (lo + hi) / 2;
  const pad = Math.max((hi - lo) * padFraction, last * minHalfWidth * 0.5);
  return {
    min: Math.max(0, Math.min(lo - pad, last * (1 - minHalfWidth))),
    max: Math.max(hi + pad, last * (1 + minHalfWidth)),
  };
}

export const binOf = (price: number, range: PriceRange, bins: number): number =>
  Math.floor(((price - range.min) / (range.max - range.min)) * bins);

export const priceOfBin = (bin: number, range: PriceRange, bins: number): number =>
  range.min + ((bin + 0.5) / bins) * (range.max - range.min);

export function buildLiquidationMap(
  bars: readonly LevelBar[],
  range: PriceRange,
  bins: number,
  tiers: readonly LeverageTier[] = LEVERAGE_TIERS
): LiquidationMap {
  const cols = bars.length;
  const long = new Float32Array(cols * bins);
  const short = new Float32Array(cols * bins);
  const liveLong = new Float64Array(bins);
  const liveShort = new Float64Array(bins);
  const span = range.max - range.min;
  let prevOi = 0;

  for (let c = 0; c < cols; c++) {
    const bar = bars[c];

    // 1. Price trading through a level liquidates whatever waits there.
    if (span > 0 && bar.low > 0 && bar.high > 0) {
      const lowBin = Math.max(0, binOf(bar.low, range, bins));
      for (let b = lowBin; b < bins; b++) liveLong[b] = 0; // longs liquidate below entry
      const highBin = Math.min(bins - 1, binOf(bar.high, range, bins));
      for (let b = 0; b <= highBin; b++) liveShort[b] = 0; // shorts liquidate above entry
    }

    // 2. Open interest change: new positions add levels, closes shrink them.
    const oi = bar.openInterest;
    if (oi > 0 && prevOi > 0) {
      const delta = oi - prevOi;
      if (delta > 0) {
        const entry = (bar.high + bar.low + bar.close) / 3;
        const notional = delta * entry;
        const buyShare = bar.volume > 0 ? Math.min(1, Math.max(0, bar.buyVolume / bar.volume)) : 0.5;
        for (const tier of tiers) {
          const lb = binOf(liquidationPrice(entry, tier.leverage, "long"), range, bins);
          const sb = binOf(liquidationPrice(entry, tier.leverage, "short"), range, bins);
          if (lb >= 0 && lb < bins) liveLong[lb] += notional * buyShare * tier.weight;
          if (sb >= 0 && sb < bins) liveShort[sb] += notional * (1 - buyShare) * tier.weight;
        }
      } else if (delta < 0) {
        const keep = oi / prevOi;
        for (let b = 0; b < bins; b++) {
          liveLong[b] *= keep;
          liveShort[b] *= keep;
        }
      }
    }
    if (oi > 0) prevOi = oi;

    const offset = c * bins;
    for (let b = 0; b < bins; b++) {
      long[offset + b] = liveLong[b];
      short[offset + b] = liveShort[b];
    }
  }

  return {
    times: bars.map((b) => b.time),
    closes: bars.map((b) => b.close),
    highs: bars.map((b) => b.high),
    lows: bars.map((b) => b.low),
    priceMin: range.min,
    priceMax: range.max,
    bins,
    long,
    short,
    scale: cellPercentile(long, short, 0.99),
  };
}

function cellPercentile(long: Float32Array, short: Float32Array, q: number): number {
  const values: number[] = [];
  for (let i = 0; i < long.length; i++) {
    const v = long[i] + short[i];
    if (v > 0) values.push(v);
  }
  if (!values.length) return 0;
  values.sort((a, b) => a - b);
  return values[Math.min(values.length - 1, Math.floor(values.length * q))];
}

export interface LevelCluster {
  price: number;
  notional: number;
  side: PositionSide;
}

export interface ClusterSummary {
  /** Biggest short cluster above price (forced buys if price rises into it). */
  above: LevelCluster | null;
  /** Biggest long cluster below price (forced sells if price falls into it). */
  below: LevelCluster | null;
  longTotal: number;
  shortTotal: number;
}

/**
 * Strongest waiting clusters on each side of `price` in the last column.
 * Neighbouring bins are pooled (`window` each side) so a band reads as one level.
 */
export function summarizeClusters(map: LiquidationMap, price: number, window = 2): ClusterSummary {
  const cols = map.times.length;
  const empty: ClusterSummary = { above: null, below: null, longTotal: 0, shortTotal: 0 };
  if (!cols || !(price > 0)) return empty;
  const range = { min: map.priceMin, max: map.priceMax };
  const offset = (cols - 1) * map.bins;
  const pooled = (arr: Float32Array, bin: number) => {
    let sum = 0;
    for (let b = Math.max(0, bin - window); b <= Math.min(map.bins - 1, bin + window); b++) sum += arr[offset + b];
    return sum;
  };
  let above: LevelCluster | null = null;
  let below: LevelCluster | null = null;
  let longTotal = 0;
  let shortTotal = 0;
  for (let b = 0; b < map.bins; b++) {
    longTotal += map.long[offset + b];
    shortTotal += map.short[offset + b];
    const binPrice = priceOfBin(b, range, map.bins);
    if (binPrice > price && map.short[offset + b] > 0) {
      const notional = pooled(map.short, b);
      if (!above || notional > above.notional) above = { price: binPrice, notional, side: "short" };
    } else if (binPrice < price && map.long[offset + b] > 0) {
      const notional = pooled(map.long, b);
      if (!below || notional > below.notional) below = { price: binPrice, notional, side: "long" };
    }
  }
  return { above, below, longTotal, shortTotal };
}

// ─── Binance history parsing ─────────────────────────────────────

/** Binance kline rows → bars with taker buy volume (open interest filled later). */
export function parseLevelKlines(rows: unknown[][]): LevelBar[] {
  return rows
    .map((r) => ({
      time: Number(r[0]),
      high: Number(r[2]),
      low: Number(r[3]),
      close: Number(r[4]),
      volume: Number(r[5]),
      buyVolume: Number(r[9]),
      openInterest: 0,
    }))
    .filter((b) => Number.isFinite(b.time) && b.high > 0 && b.low > 0 && b.close > 0 && Number.isFinite(b.buyVolume));
}

/**
 * Attach Binance `openInterestHist` samples to bars. A sample stamped at a
 * period boundary is the open interest at the close of the bar that ends
 * there; bars with no sample carry the previous value.
 */
export function attachOpenInterest(
  bars: LevelBar[],
  history: readonly { timestamp: number; sumOpenInterest: string | number }[],
  periodMs: number
): LevelBar[] {
  const byClose = new Map<number, number>();
  for (const h of history) {
    const oi = Number(h.sumOpenInterest);
    if (Number.isFinite(oi) && oi > 0) byClose.set(Number(h.timestamp), oi);
  }
  let last = 0;
  return bars.map((bar) => {
    const oi = byClose.get(bar.time + periodMs) ?? byClose.get(bar.time) ?? last;
    last = oi;
    return { ...bar, openInterest: oi };
  });
}
