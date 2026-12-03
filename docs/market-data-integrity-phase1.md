# Phase 1 market-data integrity notes

## Data route and trust boundaries

- Crypto exchange adapter `trade` events and `orderbook` events continue to be consumed by `MarketDataManager` and the established analytics/store path.
- `FinnhubForexAdapter` interprets Finnhub's `type: "trade"` rows as provider price observations. It emits `quote` with timestamps and explicit provenance, and emits no normalized trade or order book.
- The quote-only bus (`lib/market/forexQuoteBus.ts`) is display-only. `GridWorkspace` uses it to render a Forex price banner. Quotes are not ingested into the market analytics store, recorder, trade tape, CVD, footprint, volume profile, or depth analytics.
- For Forex, every market-analysis grid panel displays an explicit unavailable state with the data limitation. The dashboard does not synthesize example prices, spreads, volumes, or book depth.

## Finnhub fields

Finnhub's official WebSocket documentation labels `p` as price, `t` as UNIX milliseconds, and `v` as volume, and notes that price updates may have volume zero when trades are unavailable. It does not sufficiently establish that `v` represents a verified executed quantity (and unit) for the OANDA Forex feed. The implementation therefore retains a valid numeric `v` as unverified provider metadata while excluding it from analytics. See [Finnhub WebSocket trades documentation](https://finnhub.io/docs/api/websocket-trades).

## Capability declarations

`lib/adapters/dataCapabilities.ts` declares all venues represented in `Venue`/`VENUE_CONFIG`. `hyperliquid` is identified as an on-chain central-limit-order-book venue rather than a centralized exchange. Capabilities are adapter/source declarations; “available” means the source adapter has that event type and does not imply complete market-wide coverage or current connection health.

## Key exposure and proxy recommendation

`NEXT_PUBLIC_FINNHUB_API_KEY` is a client-exposed, build-time public value, not a secret. The existing browser connection is retained for compatibility in this phase. Use only a restricted provider key and rotate it if exposed. A future server-side WebSocket proxy should read a server-only `FINNHUB_API_KEY`, validate/allowlist symbols, limit subscriptions, avoid logging secrets, and relay normalized price observations over a same-origin channel. Deploy only where long-lived WebSocket connections are supported. See `docs/forex_setup.md` for operational detail.
