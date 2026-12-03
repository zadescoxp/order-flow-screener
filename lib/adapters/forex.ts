import { BaseExchangeAdapter } from "./base";
import { VENUE_CONFIG } from "@/lib/config/venues";
import type { Venue } from "@/lib/types/market";
import { publishForexPriceObservation } from "@/lib/market/forexQuoteBus";

/**
 * A Finnhub OANDA-namespaced OTC Forex price observation. Finnhub labels the
 * WebSocket message `trade`, but the application does not treat the message as
 * proof that an execution occurred. The provider's `v` field is retained as
 * raw provider-reported data, not interpreted as executed volume.
 */
export interface ForexPriceObservation {
  venue: "finnhub-forex";
  symbol: string;
  timestamp: number;
  localTimestamp: number;
  price: number;
  source: "Finnhub OANDA Forex tick";
  dataKind: "otc-price-observation";
  executionStatus: "not-verified-as-execution";
  providerReportedVolume?: number;
  providerVolumeSemantics: "unspecified-by-provider";
}

export function isForexMarketOpen(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  if (weekday === "Sat") return false;
  if (weekday === "Sun") return hour >= 17;
  if (weekday === "Fri") return hour < 17;
  return true;
}

/**
 * Forex adapter deliberately emits only `quote` observations. It never emits
 * normalized trades or order books: synthetic spreads, tick-rule aggressor
 * sides, tick-count volume, and invented depth would be misleading.
 */
export class FinnhubForexAdapter extends BaseExchangeAdapter {
  readonly venue: Venue = "finnhub-forex";

  protected buildWsUrl(): string {
    const token = process.env.NEXT_PUBLIC_FINNHUB_API_KEY;
    return `${VENUE_CONFIG[this.venue]!.websocketUrl}?token=${encodeURIComponent(token ?? "")}`;
  }

  protected subscribe(): void {
    if (!process.env.NEXT_PUBLIC_FINNHUB_API_KEY) {
      this.reportError("Missing NEXT_PUBLIC_FINNHUB_API_KEY");
      return;
    }
    this.ws?.send(JSON.stringify({ type: "subscribe", symbol: VENUE_CONFIG[this.venue]!.formatSymbol(this.symbol) }));
  }

  protected handleMessage(raw: unknown): void {
    if (!raw || typeof raw !== "object") return;
    const message = raw as { type?: unknown; data?: unknown };
    if (message.type !== "trade" || !Array.isArray(message.data)) return;

    for (const rawTick of message.data) {
      if (!rawTick || typeof rawTick !== "object") continue;
      const tick = rawTick as { p?: unknown; t?: unknown; v?: unknown };
      const price = typeof tick.p === "number" ? tick.p : Number(tick.p);
      const timestamp = typeof tick.t === "number" ? tick.t : Number(tick.t);
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(timestamp) || timestamp <= 0) continue;
      if (!isForexMarketOpen(new Date(timestamp))) {
        this.reportError("MARKET CLOSED 🚫", "MARKET CLOSED 🚫");
        continue;
      }

      const providerReportedVolume = tick.v === null || tick.v === undefined || tick.v === ""
        ? undefined
        : (typeof tick.v === "number" ? tick.v : Number(tick.v));
      const observation: ForexPriceObservation = {
        venue: this.venue,
        symbol: this.symbol,
        timestamp,
        localTimestamp: Date.now(),
        price,
        source: "Finnhub OANDA Forex tick",
        dataKind: "otc-price-observation",
        executionStatus: "not-verified-as-execution",
        ...(providerReportedVolume !== undefined && Number.isFinite(providerReportedVolume) && providerReportedVolume >= 0
          ? { providerReportedVolume }
          : {}),
        providerVolumeSemantics: "unspecified-by-provider",
      };
      this.emit("quote", observation);
      publishForexPriceObservation(observation);
    }
  }

  protected sendPing(): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: "ping" }));
  }
}

export function isValidForexObservation(value: unknown): value is ForexPriceObservation {
  if (!value || typeof value !== "object") return false;
  const observation = value as Partial<ForexPriceObservation>;
  return observation.venue === "finnhub-forex"
    && typeof observation.symbol === "string"
    && Number.isFinite(observation.timestamp)
    && Number.isFinite(observation.localTimestamp)
    && Number.isFinite(observation.price)
    && (observation.price ?? 0) > 0
    && observation.dataKind === "otc-price-observation"
    && observation.executionStatus === "not-verified-as-execution"
    && observation.providerVolumeSemantics === "unspecified-by-provider";
}

export const FOREX_DATA_SOURCE = "Finnhub OANDA Forex tick" as const;
