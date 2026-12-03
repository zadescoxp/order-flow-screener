// ============================================================
// US STOCK PERPETUALS
// Stocks use their own symbol namespace, "TSLA.US", so they never collide
// with a crypto BASEUSDT (QNT and STX are both a coin and a stock) and every
// crypto lookup (assetFor, baseOf) ignores them. They are still ordinary
// perpetuals (marketType "perpetual"), so open interest, funding,
// liquidations and every perp panel work unchanged. Only the adapter
// factory turns "TSLA.US" into a venue's own contract symbol.
// ============================================================

import type { Venue } from "@/lib/types/market";
import { STOCK_LISTINGS, type StockKind, type StockListing } from "./stockListings";

export type { StockKind, StockListing };

export const STOCK_SUFFIX = ".US";
export const DEFAULT_STOCK_SYMBOL = "NVDA.US";

const BY_TICKER = new Map(STOCK_LISTINGS.map((s) => [s.ticker, s]));

export const stockSymbol = (ticker: string): string => `${ticker.toUpperCase()}${STOCK_SUFFIX}`;

/** True for the stock namespace ("TSLA.US"), whether or not it is listed. */
export function isStockSymbol(symbol: string): boolean {
  return symbol.toUpperCase().endsWith(STOCK_SUFFIX);
}

/** "TSLA.US" → "TSLA". */
export function stockTicker(symbol: string): string {
  return symbol.toUpperCase().slice(0, -STOCK_SUFFIX.length);
}

export function stockFor(symbol: string): StockListing | undefined {
  return isStockSymbol(symbol) ? BY_TICKER.get(stockTicker(symbol)) : undefined;
}

/** Venues with a live perpetual for this stock, in the app's venue order. */
export function stockVenues(symbol: string): readonly Venue[] {
  const stock = stockFor(symbol);
  return stock ? (Object.keys(stock.venues) as Venue[]) : [];
}

/** The venue's own contract symbol ("TSLAUSDT", "AMDSTOCKUSDT", "xyz:TSLA"). */
export function stockNativeSymbol(venue: Venue, symbol: string): string | undefined {
  return stockFor(symbol)?.venues[venue];
}

export const STOCK_SYMBOLS: readonly string[] = STOCK_LISTINGS.map((s) => stockSymbol(s.ticker));

export const STOCK_GROUP_LABEL: Record<StockKind, string> = {
  stock: "Stocks",
  etf: "ETFs",
  "leveraged-etf": "Leveraged ETFs",
  "pre-ipo": "Pre-IPO",
};

/** "TSLA.US" → "TSLA"; any other symbol unchanged. For labels, file names and alerts. */
export function displaySymbol(symbol: string): string {
  return isStockSymbol(symbol) ? stockTicker(symbol) : symbol;
}

// ─── US cash-market session ──────────────────────────────────────
// Stock perpetuals trade around the clock, but liquidity and the index
// price follow the US cash session, so the terminal shows where it is.

export type UsSessionPhase = "pre" | "regular" | "after" | "overnight" | "closed";

export interface UsSession {
  phase: UsSessionPhase;
  label: string;
  /** Why the market is shut, when phase is "closed". */
  reason?: "weekend" | "holiday";
  /** When the phase next changes (ms). */
  nextChange: number;
  earlyClose: boolean;
}

// NYSE full closures and 1:00 p.m. early closes (ICE / NYSE calendar for 2026–2028).
export const NYSE_HOLIDAYS: ReadonlySet<string> = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19", "2028-07-04", "2028-09-04", "2028-11-23", "2028-12-25",
]);
export const NYSE_EARLY_CLOSES: ReadonlySet<string> = new Set(["2026-11-27", "2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]);

const ET = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
});

interface EtClock { date: string; weekday: number; minutes: number }
const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function etClock(ms: number): EtClock {
  const parts = Object.fromEntries(ET.formatToParts(ms).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS[parts.weekday] ?? 0,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

const isTradingDay = (c: EtClock) => c.weekday >= 1 && c.weekday <= 5 && !NYSE_HOLIDAYS.has(c.date);

function phaseAt(ms: number): Omit<UsSession, "nextChange" | "label"> {
  const c = etClock(ms);
  const early = NYSE_EARLY_CLOSES.has(c.date);
  if (isTradingDay(c)) {
    const close = early ? 13 * 60 : 16 * 60;
    const afterEnd = early ? 17 * 60 : 20 * 60;
    if (c.minutes < 4 * 60) return overnightOrClosed(ms, c);
    if (c.minutes < 9 * 60 + 30) return { phase: "pre", earlyClose: early };
    if (c.minutes < close) return { phase: "regular", earlyClose: early };
    if (c.minutes < afterEnd) return { phase: "after", earlyClose: early };
  } else if (c.minutes >= 4 * 60 && c.minutes < 20 * 60) {
    return { phase: "closed", reason: c.weekday === 0 || c.weekday === 6 ? "weekend" : "holiday", earlyClose: false };
  }
  return overnightOrClosed(ms, c);
}

/**
 * The gap between sessions is "overnight" when a trading day follows it
 * (Sunday night into Monday included) and "closed" when it runs into a
 * weekend or holiday.
 */
function overnightOrClosed(ms: number, c: EtClock): Omit<UsSession, "nextChange" | "label"> {
  // Before 04:00 the next session is today's; after the evening close it is tomorrow's.
  const next = c.minutes < 4 * 60 ? c : etClock(ms + 12 * 3_600_000);
  if (isTradingDay(next)) return { phase: "overnight", earlyClose: false };
  return { phase: "closed", reason: next.weekday === 0 || next.weekday === 6 ? "weekend" : "holiday", earlyClose: false };
}

const LABEL: Record<UsSessionPhase, string> = {
  pre: "Pre-market",
  regular: "Regular hours",
  after: "After-hours",
  overnight: "Overnight",
  closed: "Closed",
};

const HALF_HOUR = 30 * 60_000;

/** US cash-market phase at `now`, and when it next changes. */
export function usMarketSession(now: number = Date.now()): UsSession {
  const current = phaseAt(now);
  // Every boundary (04:00, 09:30, 13:00, 16:00, 17:00, 20:00 ET) sits on a
  // half hour, and the ET offset is whole hours, so half-hour steps find it.
  let t = Math.floor(now / HALF_HOUR) * HALF_HOUR + HALF_HOUR;
  const limit = now + 5 * 24 * 3_600_000;
  while (t < limit) {
    const p = phaseAt(t);
    if (p.phase !== current.phase || p.reason !== current.reason) break;
    t += HALF_HOUR;
  }
  return { ...current, label: LABEL[current.phase], nextChange: t };
}

/** The ET calendar date of `ms`, as that date's UTC midnight (a day key like utcDay). */
export function usTradingDate(ms: number): number {
  const { date } = etClock(ms);
  return Date.parse(`${date}T00:00:00Z`);
}

/**
 * Day key for a bar inside the US regular session (09:30 to 16:00 ET, or to
 * 13:00 on an early close), null outside it. Prior-day levels for stocks are
 * built from the cash session, the levels stock traders watch.
 */
export function usRegularSessionDay(ms: number): number | null {
  const c = etClock(ms);
  if (!isTradingDay(c)) return null;
  const close = NYSE_EARLY_CLOSES.has(c.date) ? 13 * 60 : 16 * 60;
  return c.minutes >= 9 * 60 + 30 && c.minutes < close ? Date.parse(`${c.date}T00:00:00Z`) : null;
}
