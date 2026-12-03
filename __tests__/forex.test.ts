import { isForexMarketOpen, FinnhubForexAdapter, isValidForexObservation } from "@/lib/adapters/forex";
import { capabilitiesFor, MARKET_DATA_CAPABILITIES } from "@/lib/adapters/dataCapabilities";
import { venueSupports, venuesForSelection } from "@/lib/adapters/capabilities";
import { clearForexPriceObservationListeners, subscribeForexPriceObservations } from "@/lib/market/forexQuoteBus";
import type { BaseExchangeAdapter } from "@/lib/adapters/base";
import { VENUE_CONFIG } from "@/lib/config/venues";
import type { Venue } from "@/lib/types/market";

function feed(adapter: BaseExchangeAdapter, payload: unknown): void {
  (adapter as unknown as { handleMessage: (message: unknown) => void }).handleMessage(payload);
}

describe("Forex market support and data integrity", () => {
  beforeEach(() => clearForexPriceObservationListeners());
  afterEach(() => clearForexPriceObservationListeners());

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

  it("publishes a source-tagged price observation to the display channel only", () => {
    const adapter = new FinnhubForexAdapter("EUR/USD");
    const quotes: unknown[] = [];
    const trades: unknown[] = [];
    const books: unknown[] = [];
    const displayed: unknown[] = [];
    const unsubscribe = subscribeForexPriceObservations((quote) => displayed.push(quote));
    adapter.on("quote", (quote) => quotes.push(quote));
    adapter.on("trade", (trade) => trades.push(trade));
    adapter.on("orderbook", (book) => books.push(book));

    // Sunday 17:00 New York in January 2026. Message's `v` is retained, not used as executed volume.
    feed(adapter, { type: "trade", data: [{ p: 1.15, t: Date.parse("2026-01-11T22:00:00.000Z"), v: 12345 }] });

    expect(quotes).toHaveLength(1);
    expect(displayed).toHaveLength(1);
    expect(isValidForexObservation(quotes[0])).toBe(true);
    expect(quotes[0]).toMatchObject({
      price: 1.15,
      dataKind: "otc-price-observation",
      executionStatus: "not-verified-as-execution",
      source: "Finnhub OANDA Forex tick",
      providerReportedVolume: 12345,
      providerVolumeSemantics: "unspecified-by-provider",
    });
    expect(quotes[0]).not.toHaveProperty("bid");
    expect(quotes[0]).not.toHaveProperty("ask");
    expect(quotes[0]).not.toHaveProperty("quantity");
    expect(trades).toHaveLength(0);
    expect(books).toHaveLength(0);
    unsubscribe();
  });

  it("retains a zero provider v field without turning it into volume", () => {
    const adapter = new FinnhubForexAdapter("EUR/USD");
    const quotes: Array<{ providerReportedVolume?: number }> = [];
    adapter.on("quote", (quote) => quotes.push(quote));
    feed(adapter, { type: "trade", data: [{ p: 1.15, t: Date.parse("2026-01-11T22:00:00.000Z"), v: 0 }] });
    expect(quotes).toHaveLength(1);
    expect(quotes[0].providerReportedVolume).toBe(0);
  });

  it("rejects malformed, zero, and non-finite provider price observations", () => {
    const adapter = new FinnhubForexAdapter("EUR/USD");
    const quotes: unknown[] = [];
    const open = Date.parse("2026-01-11T22:00:00.000Z");
    adapter.on("quote", (quote) => quotes.push(quote));
    feed(adapter, { type: "trade", data: [
      { p: 0, t: open }, { p: Number.NaN, t: open }, { p: 1.2, t: Number.NaN }, null, { p: 1.1, t: open },
    ] });
    expect(quotes).toHaveLength(1);
  });

  it("declares the exact registered venue set and accurate source capabilities", () => {
    const registered = Object.keys(VENUE_CONFIG).sort();
    const declared = Object.keys(MARKET_DATA_CAPABILITIES).sort();
    expect(declared).toEqual(registered);
    for (const venue of registered as Venue[]) {
      expect(MARKET_DATA_CAPABILITIES[venue].venue).toBe(venue);
      expect(MARKET_DATA_CAPABILITIES[venue].marketType).toBe(venue === "finnhub-forex" ? "forex" : venue.includes("spot") ? "spot" : "perpetual");
    }
    expect(capabilitiesFor("finnhub-forex")).toMatchObject({
      marketStructure: "fragmented-otc", livePrice: "available", providerReportedTrades: "unavailable",
      level2OrderBook: "unavailable", executedVolume: "unavailable", cvd: "unavailable",
    });
    expect(capabilitiesFor("hyperliquid").marketStructure).toBe("on-chain-central-limit-order-book");
    expect(capabilitiesFor("binance-spot")).toMatchObject({
      marketStructure: "centralized-exchange", providerReportedTrades: "available",
      level2OrderBook: "available", executedVolume: "available", cvd: "available",
    });
  });
});
