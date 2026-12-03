import { EventEmitter } from "events";
import type { Venue } from "@/lib/types/market";

// Adapters are pooled: another view (the Spot vs Perp CVD) may already hold a
// connection, so it is live before the main feed attaches to it.
jest.mock("@/lib/session/adapterPool", () => ({
  acquireAdapter: (venue: Venue) =>
    Object.assign(new EventEmitter(), {
      getStatus: () => ({ venue, status: "live", lastHeartbeat: Date.now(), reconnectAttempts: 0 }),
    }),
  releaseAdapter: () => undefined,
}));

import { createTerminalStore } from "@/lib/store/terminalStore";
import { MarketDataManager } from "@/lib/managers/marketDataManager";

describe("pooled adapters", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("reports an already-open connection as live without waiting for a new event", () => {
    const store = createTerminalStore();
    const manager = new MarketDataManager(store);
    const venues: Venue[] = ["binance-spot", "bybit-spot"];
    manager.subscribe("all-spot", "BTCUSDT", "spot", "5m", 10, 3, venues);
    jest.advanceTimersByTime(60);
    const { connections } = store.getState();
    expect(connections["binance-spot"]?.status).toBe("live");
    expect(connections["bybit-spot"]?.status).toBe("live");
  });
});
