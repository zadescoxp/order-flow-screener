// ============================================================
// SPOT vs PERP CUMULATIVE DELTA
// Splits aggressive flow by market: the same coin's spot books and
// perpetual books, summed across every venue that trades it. Deltas are in
// quote notional (USD) so a spot BTC and a perp BTC contract weigh the same.
//
// Who leads matters: spot-led rallies are usually real demand, while
// perp-led moves are leverage that can unwind quickly.
// ============================================================

import type { MarketType, TradeSide } from "@/lib/types/market";

export interface SpotPerpBar {
  time: number; // bucket open (ms)
  spotDelta: number; // aggressive buy − sell, quote notional
  perpDelta: number;
  spotVolume: number;
  perpVolume: number;
  price: number; // last perp print in the bucket, else the last spot print
}

/** A bar with the running sums since the tracker started. */
export interface SpotPerpPoint extends SpotPerpBar {
  spotCvd: number;
  perpCvd: number;
}

export interface SpotPerpTrade {
  timestamp: number;
  price: number;
  quoteVolume: number;
  side: TradeSide;
  marketType: MarketType;
}

const BAR_MS = 1000;
/** Late prints are placed in their own second if it is this recent. */
const LATE_BARS = 30;
export const SPOT_PERP_MAX_BARS = 6 * 60 * 60; // six hours of 1-second bars

export class SpotPerpCvd {
  private bars: SpotPerpBar[] = [];
  private perpPriced = new WeakSet<SpotPerpBar>();

  constructor(private readonly maxBars = SPOT_PERP_MAX_BARS) {}

  get size(): number {
    return this.bars.length;
  }

  reset(): void {
    this.bars = [];
    this.perpPriced = new WeakSet();
  }

  add(trade: SpotPerpTrade): void {
    if (trade.marketType === "forex" || !(trade.quoteVolume > 0) || !(trade.price > 0)) return;
    const time = Math.floor(trade.timestamp / BAR_MS) * BAR_MS;
    const bar = this.barAt(time);
    if (!bar) return;
    const signed = trade.side === "buy" ? trade.quoteVolume : -trade.quoteVolume;
    if (trade.marketType === "spot") {
      bar.spotDelta += signed;
      bar.spotVolume += trade.quoteVolume;
      // Perp prints set the price line; spot only fills in when no perp traded.
      if (!this.perpPriced.has(bar)) bar.price = trade.price;
    } else {
      bar.perpDelta += signed;
      bar.perpVolume += trade.quoteVolume;
      bar.price = trade.price;
      this.perpPriced.add(bar);
    }
  }

  private barAt(time: number): SpotPerpBar | null {
    const last = this.bars[this.bars.length - 1];
    if (!last || time > last.time) {
      const bar: SpotPerpBar = { time, spotDelta: 0, perpDelta: 0, spotVolume: 0, perpVolume: 0, price: last?.price ?? 0 };
      this.bars.push(bar);
      if (this.bars.length > this.maxBars) this.bars.splice(0, this.bars.length - this.maxBars);
      return bar;
    }
    // A late print: find its second among the recent bars, or create it in place.
    for (let i = this.bars.length - 1, seen = 0; i >= 0 && seen < LATE_BARS; i--, seen++) {
      const bar = this.bars[i];
      if (bar.time === time) return bar;
      if (bar.time < time) {
        const inserted: SpotPerpBar = { time, spotDelta: 0, perpDelta: 0, spotVolume: 0, perpVolume: 0, price: bar.price };
        this.bars.splice(i + 1, 0, inserted);
        return inserted;
      }
    }
    return null; // too old to place
  }

  /** Bars resampled to `seconds`, with running CVDs. */
  points(seconds = 1): SpotPerpPoint[] {
    return resampleSpotPerp(this.bars, seconds);
  }
}

/** Group 1-second bars into `seconds` buckets and add the running sums. */
export function resampleSpotPerp(bars: readonly SpotPerpBar[], seconds: number): SpotPerpPoint[] {
  const size = Math.max(1, seconds) * BAR_MS;
  const out: SpotPerpPoint[] = [];
  let spotCvd = 0;
  let perpCvd = 0;
  for (const bar of bars) {
    spotCvd += bar.spotDelta;
    perpCvd += bar.perpDelta;
    const time = Math.floor(bar.time / size) * size;
    const last = out[out.length - 1];
    if (last && last.time === time) {
      last.spotDelta += bar.spotDelta;
      last.perpDelta += bar.perpDelta;
      last.spotVolume += bar.spotVolume;
      last.perpVolume += bar.perpVolume;
      if (bar.price > 0) last.price = bar.price;
      last.spotCvd = spotCvd;
      last.perpCvd = perpCvd;
    } else {
      out.push({ ...bar, time, spotCvd, perpCvd });
    }
  }
  return out;
}

export type FlowLeader = "spot" | "perp" | "balanced" | "none";
export type FlowAgreement = "aligned" | "diverging" | "flat";

export interface SpotPerpSummary {
  spotDelta: number;
  perpDelta: number;
  spotVolume: number;
  perpVolume: number;
  /** Spot's share of all aggressive volume in the window (0..1), or null with no volume. */
  spotShare: number | null;
  leader: FlowLeader;
  agreement: FlowAgreement;
}

/** One market "leads" when its net delta is at least this many × the other's. */
const LEAD_RATIO = 1.5;

/** Net flow per market over the last `windowMs` of bars, and which market drove it. */
export function summarizeSpotPerp(points: readonly SpotPerpBar[], windowMs: number): SpotPerpSummary {
  const end = points[points.length - 1]?.time ?? 0;
  let spotDelta = 0;
  let perpDelta = 0;
  let spotVolume = 0;
  let perpVolume = 0;
  for (let i = points.length - 1; i >= 0 && points[i].time > end - windowMs; i--) {
    spotDelta += points[i].spotDelta;
    perpDelta += points[i].perpDelta;
    spotVolume += points[i].spotVolume;
    perpVolume += points[i].perpVolume;
  }
  const total = spotVolume + perpVolume;
  const spotAbs = Math.abs(spotDelta);
  const perpAbs = Math.abs(perpDelta);
  let leader: FlowLeader = "none";
  if (spotAbs > 0 || perpAbs > 0) {
    if (spotAbs >= perpAbs * LEAD_RATIO) leader = "spot";
    else if (perpAbs >= spotAbs * LEAD_RATIO) leader = "perp";
    else leader = "balanced";
  }
  // Ignore a side whose net flow is noise next to the other's.
  const floor = Math.max(spotAbs, perpAbs) * 0.1;
  let agreement: FlowAgreement = "flat";
  if (spotAbs > floor && perpAbs > floor) agreement = Math.sign(spotDelta) === Math.sign(perpDelta) ? "aligned" : "diverging";
  else if (spotAbs > 0 || perpAbs > 0) agreement = "aligned";
  return { spotDelta, perpDelta, spotVolume, perpVolume, spotShare: total > 0 ? spotVolume / total : null, leader, agreement };
}
