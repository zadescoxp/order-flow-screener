import { createAdapter } from "@/lib/adapters/exchanges";
import { hyperliquidCoin } from "@/lib/adapters/hyperliquid";
import { venuesForSelection, venueSupports } from "@/lib/adapters/capabilities";
import { assetFor, venuesWithData } from "@/lib/config/instruments";
import { existsSync, readdirSync } from "fs";
import { join } from "path";
import { STOCK_LISTINGS } from "@/lib/config/stockListings";
import { STOCK_LOGOS } from "@/lib/config/stockLogos";
import {
  displaySymbol,
  isStockSymbol,
  stockFor,
  stockNativeSymbol,
  stockSymbol,
  stockVenues,
  usMarketSession,
  usRegularSessionDay,
  usTradingDate,
} from "@/lib/config/stocks";
import { exportFilename } from "@/lib/export/csv";
import { dayLevels, type Kline } from "@/lib/engine/priorSessions";
import type { Venue } from "@/lib/types/market";
import { createTerminalStore } from "@/lib/store/terminalStore";

/** A New York wall-clock time as epoch ms (offset given explicitly: -05:00 EST, -04:00 EDT). */
const ny = (iso: string) => Date.parse(iso);

describe("US stock perp catalog", () => {
  const NATIVE: Partial<Record<Venue, RegExp>> = {
    "binance-futures": /^[A-Z0-9]+USDT$/,
    "bybit-futures": /^[A-Z0-9]+USDT$/,
    "okx-futures": /^[A-Z0-9]+-USDT-SWAP$/,
    "bitget-futures": /^[A-Z0-9]+USDT$/,
    "gate-futures": /^[A-Z0-9]+_USDT$/,
    "kucoin-futures": /^[A-Z0-9]+USDTM$/,
    "htx-futures": /^[A-Z0-9]+-USDT$/,
    hyperliquid: /^xyz:[A-Z0-9]+$/,
  };

  it("lists liquid names with unique tickers and at least one venue each", () => {
    expect(STOCK_LISTINGS.length).toBeGreaterThan(30);
    expect(new Set(STOCK_LISTINGS.map((s) => s.ticker)).size).toBe(STOCK_LISTINGS.length);
    for (const stock of STOCK_LISTINGS) expect(Object.keys(stock.venues).length).toBeGreaterThan(0);
  });

  it("stores each venue's own contract symbol in that venue's format", () => {
    for (const stock of STOCK_LISTINGS) {
      for (const [venue, native] of Object.entries(stock.venues)) {
        const format = NATIVE[venue as Venue];
        expect(format).toBeDefined(); // only the eight stock-perp venues appear
        expect(native).toMatch(format!);
      }
    }
  });

  it("covers the headline names and groups pre-IPO separately", () => {
    for (const ticker of ["NVDA", "TSLA", "AAPL", "QQQ"]) expect(stockFor(stockSymbol(ticker))).toBeDefined();
    expect(stockFor("ANT.US")?.kind).toBe("pre-ipo");
    expect(stockFor("QQQ.US")?.kind).toBe("etf");
    expect(stockFor("SOXL.US")?.kind).toBe("leveraged-etf");
  });
});

describe("stock logos", () => {
  const dir = join(__dirname, "..", "public", "stocks");

  it("maps listed tickers to bundled files, and bundles nothing unused", () => {
    const tickers = new Set(STOCK_LISTINGS.map((s) => s.ticker));
    for (const [ticker, src] of Object.entries(STOCK_LOGOS)) {
      expect(tickers.has(ticker)).toBe(true);
      expect(src).toMatch(new RegExp(`^/stocks/${ticker.toLowerCase()}\\.(svg|png)$`));
      expect(existsSync(join(dir, "..", src))).toBe(true);
    }
    const referenced = new Set(Object.values(STOCK_LOGOS).map((src) => src.slice("/stocks/".length)));
    expect(readdirSync(dir).filter((f) => !referenced.has(f))).toEqual([]);
  });

  it("has logos for the headline names", () => {
    for (const t of ["NVDA", "TSLA", "AAPL", "QQQ", "SPY", "ANT", "SPCX", "OPENAI"]) expect(STOCK_LOGOS[t]).toBeDefined();
  });
});

describe("stock symbol namespace", () => {
  it("never resolves a stock through the crypto catalog, or a coin as a stock", () => {
    expect(isStockSymbol("TSLA.US")).toBe(true);
    expect(isStockSymbol("BTCUSDT")).toBe(false);
    expect(isStockSymbol("EUR/USD")).toBe(false);
    expect(assetFor("TSLA.US")).toBeUndefined();
    expect(stockFor("QNTUSDT")).toBeUndefined();
    // STX is both the Stacks coin and Seagate; the coin keeps its crypto venues.
    expect(venuesWithData("STXUSDT", "perpetual")).toContain("binance-futures");
    expect(assetFor("STXUSDT")?.name).toBe("Stacks");
  });

  it("leaves crypto venue coverage untouched", () => {
    expect(venuesWithData("BTCUSDT", "perpetual")).toEqual(assetFor("BTCUSDT")!.perp);
    expect(venuesWithData("BTCUSDT", "spot")).toEqual(assetFor("BTCUSDT")!.spot);
  });

  it("routes stocks to their perpetual venues only", () => {
    expect(venuesWithData("NVDA.US", "perpetual")).toEqual(stockVenues("NVDA.US"));
    expect(venuesWithData("NVDA.US", "spot")).toEqual([]);
    expect(venuesWithData("NOPE.US", "perpetual")).toEqual([]);
    expect(venueSupports("kraken-futures", "NVDA.US", "perpetual")).toBe(false);
    expect(venueSupports("deribit", "NVDA.US", "perpetual")).toBe(false);
    const all = venuesForSelection("all-perps", "perpetual", "NVDA.US");
    expect(all.length).toBeGreaterThanOrEqual(5);
    expect(all.every((v) => stockNativeSymbol(v, "NVDA.US"))).toBe(true);
  });

  it("formats stock symbols for labels and file names", () => {
    expect(displaySymbol("TSLA.US")).toBe("TSLA");
    expect(displaySymbol("BTCUSDT")).toBe("BTCUSDT");
    const at = Date.UTC(2026, 11, 3, 14, 5);
    expect(exportFilename("TSLA.US", "5m", "candles", "csv", at)).toBe("orderflow-TSLA-US-5m-20261203-1405-candles.csv");
    expect(exportFilename("BTCUSDT", "5m", "candles", "csv", at)).toBe("orderflow-BTCUSDT-5m-20261203-1405-candles.csv");
    expect(exportFilename("EUR/USD", "5m", "candles", "csv", at)).toBe("orderflow-EURUSD-5m-20261203-1405-candles.csv");
  });
});

describe("adapter factory", () => {
  const symbolOf = (venue: Venue, symbol: string) => (createAdapter(venue, symbol) as unknown as { symbol: string } | null)?.symbol;

  it("connects stock perps with each venue's native contract", () => {
    const nvda = stockFor("NVDA.US")!;
    for (const [venue, native] of Object.entries(nvda.venues) as [Venue, string][]) {
      const expected = venue === "kucoin-futures" || venue === "okx-futures" || venue === "gate-futures" || venue === "htx-futures" || venue === "hyperliquid" ? native : native.toUpperCase();
      expect(symbolOf(venue, "NVDA.US")).toBe(expected);
    }
  });

  it("handles the irregular venue names", () => {
    const amd = stockFor("AMD.US");
    if (amd?.venues["bybit-futures"]) expect(symbolOf("bybit-futures", "AMD.US")).toBe("AMDSTOCKUSDT");
    const htxX = STOCK_LISTINGS.find((s) => s.venues["htx-futures"]?.startsWith(`${s.ticker}X-`));
    if (htxX) expect(symbolOf("htx-futures", stockSymbol(htxX.ticker))).toBe(`${htxX.ticker}X-USDT`);
  });

  it("refuses a venue that doesn't list the stock, and leaves crypto symbols alone", () => {
    expect(createAdapter("kraken-futures", "NVDA.US")).toBeNull();
    expect(createAdapter("binance-futures", "NOPE.US")).toBeNull();
    expect(symbolOf("binance-futures", "BTCUSDT")).toBe("BTCUSDT");
    expect(symbolOf("hyperliquid", "BTCUSDT")).toBe("BTC");
  });

  it("keeps Hyperliquid builder-dex prefixes lowercase", () => {
    expect(hyperliquidCoin("xyz:TSLA")).toBe("xyz:TSLA");
    expect(hyperliquidCoin("XYZ:tsla")).toBe("xyz:TSLA");
    expect(hyperliquidCoin("ETHUSDT")).toBe("ETH");
    expect(hyperliquidCoin("SOL")).toBe("SOL");
  });
});

describe("US market session", () => {
  const phase = (iso: string) => usMarketSession(ny(iso));

  it("tracks the weekday phases in New York time", () => {
    expect(phase("2026-12-03T03:00:00-05:00").phase).toBe("overnight");
    expect(phase("2026-12-03T04:00:00-05:00").phase).toBe("pre");
    expect(phase("2026-12-03T09:29:00-05:00").phase).toBe("pre");
    expect(phase("2026-12-03T09:30:00-05:00").phase).toBe("regular");
    expect(phase("2026-12-03T15:59:00-05:00").phase).toBe("regular");
    expect(phase("2026-12-03T16:00:00-05:00").phase).toBe("after");
    expect(phase("2026-12-03T20:00:00-05:00").phase).toBe("overnight");
  });

  it("reports when the phase changes", () => {
    expect(phase("2026-12-03T10:15:00-05:00").nextChange).toBe(ny("2026-12-03T16:00:00-05:00"));
    expect(phase("2026-12-03T05:00:00-05:00").nextChange).toBe(ny("2026-12-03T09:30:00-05:00"));
  });

  it("closes for the weekend and reopens Sunday night", () => {
    expect(phase("2026-12-04T20:30:00-05:00")).toMatchObject({ phase: "closed", reason: "weekend" }); // Friday night
    expect(phase("2026-12-05T12:00:00-05:00")).toMatchObject({ phase: "closed", reason: "weekend" }); // Saturday
    const sunday = phase("2026-12-06T12:00:00-05:00");
    expect(sunday).toMatchObject({ phase: "closed", reason: "weekend" });
    expect(sunday.nextChange).toBe(ny("2026-12-06T20:00:00-05:00"));
    expect(phase("2026-12-06T21:00:00-05:00").phase).toBe("overnight"); // into Monday
  });

  it("closes on NYSE holidays and closes early the day after Thanksgiving", () => {
    expect(phase("2026-11-26T11:00:00-05:00")).toMatchObject({ phase: "closed", reason: "holiday" }); // Thanksgiving
    expect(phase("2026-11-25T21:00:00-05:00")).toMatchObject({ phase: "closed", reason: "holiday" }); // eve of it
    const blackFriday = phase("2026-11-27T12:00:00-05:00");
    expect(blackFriday).toMatchObject({ phase: "regular", earlyClose: true });
    expect(blackFriday.nextChange).toBe(ny("2026-11-27T13:00:00-05:00"));
    expect(phase("2026-11-27T13:30:00-05:00").phase).toBe("after");
    expect(phase("2026-11-27T17:30:00-05:00").phase).toBe("closed"); // weekend follows
    expect(phase("2026-12-25T11:00:00-05:00")).toMatchObject({ phase: "closed", reason: "holiday" });
  });

  it("follows daylight saving time", () => {
    // 2027-03-14 clocks spring forward; regular hours stay 09:30 New York time.
    expect(phase("2027-03-12T09:30:00-05:00").phase).toBe("regular");
    expect(phase("2027-03-15T09:30:00-04:00").phase).toBe("regular");
    expect(phase("2027-03-15T09:29:00-04:00").phase).toBe("pre");
    // 2026-11-01 clocks fall back.
    expect(phase("2026-10-30T16:00:00-04:00").phase).toBe("after");
    expect(phase("2026-11-02T16:00:00-05:00").phase).toBe("after");
  });
});

describe("prior sessions for stocks", () => {
  it("keys days by the New York date and keeps only regular-session bars", () => {
    expect(usTradingDate(ny("2026-12-03T22:00:00-05:00"))).toBe(Date.UTC(2026, 11, 3));
    expect(usRegularSessionDay(ny("2026-12-03T10:00:00-05:00"))).toBe(Date.UTC(2026, 11, 3));
    expect(usRegularSessionDay(ny("2026-12-03T08:00:00-05:00"))).toBeNull();
    expect(usRegularSessionDay(ny("2026-12-03T16:00:00-05:00"))).toBeNull();
    expect(usRegularSessionDay(ny("2026-12-05T10:00:00-05:00"))).toBeNull(); // Saturday
  });

  it("builds levels from cash-session bars only", () => {
    const bar = (iso: string, price: number): Kline => ({ openTime: ny(iso), high: price, low: price, close: price, volume: 10, quoteVolume: 10 * price });
    const klines = [
      bar("2026-12-02T08:00:00-05:00", 50), // pre-market: ignored
      bar("2026-12-02T10:00:00-05:00", 100),
      bar("2026-12-02T15:55:00-05:00", 102),
      bar("2026-12-02T18:00:00-05:00", 200), // after-hours: ignored
      bar("2026-12-03T10:00:00-05:00", 110), // today: excluded
    ];
    const days = dayLevels(klines, 1, 0.7, Date.UTC(2026, 11, 3), usRegularSessionDay);
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({ day: Date.UTC(2026, 11, 2), high: 102, low: 100 });
  });
});

describe("market switch through US Perp", () => {
  // The store calls the top bar's market switch makes.
  const toUsPerp = (store: ReturnType<typeof createTerminalStore>) => {
    const s = store.getState();
    s.setMarketType("perpetual");
    s.setSymbol("NVDA.US");
    s.setVenue("all-perps");
    s.setSelectedVenues([...stockVenues("NVDA.US")]);
  };

  it("opens NVDA on every venue that lists it, from crypto spot or FX", () => {
    for (const start of ["spot", "forex"] as const) {
      const store = createTerminalStore();
      store.getState().setMarketType(start);
      toUsPerp(store);
      expect(store.getState()).toMatchObject({ marketType: "perpetual", symbol: "NVDA.US", venue: "all-perps" });
      expect(store.getState().selectedVenues).toEqual([...stockVenues("NVDA.US")]);
    }
  });

  it("returns to BTC on all spot venues when leaving for Spot", () => {
    const store = createTerminalStore();
    toUsPerp(store);
    store.getState().setMarketType("spot");
    store.getState().setSymbol("BTCUSDT");
    store.getState().setSelectedVenues(venuesForSelection("all-spot", "spot", "BTCUSDT"));
    const { venue, selectedVenues, marketType } = store.getState();
    expect(marketType).toBe("spot");
    expect(venue).toBe("all-spot");
    expect(selectedVenues).toEqual(venuesForSelection("all-spot", "spot", "BTCUSDT"));
  });

  it("a single stock venue on Hyperliquid falls back to a spot venue on Spot", () => {
    const store = createTerminalStore();
    toUsPerp(store);
    store.getState().setVenue("hyperliquid");
    store.getState().setMarketType("spot");
    expect(store.getState().venue).toBe("bybit-spot");
  });
});
