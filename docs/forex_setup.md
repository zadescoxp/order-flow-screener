# Forex streaming and data limitations

Forex mode subscribes to Finnhub's OANDA-namespaced stream. This is an OTC provider price-tick feed, not a centralized exchange tape. One provider's observations do not constitute a consolidated global FX quote, and Finnhub's `trade` message label must not be interpreted by this application as proof of an executed trade.

The adapter emits only a `quote` event with the observed provider price and source/timestamp provenance. It intentionally does not emit normalized trades or order books. No bid/ask spread, aggressor side, execution volume, CVD, footprint, or Level 2 depth is inferred from those ticks. Finnhub message `v` is ignored because this app does not currently have a validated volume semantic for it.

The provider connection remains configured as before:

```text
wss://ws.finnhub.io?token=YOUR_FINNHUB_API_KEY
```

Set `NEXT_PUBLIC_FINNHUB_API_KEY` in `.env.local` for the existing browser WebSocket connection. This credential is exposed in the browser bundle by the current integration; use a restricted key and never treat it as a secret. A server-side proxy is a later hardening task. Crypto public-market data does not require this key.

Forex is considered open from Sunday 17:00 through Friday 17:00 in New York time. Outside that window observations are discarded.

Declared source capability metadata is in `lib/adapters/dataCapabilities.ts`. The Forex entry makes live provider price observations available while explicitly marking actual trade prints, executed volume, CVD, and Level 2 unavailable. Crypto adapter behavior is unchanged.
