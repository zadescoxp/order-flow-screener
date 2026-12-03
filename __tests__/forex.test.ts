import { isForexMarketOpen, FinnhubForexAdapter, isValidForexObservation } from "@/lib/adapters/forex";
import { capabilitiesFor, MARKET_DATA_CAPABILITIES } from "@/lib/adapters/dataCapabilities";
import { venueSupports, venuesForSelection } from "@/lib/adapters/capabilities";
import type { BaseExchangeAdapter } from "@/lib/adapters/base";

function feed(adapter: BaseExchangeAdapter, payload: unknown): void {
  (adapter as unknown as { handleMessage: (message: unknown) => void }).handleMessage(payload);
}

describe("Forex market support and data integrity", () => {
  it("keeps the FX market closed between Friday 17:00 and Sunday 17:00 New York time", () => {
    expect(isForexMarketOpen(new Date("2026-01-09T22:00:00.000Z"))).toBe(false);
    expect(isForexMarketOpen(new Date("2026-01-11T21:00:00.000Z"))).toBe(false);
    expect(isForexMarketOpen(new Date("2026-01-11T22:00:00.000Z"))).toBe(true);
  });

  it("supports currency pairs through the internal Finnhub source only", () => {
    expect(venueSupports("finnhub-forex", "EUR/USD", "forex")).toBe(true);
    expect(venueSupports("finnhub-forex", "BTCUSDT", "forex")).toBe(false);
    expect(venuesForSelection("finnhub-forex", "forex", "GBP/USD")).toEqual(["finnhub-forex"]);
  });

  it("emits a provenance-tagged price observation, never a trade or invented book", () => {
    const adapter = new FinnhubForexAdapter("EUR/USD");
    const quotes: unknown[] = [];
    const trades: unknown[] = [];
    const books: unknown[] = [];
    adapter.on("quote", (quote) => quotes.push(quote));
    adapter.on("trade", (trade) => trades.push(trade));
    adapter.on("orderbook", (book) => books.push(book));

    // Sunday 17:00 New York in January 2026; Finnhub p is a provider price tick.
    feed(adapter, { type: "trade", data: [{ p: 1.15, t: Date.parse("2026-01-11T22:00:00.000Z"), v: 12345 }] });

    expect(quotes).toHaveLength(1);
    expect(isValidForexObservation(quotes[0])).toBe(true);
    expect(quotes[0]).toMatchObject({
      price: 1.15,
      dataKind: "otc-price-observation",
      executionStatus: "not-verified-as-execution",
      source: "Finnhub OANDA Forex tick",
    });
    expect(quotes[0]).not.toHaveProperty("bid");
    expect(quotes[0]).not.toHaveProperty("ask");
    expect(quotes[0]).not.toHaveProperty("quantity");
    expect(trades).toHaveLength(0);
    expect(books).toHaveLength(0);
  });

  it("rejects malformed, zero, and non-finite provider price observations", () => {
    const adapter = new FinnhubForexAdapter("EUR/USD");
    const quotes: unknown[] = [];
    adapter.on("quote", (quote) => quotes.push(quote));
    const open = Date.parse("2026-01-11T22:00:00.000Z");
    feed(adapter, { type: "trade", data: [
      { p: 0, t: open },
      { p: Number.NaN, t: open },
      { p: 1.2, t: Number.NaN },
      null,
      { p: 1.1, t: open },
    ] });
    expect(quotes).toHaveLength(1);
  });

  it("declares OTC Forex without actual trade, volume, CVD, or Level 2 capabilities", () => {
    const fx = capabilitiesFor("finnhub-forex");
    expect(fx.marketStructure).toBe("fragmented-otc");
    expect(fx.livePrice).toBe("available");
    expect(fx.providerReportedTrades).toBe("unavailable");
    expect(fx.executedVolume).toBe("unavailable");
    expect(fx.cvd).toBe("unavailable");
    expect(fx.level2OrderBook).toBe("unavailable");
    expect(Object.keys(MARKET_DATA_CAPABILITIES)).toHaveLength(19);
  });

  it("keeps centralized exchange trade and book capabilities available", () => {
    expect(capabilitiesFor("binance-spot")).toMatchObject({
      marketStructure: "centralized-exchange",
      providerReportedTrades: "available",
      level2OrderBook: "available",
      executedVolume: "available",
      cvd: "available",
    });
  });
});
