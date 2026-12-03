import type { MarketType, Venue } from "@/lib/types/market";

export type DataMarketStructure = "centralized-exchange" | "fragmented-otc";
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

/**
 * Finnhub's OANDA-namespaced FX feed is one provider's OTC price stream.
 * It does not expose a global FX book or verifiable exchange executions.
 */
export const MARKET_DATA_CAPABILITIES: Readonly<Record<Venue, MarketDataCapabilities>> = {
  "binance-futures": { venue: "binance-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "binance-spot": { venue: "binance-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "bybit-futures": { venue: "bybit-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "bybit-spot": { venue: "bybit-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "okx-futures": { venue: "okx-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "okx-spot": { venue: "okx-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "bitget-futures": { venue: "bitget-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "bitget-spot": { venue: "bitget-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  hyperliquid: { venue: "hyperliquid", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public venue feed; verify instrument semantics before cross-venue aggregation." },
  deribit: { venue: "deribit", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public derivatives feed; inverse contract sizes are normalized by the adapter." },
  "coinbase-spot": { venue: "coinbase-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "gate-futures": { venue: "gate-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "gate-spot": { venue: "gate-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "kucoin-futures": { venue: "kucoin-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "kucoin-spot": { venue: "kucoin-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "kraken-futures": { venue: "kraken-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "kraken-spot": { venue: "kraken-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "htx-futures": { venue: "htx-futures", marketType: "perpetual", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed; contract-unit normalization is venue-specific." },
  "htx-spot": { venue: "htx-spot", marketType: "spot", marketStructure: "centralized-exchange", livePrice: "available", providerReportedTrades: "available", level2OrderBook: "available", executedVolume: "available", cvd: "available", notes: "Public exchange feed." },
  "finnhub-forex": { venue: "finnhub-forex", marketType: "forex", marketStructure: "fragmented-otc", livePrice: "available", providerReportedTrades: "unavailable", level2OrderBook: "unavailable", executedVolume: "unavailable", cvd: "unavailable", notes: "Provider price ticks only; not verified executions, global liquidity, consolidated bid/ask, or trade volume." },
};

export function capabilitiesFor(venue: Venue): MarketDataCapabilities {
  return MARKET_DATA_CAPABILITIES[venue];
}
