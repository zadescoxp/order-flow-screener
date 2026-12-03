# Forex streaming and data limitations

Forex mode uses Finnhub's OANDA-namespaced WebSocket stream. The Finnhub documentation describes `p` as price, `t` as a UNIX-millisecond timestamp, and `v` as volume. It also says a price update may be sent with `volume = 0` when trades are not available. The documentation does not unambiguously define the unit or execution-volume semantics of `v` for this OANDA Forex feed. Consequently, this app preserves a valid `v` as `providerReportedVolume` with `providerVolumeSemantics: "unspecified-by-provider"`; it does not use it as executed volume.

The adapter receives Finnhub's `type: "trade"` payload but treats its rows as price observations, not verified executions. It publishes only a `quote` event with source, source timestamp, local receive time, price, and optional raw provider-reported volume. A small display-only quote bus forwards these observations to the Forex banner in the dashboard. The quote bus does not enter the market-data manager, normalized-trade store, replay recorder, order-book store, or analytics engines.

Accordingly Forex has no synthetic bid/ask spread, aggressor classification, tick volume, footprint, VWAP, volume profile, CVD, volume z-score, or Level 2 book. Panels that depend on those data types show “Unavailable for this data source.” Crypto data continues through the exchange adapters, market-data manager, normalized store, and the existing analytics pipeline.

## Finnhub key and server-side proxy recommendation

The existing integration uses `NEXT_PUBLIC_FINNHUB_API_KEY` in browser code to open the WebSocket. The `NEXT_PUBLIC_` prefix explicitly makes it public: the value is embedded in the client bundle and can be inspected by users. Do not use a privileged or reusable secret as this key. Keep the existing variable for backwards compatibility in Phase 1, use a restricted key, rotate it if it has been exposed, and do not commit `.env.local` or include real keys in container images or public build logs.

Recommended later hardening (not implemented here to avoid breaking the existing live connection): move the Finnhub WebSocket connection to a server-side Next.js route handler or managed server process, keep the provider key in a server-only environment variable such as `FINNHUB_API_KEY`, validate/allowlist symbols, enforce subscription and rate limits, and fan out only normalized price observations to browser clients via a same-origin WebSocket/SSE channel. Do not expose the upstream key in browser payloads or error messages. This requires hosting with long-lived WebSocket support; if unavailable, choose a host/provider that supports it or retain the explicitly public restricted-key model with the associated risk.

Current public-stream endpoint and subscription remain unchanged:

```text
wss://ws.finnhub.io?token=YOUR_FINNHUB_API_KEY
{"type":"subscribe","symbol":"OANDA:EUR_USD"}
```

Forex market hours are considered Sunday 17:00 through Friday 17:00 in New York time. The source is one provider's price stream in a fragmented OTC market—not a consolidated global FX quote, exchange tape, or global liquidity view.
