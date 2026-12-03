import type { MarketType, Venue } from "@/lib/types/market";

export type DataMarketStructure = "centralized-exchange" | "on-chain-central-limit-order-book" | "fragmented-otc";
export type CapabilityAvailability = "available" | "unavailable" | "not-applicable";

/** Declared source capabilities, not a guarantee of current feed health. */
export interface MarketDataCapabilities {
  venue: Venue;
  marketType: MarketType;
  marketStructure: DataMarketStructure;
  livePrice: CapabilityAvailability;
  providerReportedTrades: CapabilityAvailability;
  level2OrderBook: CapabilityAvailability;
  executedVolume: CapabilityAvailability;
  cvd: CapabilityAvailability;
  notes: string;
}

const cryptoCapabilities = (
  venue: Venue,
  marketType: "spot" | "perpetual",
  notes: string,
  marketStructure: DataMarketStructure = "centralized-exchange",
): MarketDataCapabilities => ({
  venue, marketType, marketStructure,
  livePrice: "available",
  providerReportedTrades: "available",
  level2OrderBook: "available",
  executedVolume: "available",
  cvd: "available",
  notes,
});

/**
 * Venue/source capability declarations. Available means the adapter has a
 * provider feed for the data type; it does not assert global market coverage.
 * FX is fragmented OTC and intentionally cannot pass its price observations
 * into trade, executed-volume, CVD, or exchange order-book analytics.
 */
export const MARKET_DATA_CAPABILITIES: Readonly<Record<Venue, MarketDataCapabilities>> = {
  "binance-futures": cryptoCapabilities("binance-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "binance-spot": cryptoCapabilities("binance-spot", "spot", "Public exchange trades and order book."),
  "bybit-futures": cryptoCapabilities("bybit-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "bybit-spot": cryptoCapabilities("bybit-spot", "spot", "Public exchange trades and order book."),
  "okx-futures": cryptoCapabilities("okx-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "okx-spot": cryptoCapabilities("okx-spot", "spot", "Public exchange trades and order book."),
  "bitget-futures": cryptoCapabilities("bitget-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "bitget-spot": cryptoCapabilities("bitget-spot", "spot", "Public exchange trades and order book."),
  hyperliquid: cryptoCapabilities("hyperliquid", "perpetual", "On-chain central limit order-book venue; its data is not a centralized-exchange feed.", "on-chain-central-limit-order-book"),
  deribit: cryptoCapabilities("deribit", "perpetual", "Public derivatives trades and order book; inverse contract sizes are normalized by the adapter."),
  "coinbase-spot": cryptoCapabilities("coinbase-spot", "spot", "Public exchange trades and order book."),
  "gate-futures": cryptoCapabilities("gate-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "gate-spot": cryptoCapabilities("gate-spot", "spot", "Public exchange trades and order book."),
  "kucoin-futures": cryptoCapabilities("kucoin-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "kucoin-spot": cryptoCapabilities("kucoin-spot", "spot", "Public exchange trades and order book."),
  "kraken-futures": cryptoCapabilities("kraken-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "kraken-spot": cryptoCapabilities("kraken-spot", "spot", "Public exchange trades and order book."),
  "htx-futures": cryptoCapabilities("htx-futures", "perpetual", "Public exchange trades and order book; contract-unit normalization is venue-specific."),
  "htx-spot": cryptoCapabilities("htx-spot", "spot", "Public exchange trades and order book."),
  "finnhub-forex": {
    venue: "finnhub-forex",
    marketType: "forex",
    marketStructure: "fragmented-otc",
    livePrice: "available",
    providerReportedTrades: "unavailable",
    level2OrderBook: "unavailable",
    executedVolume: "unavailable",
    cvd: "unavailable",
    notes: "Finnhub OANDA-namespaced provider price observations; no consolidated FX tape or global order book. Its v field is preserved as provider-reported but its execution-volume meaning is not verified for this feed.",
  },
};

export function capabilitiesFor(venue: Venue): MarketDataCapabilities {
  return MARKET_DATA_CAPABILITIES[venue];
}
