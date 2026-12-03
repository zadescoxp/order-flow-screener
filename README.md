# Order Flow Tracker

**v2.8**: **US stock perpetuals**. A fourth market, **US Perp**, sits next to
Perp, Spot and FX: 95 US stocks and ETFs, leveraged ETFs and pre-IPO names
(Anthropic, SpaceX, OpenAI) traded as perpetuals on eight venues, with logos,
an "All US perps" aggregate and a New York session chip that shows pre-market,
regular hours, after-hours and overnight. Footprint, delta, open interest,
funding, liquidations and the heatmap all work as they do for coins.

![orderflow. v2.8: the US Perp market on NVDA across all US perp venues, with the instrument picker grouping stocks, leveraged ETFs and pre-IPO names such as Anthropic, SpaceX and OpenAI, each with its logo and venue count](docs/media/orderflow-v2.8-demo.gif)

**v2.7**: **Spot vs Perp CVD** and a **liquidation heatmap**. The Cumulative
Delta panel has a Market / Spot/Perp switch that draws spot and perp delta in
USD on one scale, summed across every venue that lists the coin, and says which
market is driving and when the two diverge. The Liquidations panel has a
Timeline / Heatmap switch: a price × time heatmap of estimated liquidation
levels over 12h to 7d, with the clusters still waiting above and below price.

![orderflow. v2.7: the Spot vs Perp CVD lines on one USD scale beside the estimated liquidation heatmap, its 12h to 7d windows and the waiting-liquidity profile on the right edge](docs/media/orderflow-v2.7-demo.gif)

**v2.6**: a **3D Surfaces** view. Switch to it from the top bar to see four
time × Y × Z surfaces build in real time: order book liquidity by distance from
the mid, an estimated liquidation map, funding and mark premium across every
perp venue, and an open-interest / volume / delta profile by price. Drag to
orbit, scroll to zoom and hover for values.

![orderflow. v2.6 3D Surfaces on All perps: cumulative order book depth with bids and asks either side of the mid, cross-venue funding and mark premium, and the cumulative volume profile by price building in real time](docs/media/orderflow-v2.6-demo.gif)

**v2.5** — a liquid-glass redesign. The new default **Obsidian** theme is near
monochrome, with hairline glass borders and frosted menus; colour is kept for
buy / sell. The footprint's price and time axes scale by dragging, like
TradingView, both heatmaps have calmer single-hue colours, and the studies
dock and prior-day levels start folded away. Aggregated venues no longer split
the footprint into duplicate candles when a slower exchange's prints arrive
late.

![orderflow. v2.5 terminal: the monochrome glass Obsidian theme on All perps, footprint tooltips on big-print bubbles and cells, the single-hue resting-liquidity and traded-volume heatmaps, open interest, venues and realized volatility studies, and the frosted venue picker](docs/media/orderflow-v2.5-demo.gif)

**v2.4** — every crypto feed now runs on [Siebly](https://siebly.io)'s exchange
SDKs, with managed heartbeats, reconnects and resubscription. Gate, KuCoin,
Kraken and HTX join as new venues (10 exchanges, 19 markets), venue logos are
proper brand tiles, and the Perp / Spot switch stays on your exchange and
disables markets it does not have.

<p>
  <a href="https://siebly.io">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/media/siebly-logo-dark.svg">
      <img alt="Siebly" src="docs/media/siebly-logo-light.svg" width="260">
    </picture>
  </a>
</p>

Crypto market data is sourced through the [Siebly](https://siebly.io) exchange
SDKs. See [Market data by Siebly](#market-data-by-siebly).

**v2.3** — venue logos on liquidation and block-print bubbles, 122 verified
coins plus gold and silver perps and 20 FX pairs, and custom grid layouts you
can save:

![orderflow. v2.3 terminal: venue badges on footprint bubbles over the liquidity heatmap, the grouped instrument picker with gold and silver, the grid layout menu with presets and saved layouts, and block print alerts](docs/media/orderflow-v2.3-demo.gif)

**v2.2** — resting-liquidity heatmap, absorption and iceberg markers, venues
comparison, prior-session levels, liquidations, open interest and funding,
alerts, replay and export:

![orderflow. v2.2 terminal: resting-liquidity heatmap behind the footprint with absorption and iceberg markers, open interest, liquidations and venues studies, the alerts and indicators menus, replay and export](docs/media/orderflow-v2.2-demo.gif)

**v2.1** — the redesigned terminal:

![orderflow. terminal: footprint chart with session profile and VWAP, order book, book imbalance, time & sales, cumulative delta, volume z-score and realized volatility](docs/media/orderflow-v2.1-demo.gif)

Order Flow Tracker is a real-time market data terminal for studying executed
volume, price distribution, liquidity, and market microstructure. It provides a
compact analytical workspace for crypto markets and selected foreign-exchange
pairs.

The application is an analysis and screening tool. It does not place trades,
manage orders, connect to brokerage accounts, or manage portfolios.

## Overview

The terminal combines live WebSocket market data with a normalized order-flow
engine. Crypto feeds are opened through the [Siebly](https://siebly.io)
exchange SDKs; exchange-specific payloads are converted into common trade and
order book structures before they are processed by the charts and analytics
panels.

```text
Exchange WebSockets (Siebly SDKs)
    -> market adapters
    -> normalized market data
    -> order-flow engine
    -> session store
    -> charts and analytics panels
```

## Features

### Indicators

The footprint's **Indicators** menu lets users configure, per browser:

- Session VWAP, optional ±1σ / ±2σ deviation bands, and VWAP colour
- Session POC, value area (60 / 70 / 80 %), session high / low, POC colour
- Imbalance highlighting and ratio (2× – 4×), stacked imbalances and minimum
  levels (2 – 5), candle POC, OHLC strip, summary rows and last-price line
- Big-print bubbles and their minimum size, and liquidation bubbles
  (perpetuals)

### Footprint chart

- Contiguous tick ladder sized automatically from the instrument price
  (≈1 bp for crypto, ≈1 pip for FX)
- Three cell modes: Bid × Ask, Delta, and Volume
- Per-level imbalance highlighting (≥3× by default) and stacked-imbalance bars
- Per-candle POC outline and OHLC strip
- Session VWAP path, session POC, VAH and VAL lines
- Summary rows: volume, delta, cumulative delta, and trade count
- Session volume profile attached to the same price ladder
- Big-print bubbles: trades at least 5× / 10× / 20× / 50× the session's
  average print, at their price and time, sized by notional
- Liquidation bubbles (ringed) at the liquidation price and time, sized by
  notional (red: longs liquidated, green: shorts liquidated)
- Drag the plot to pan. Drag the **price axis** up or down to stretch or
  compress rows around the centre price, and drag the **time header** (or the
  summary rows) to widen or narrow candles with the live candle pinned to the
  right, as on TradingView. Double-click an axis to reset its scale, or the
  plot to follow the live candle and last price. ⌘/Ctrl + wheel and Alt +
  wheel zoom rows and columns
- Candles only move forward: when a slower venue's print arrives after its
  candle closed, it is added to that candle instead of reopening it
- Device-pixel-ratio aware canvas rendering with synchronized crosshair

### Resting-liquidity heatmap

Order-book depth over time behind the footprint (**Liquidity** in the
footprint header; on by default in the Liquidity workspace).

- Sampled once a second from each selected venue's full in-memory book,
  summed across venues and bucketed to the footprint tick, within ±3% of mid
- Kept for two hours as typed-array snapshots; drawn from an offscreen grid
  (one pixel column per second, one row per tick) stretched into each candle
  column, so panning and zooming stay cheap
- One cool hue ordered by lightness — a faint slate haze for thin depth,
  steel blue for typical depth, ice-white for walls (inverted on light
  themes) — scaled to the recent 98th percentile so walls stand out; hovering
  a footprint level shows its resting size
- Depth reach differs by venue, so the far rows reflect the deeper books:

| Venue | Depth source |
| --- | --- |
| Binance perp | Live top 20 plus a 1000-level REST snapshot every 5 s |
| Bybit perp | `orderbook.1000` |
| OKX | `books` (400 levels) |
| Bitget | `books` (full incremental book) |
| Coinbase spot | `level2` (full book) |
| Kraken spot | `book` (100 levels) |
| Kraken perp | `book` (full incremental book) |
| HTX | `depth.step0` (150 levels) |
| KuCoin | `level2Depth50` (50 levels) |
| Hyperliquid, Deribit, Binance spot, Gate | 20 – 50 levels |

Recordings store these snapshots, so a replayed heatmap matches the live one.

### Absorption and icebergs

Heuristic markers on the footprint (Indicators → Microstructure), also
available as alert rules:

- **Absorption** (outlined band with an `ABS` tag): in a 10-second window,
  aggressive volume at one price reached at least an average window's total
  volume and half of that side's flow, while price did not trade more than one
  tick through the level. Green: the bid held against selling; red: the offer
  held against buying
- **Iceberg** (ice-blue diamond): on one venue's book, more than 1.5× a
  level's displayed size traded against it, at least 10× the average print,
  and the level refilled to at least half its size

### Venues

A study comparing the selected venues (needs All perps or All spot): last
price against the median venue in basis points, share of the last minute's
volume, one-minute delta, and lead / lag — the lag (in 250 ms steps, up to
±2 s) at which a venue's price changes best correlate with the average of the
other venues over the last 2.5 minutes. The venue with the clearest positive
lead is named in the panel header.

### Prior-session levels

Off by default; turn them on under Indicators → Previous day levels and Naked
POCs.

- Previous UTC day's POC, VAH, VAL and VWAP as long-dashed lines with `pPOC`,
  `pVAH`, `pVAL` and `pVWAP` tags
- Naked POCs from the last seven days — POCs no later day (or today so far)
  traded back to — as dotted lines tagged `nPOC MM/DD`
- Levels outside the visible ladder are pinned to the top or bottom edge with
  an arrow and their price
- Built from Binance 5-minute klines (perpetual or spot to match the market),
  so they cover full days from the first load. VWAP is exact (quote ÷ base
  volume); the profile spreads each bar's volume evenly across its range, so
  POC and value area are approximations. Not available for Forex

### Traded-volume heatmap

- Enabled by default in the Liquidity workspace; toggle it from the footprint header
- Shows the relationship between traded volume and price
- Uses a typed-array time and price grid internally
- Paints incremental updates to an offscreen canvas
- Clips intensity near the upper percentile so one large trade does not
  dominate the entire chart
- Drawn in the theme's text colour at an opacity that rises with volume, so
  thin levels nearly vanish and heavy levels read as soft bands
- Combines venue data when an aggregate crypto selection is active

The heatmap represents executed volume. It is not a resting-order-book
visualization.

### Session profile and KPI strip

- Buy/sell split volume profile with value area (70%) shading and POC
- A single-row KPI strip: session range, VWAP (σ and distance), POC and value
  area, delta and buy share; on perpetuals, open interest with its 5-minute
  change and positioning regime, funding with a countdown to the next
  settlement (annualized rate and per-venue rates in the tooltip) and
  mark-vs-index basis; then volume, realized volatility, trades per second and
  volume z-score
- The strip never wraps: as it narrows, trades/s and volume z drop out first,
  then volume, realized volatility and basis; anything still too wide scrolls

### Order book

- Price ladder with per-level size bars and cumulative depth shading
- Consolidated (multi-venue) or primary-venue source
- Raw or grouped price levels
- Liquidity-wall highlighting, spread in price and basis points, microprice
- Crossed consolidated books are labelled instead of showing a negative spread
- Resting bid/ask balance meter

### Time & sales

- Newest-first tape with millisecond timestamps, tick direction and venue
- Size filters relative to the session average print (≥2×, ≥5×, ≥10×)
- Block prints highlighted by size
- Aggressor buy/sell split over recent prints
- Liquidations interleaved as tagged rows (`LIQ L` / `LIQ S`), with a
  liquidations-only filter on perpetual markets

### Order book imbalance

The OBI panel displays the relative balance between bid and ask liquidity:

```text
OBI = (bid liquidity - ask liquidity) / (bid liquidity + ask liquidity)
```

The value ranges from -1 to +1. Positive values indicate greater bid
liquidity, negative values indicate greater ask liquidity, and zero indicates
balance.

### Market depth

- Cumulative bid and ask step curves on a symmetric window around the mid
- Resting size within ±10 bp and bid/ask ratios at 10 bp and 25 bp
- Crosshair price inspection

### Cumulative delta

- Session CVD at 1s/5s/15s/1m resolution with price overlay
- One-minute CVD and price change with a divergence flag
- **Spot/Perp** view: the coin's aggressive flow split into spot and
  perpetual markets, summed across every venue that lists it (whichever market
  the terminal shows), in USD on one shared scale, rebased to the window start
- 5-minute spot and perp net flow, the driving market (one side's net flow at
  least 1.5× the other's: spot-led, perp-led or balanced) and a divergence flag
  when they push in opposite directions. Spot-led moves tend to be real demand;
  perp-led moves are leverage that unwinds more easily
- Builds from when the view is opened; live only (pauses during replay), not
  for FX

### Volume z-score

Executed volume is bucketed into fixed 1-second flow bars and resampled to the
selected bar size. Each bar is scored against the **preceding** N bars:

```text
z = (Vₜ − mean(Vₜ₋ₙ … Vₜ₋₁)) / std(Vₜ₋ₙ … Vₜ₋₁)
```

This measures unusual participation. It is not a volatility measure. Earlier
versions showed a per-trade quantity z-score under a "Volatility" label. That
has been replaced by this time-bucketed volume z-score and a separate realized
volatility study.

### Realized volatility

- Rolling close-to-close realized volatility from log returns of fixed time
  bars, annualized (`RV = √(mean r²) · √(bars per year)`; 365-day year for
  crypto, 260-day year for FX)
- Session percentile and regime (compressed, normal, elevated, extreme)
- ATR(14) on footprint candles, live range relative to ATR, and Parkinson
  high-low volatility

### Liquidations (perpetuals)

Forced closes from the venues that publish a public liquidation stream:
Binance, Bybit, OKX, Deribit, Gate and Kraken. Bitget, Hyperliquid, KuCoin and
HTX do not publish one, and the panel lists them as having no feed.

- Long liquidations (forced sells) above the zero line, short liquidations
  (forced buys) below, in quote notional per 15s / 1m / 5m bucket
- Price overlay, 5-minute long and short totals and the largest liquidation
- Quiet / Active / Cascade state; a cascade is a latest bucket at least 5× the
  median non-empty bucket
- Records older than 60 seconds on arrival (OKX replays its last known
  liquidation) and duplicates are discarded

**Heatmap** view: estimated liquidation levels by price and time, in the style
of public liquidation heatmaps. Exchanges don't publish where open positions
would be liquidated, so the levels are modelled from Binance USD-M history
(`klines` and `openInterestHist`) over a 12h, 24h, 3d or 7d window:

- When open interest rises during a bar, the new positions are split into
  longs and shorts by the bar's taker buy share and spread over 10× / 25× /
  50× / 100× leverage; each tier's liquidation price is derived from the entry
- A level stays until price trades through it and shrinks in proportion when
  open interest falls
- Brighter bands are larger clusters; live liquidations are drawn on top, and a
  right-edge profile shows what is waiting now (longs red, shorts green)
- Footer: the largest short cluster above price, the largest long cluster below
  and which side has more waiting. Coins without a Binance perpetual show a
  notice instead

### Open interest, funding and basis (perpetuals)

- Open interest summed across the selected perpetual venues, sampled once a
  second, with price overlay. The set of summed venues is fixed once every
  venue has reported (or after 15 seconds), so a slow venue does not add a
  step to the series
- Funding: the venue's native rate and interval for a single venue; for an
  aggregate, the open-interest-weighted rate restated to an 8-hour interval
  (Hyperliquid funds hourly, some Binance symbols every 4 hours)
- Basis: perpetual mark price relative to the venue's spot index, in basis
  points
- Positioning regime over a 1m / 5m / 15m window:

| Price | Open interest | Regime |
| --- | --- | --- |
| Up | Up | New longs |
| Up | Down | Short covering |
| Down | Up | New shorts |
| Down | Down | Long unwind |

Moves under 0.05% in price or 0.1% in open interest count as flat
("Balanced").

| Venue | Open interest | Funding | Mark / index | Liquidations |
| --- | --- | --- | --- | --- |
| Binance | REST poll (5s) | `markPrice` stream | `markPrice` stream | `forceOrder` stream |
| Bybit | `tickers` | `tickers` | `tickers` | `allLiquidation` |
| OKX | `open-interest` | `funding-rate` | `mark-price`, `index-tickers` | `liquidation-orders` |
| Bitget | `ticker` | `ticker` | `ticker` | — |
| Hyperliquid | `activeAssetCtx` | `activeAssetCtx` (hourly) | mark / oracle price | — |
| Deribit | `ticker` (USD, converted) | `funding_8h` | `ticker` | `liquidation` flag on trades |
| Gate | `futures.tickers` | `futures.tickers` | `futures.tickers` | `futures.public_liquidates` |
| KuCoin | REST poll (10s) | `/contract/instrument` | `/contract/instrument` | — |
| Kraken | `ticker` | `ticker` (hourly) | `ticker` | liquidation fills on `trade` |
| HTX | REST poll (10s) | REST poll (10s) | — | — |

Binance USD-M routes streams by category: trades, mark price and liquidations
are served from `/market` and partial depth from `/public`; the Siebly SDK
routes each topic to the right one. Perpetual sizes quoted in contracts (OKX,
Gate, KuCoin, HTX) are converted to base units with each contract's size.

### 3D surfaces

The **3D Surfaces** switch in the top bar replaces the workspace with a
full-window 3D view. The live feed (or a replay) keeps running, and each
surface adds a column every second, with up to 30 minutes kept. The X axis is
always time.

| Surface | Y axis | Z axis | Source | Use |
| --- | --- | --- | --- | --- |
| Order book liquidity | Distance from mid (±10 to ±100 bps) | Cumulative resting notional | Live: every venue's book, summed | Slippage estimation, spoofing (walls that come and go) |
| Liquidation clusters | Price (±1 to ±10%) | Estimated liquidation notional | Model (see below) | Cascade levels and stop-hunt targets |
| Funding & basis | Venue | Funding APR, or mark premium in bps | Live, per venue | Delta-neutral carry, cross-venue arbitrage |
| OI / volume profile | Price bins | Net Δ open interest, volume or delta | Live | Accumulation vs. distribution |

- **Liquidation clusters are an estimate.** Exchanges do not publish open
  positions. Each second's rise in open interest opens longs and shorts at
  that price, spread across 10× / 25× / 50× / 100× leverage with a 0.4%
  maintenance margin and leaning toward the second's aggressor. A fall in open
  interest shrinks every level evenly, and price trading through a level
  clears it. The map starts empty and builds from when you connect.
- **Funding & basis** restates each venue's current (predicted) funding to an
  annual yield, or shows (mark − index) / index. Dated futures are not
  streamed, so there is no expiry-tenor axis. Select All perps to compare
  every venue; a single venue shows one ribbon.
- **OI / volume profile** places each second's change in open interest at the
  prices that traded in that second, in proportion to their volume. Cumulative
  mode builds the profile over the window; per-slice mode shows each slice on
  its own. Δ OI needs a perpetual market; volume and delta also work on spot.
- Stats above each plot: bid / ask depth, imbalance and 30-second depth change;
  the largest long and short clusters; the highest, lowest and spread of
  funding across venues; and the peak level and window total of the profile.
- Controls: time window (2m / 5m / 15m / 30m), linear or √ height, camera
  presets (3D, Top for a heatmap view, Front, Side) and a slow rotate. Drag to
  orbit, scroll to zoom, double-click to reset, and hover for exact values.
  How each surface is built is behind the ⓘ icon next to its title.
- Rendered with WebGL2 and no extra dependencies; browsers without WebGL2 show
  a message instead.

### Alerts

The **Alerts** menu (bell) turns rules on per browser:

| Rule | Fires when |
| --- | --- |
| VWAP cross | Price moves to the other side of the session VWAP |
| Value area edge | Price crosses VAH or VAL |
| Volume spike | A completed 5-second bar's volume z-score reaches 2σ / 3σ / 4σ |
| Stacked imbalance | A new stack appears in the live candle (Indicators ratio and size) |
| Block print | A print reaches 10× – 100× the session average |
| CVD divergence | The 1-minute CVD and price change disagree in sign (both moves material) |
| Large liquidation | A forced close of at least $100K / $250K / $1M (perpetuals) |
| Absorption | An absorption marker is confirmed (see below) |
| Iceberg | An iceberg marker is confirmed (see below) |

Crossing rules wait for 50 session trades and repeat at most once per cooldown
(10 s – 5 min). Alerts appear as toasts and in the menu's log, with an optional
chime (Web Audio) and optional browser notifications when the terminal is not
the focused window. With notifications on, the feed keeps running in a hidden
tab instead of pausing.

### Recording and replay

- **Rec** records the live normalized stream — every trade and liquidation,
  order-book snapshots (top 25 levels, twice a second per venue) and
  derivatives state (once a second per venue) — to this browser's IndexedDB in
  one-second chunks, up to two hours per recording
- Changing the symbol, venue or timeframe ends the recording; a recording cut
  short by closing the tab stays playable and is marked interrupted
- **Replay** lists saved sessions; playback feeds the events back through the
  same engine on a virtual clock at 1×, 5× or 20×, with pause, restart and
  click-to-seek (← / → step 10 s). The live feed is disconnected and the market
  pickers are locked until you exit
- Recording and replay keep running in a hidden tab

### Export

The **Export** menu downloads:

- CSV: footprint candles, footprint levels (bid / ask volume per price per
  candle), the session profile, time & sales (last 20,000 prints),
  liquidations and open interest — times in UTC ISO and epoch milliseconds,
  oldest first
- PNG: the footprint chart, or every chart panel composited into one image

### Workspace controls

- Market switching between crypto Perp, crypto Spot, FX and US Perp (US
  stock and ETF perpetuals, grouped as Stocks, ETFs, Leveraged ETFs and
  Pre-IPO in the instrument picker)
- Crypto spot and perpetual market selection. Switching keeps the selected
  exchange (Bybit Perp → Bybit Spot, All perps → All spot); when the exchange
  has no such market (Hyperliquid and Deribit have no spot, Coinbase no
  perpetuals) or does not list the coin there, that side of the switch is
  disabled with a tooltip explaining why
- Supported venue selection for crypto; exchanges without the selected market
  or coin are listed but disabled
- Currency-pair selection for Forex
- Timeframe selection from one minute to four hours
- Workspace presets for order-flow, liquidity, and volatility workflows
- Terminal / 3D Surfaces view switch (persisted in the browser)
- Theme selection (persisted in the browser); the default Obsidian theme is
  monochrome glass, and every theme shares the glass material
- Studies dock that starts folded into one bar listing its studies; click it
  to expand, and use the Hide studies tab to fold it again (persisted)
- Panel visibility menu (persisted in the browser)
- Pointer-based panel resizing from visible borders
- Responsive single-column layout on smaller screens
- First-visit bug-report dialog with issue and direct-message options

## Supported markets

### Crypto instruments

122 coins quoted in USDT, plus gold and silver perpetuals. The catalog in
`lib/config/coinListings.ts` is generated from live venue tickers: a coin's
perpetual market is listed when it trades with real 24h volume (≥ $2M per
venue) on at least three perpetual venues, and its spot market when at least
two of Binance, Bybit, OKX and Coinbase trade it (≥ $0.5M per venue). Gate,
KuCoin, Kraken and HTX join a coin's existing markets where their own volume
clears the same thresholds. Deribit covers BTC and ETH inverse perpetuals
only. When a venue does not list the selected coin it is disabled in the
venue picker and left out of the aggregate automatically.

Coin and exchange logos are bundled in `public/coins` and `public/venues`
(from the MIT-licensed web3icons set). Coins without a bundled mark use a
monogram badge.

### Crypto venues

| Venue | Perpetual | Spot | Data via |
| --- | --- | --- | --- |
| Binance | USD-M | ✓ | Siebly `binance` |
| Bybit | Linear | ✓ | Siebly `bybit-api` |
| OKX | Swap | ✓ | Siebly `okx-api` |
| Bitget | USDT-M | ✓ | Siebly `bitget-api` |
| Gate | USDT | ✓ | Siebly `gateio-api` |
| KuCoin | USDT-M | ✓ | Siebly `kucoin-api` |
| Kraken | `PF_` multi-collateral | ✓ (BASE/USD) | Siebly `@siebly/kraken-api` |
| HTX | Linear swap | ✓ | Siebly `@siebly/htx-api` |
| Hyperliquid | ✓ | — | Siebly `@siebly/hyperliquid-api` |
| Coinbase | — | Advanced Trade | Siebly `coinbase-api` |
| Deribit | BTC / ETH inverse | — | Direct WebSocket (no Siebly SDK) |

### US stock perpetuals

The **US Perp** market lists perpetual futures on US-listed stocks and ETFs
(leveraged ETFs in their own group) plus pre-IPO names such as Anthropic,
SpaceX and OpenAI. They trade around the clock on crypto venues with real
aggressor-side prints, so the footprint, delta, open interest, funding,
liquidations and the liquidation heatmap all work as they do for coins.

| Venue | Contract example | Notes |
| --- | --- | --- |
| Binance | `TSLAUSDT` | Klines and open interest for prior sessions and the heatmap |
| Bybit | `TSLAUSDT` | AMD is `AMDSTOCKUSDT` |
| OKX | `TSLA-USDT-SWAP` | |
| Bitget | `TSLAUSDT` | |
| Gate | `TSLA_USDT` | |
| KuCoin | `TSLAUSDTM` | |
| HTX | `TSLAX-USDT` | Stock contracts carry an X suffix |
| Hyperliquid (xyz) | `xyz:TSLA` | The HIP-3 "xyz" market |

- Stocks use their own symbol namespace inside the app (`TSLA.US`), so a
  stock never collides with a coin of the same ticker (QNT and STX are both)
  and no crypto path picks one up. Only the adapter factory turns `TSLA.US`
  into each venue's contract symbol.
- A **US session** chip in the stats bar shows the cash-market phase in New
  York time (pre-market, regular hours, after-hours, overnight, closed) and
  when it changes, with NYSE holidays and 1 p.m. early closes for 2026–2028.
- Prior-session levels for stocks come from the regular session (09:30 to
  16:00 ET), the levels stock traders watch, instead of the UTC day.
- Stocks have no spot market here, so the Spot vs Perp CVD says so.

The catalog is generated, not hand-edited. `scripts/generate-stock-listings.mjs`
reads every venue's public instruments and 24h tickers, keeps US names
(Binance EQUITY or KuCoin US.\* classification, or the pre-IPO allowlist) that
trade at least $1M a day on two venues or $20M on one, and writes
`lib/config/stockListings.ts` with each venue's own contract symbol. Display
names come from a reviewed table in the script; a ticker without one shows the
ticker alone.

```bash
node scripts/generate-stock-listings.mjs --report   # preview, writes nothing
node scripts/generate-stock-listings.mjs            # regenerate the catalog
node scripts/fetch-stock-logos.mjs                  # refresh logos after it
```

Stock logos are bundled in `public/stocks`. `scripts/fetch-stock-logos.mjs`
takes each one from a venue that lists the contract (Hyperliquid, then OKX,
then Gate), so the logo matches the instrument even where a ticker is also a
coin, and falls back to the NVSTly ticker logo set for a short reviewed list.
SVGs are checked to be inert before they are bundled. Tickers with no
confirmed logo keep a monogram. Logos are trademarks of their owners, shown
only to identify the instrument.

### Forex

Forex currently uses Finnhub as the internal data source. The provider is not
selectable in the user interface. Users choose only the currency pair.

20 pairs are available: the seven majors (EUR/USD, GBP/USD, USD/JPY,
USD/CHF, AUD/USD, USD/CAD, NZD/USD) and 13 crosses and exotics that the stream
was observed to tick (`FOREX_SYMBOLS` in `lib/config/venues.ts`). Gold and
silver are offered as perpetual order flow instead, because their Finnhub
ticks are too sparse.

Forex subscriptions use Finnhub's OANDA symbol namespace internally. For
example, EUR/USD is subscribed as `OANDA:EUR_USD`.

## Forex data model

Finnhub's browser WebSocket stream provides Forex trade ticks but does not
provide a full exchange-native level-2 order book for these pairs. The
application therefore:

- Normalizes each tick into the common trade structure
- Classifies tick direction using price movement
- Builds a responsive bid and ask quote proxy for the shared book pipeline
- Derives OBI and depth visuals from that quote proxy
- Uses tick count as volume for the volume z-score ("tick volume")

Forex OBI and depth should therefore be interpreted as quote-flow indicators,
not as a complete view of all resting liquidity across the foreign-exchange
market.

Forex market hours are enforced using New York time. The application considers
the market open from Sunday at 17:00 through Friday at 17:00. When the market
is closed, the connection status reports the closed state and stale quotes are
not passed into analytics.

## Requirements

- Node.js 20 or newer
- npm
- A Finnhub API key for Forex mode
- Network access to the selected WebSocket market-data feeds

Crypto feeds need no API keys: every venue uses public market data only.
KuCoin and HTX send no CORS headers on their REST APIs, so two small route
handlers (`app/api/kucoin`, `app/api/htx`) relay a fixed allowlist of public
calls (KuCoin's WebSocket token, contract sizes, open interest and funding).
Run the app with its server (`npm run start`, Docker or a host such as Vercel);
a static export would leave those two venues without data.

## Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/zadescoxp/order-flow-screener.git
cd order-flow-tracker
npm install
```

## Environment configuration

Create a local environment file:

```bash
cp .env.example .env.local
```

If `.env.example` is not present in your checkout, create `.env.local`
manually and add:

```bash
NEXT_PUBLIC_FINNHUB_API_KEY=your_finnhub_api_key
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

`NEXT_PUBLIC_SITE_URL` sets canonical links and the absolute URLs of the
Open Graph and X/Twitter share images (rendered from `app/opengraph-image.tsx`
and `app/twitter-image.tsx`). On Vercel it is detected automatically.

Never commit `.env.local`, API keys, or other credentials. The key is exposed
to the browser because the Finnhub stream is opened from the client. Use a
restricted development key and follow Finnhub's account and usage policies.

More Forex-specific details are available in
[docs/forex_setup.md](./docs/forex_setup.md).

## Development

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Create a production build:

```bash
npm run build
```

Start the production server after building:

```bash
npm run start
```

Run the test suite:

```bash
npm test
```

Run the linter:

```bash
npm run lint
```

## Docker

The `Dockerfile` builds a production image and runs `next start` as the
unprivileged `node` user on port 3000. Application config is unchanged.

`NEXT_PUBLIC_FINNHUB_API_KEY` and `NEXT_PUBLIC_SITE_URL` are inlined when the
image is built. Changing them later requires a new build. Restarting the
container does not change them. Leave the Finnhub key empty to run crypto
mode only. Set `NEXT_PUBLIC_SITE_URL` to the public origin you will open in
the browser, including the port if it is not 80 or 443. That value is used
for canonical links and share-image URLs.

The image does not read `.env.local`. Those files stay out of the build
context. Pass the values as build arguments. Do not push an image that
contains a real Finnhub key to a public registry. The key is part of the
client bundle, the same as in a normal production build.

Build and run with the values from `.env.local`:

```bash
set -a
. ./.env.local
set +a

docker build \
  --build-arg NEXT_PUBLIC_FINNHUB_API_KEY \
  --build-arg NEXT_PUBLIC_SITE_URL \
  -t order-flow-tracker .

docker run --rm -p 3000:3000 order-flow-tracker
```

`--build-arg NAME` with no `=` uses the variable already exported in the
shell. A build with neither variable set still succeeds. Forex stays
disabled, and the site URL defaults to `http://localhost:3000`.

Open [http://localhost:3000](http://localhost:3000).

To publish the container on another port, set `PORT` and map that same port:

```bash
docker run --rm -p 8080:8080 -e PORT=8080 order-flow-tracker
```

The base image is `node:22-alpine`, which satisfies the Node.js 20 or newer
requirement. Docker BuildKit is required because the build caches npm and
Next.js build files across runs. Docker Desktop enables BuildKit by default.

## Using the terminal

1. Choose Perp, Spot, FX or US Perp in the Market selector.
2. Choose an instrument from the Instrument selector.
3. Select a timeframe.
4. For Crypto and US Perp, choose a venue or the all-venue aggregate. Forex
   uses the internal Finnhub source automatically.
5. Pick a workspace (Order Flow, Liquidity, Volatility), then fine-tune
   panels from the Panels menu.
6. In the footprint, switch cell modes, toggle the session Profile and the
   traded-volume Heatmap, drag the price or time axis to scale, and use Live
   (or double-click) to follow price.
7. Hover any chart, ladder row or print for details.
8. Click the Studies bar to expand the studies dock, then drag panel borders
   to resize it, the sidebar and sidebar panels.
9. Use the theme selector to change the visual theme without changing
   analytical behavior.

The connection status strip reports the current data-source state. A venue
goes live once the exchange acknowledges the subscription. The Siebly SDKs
send heartbeats and reconnect a dead or dropped socket automatically, then
resubscribe; order books wait for a fresh snapshot before they are shown
again.

## Project structure

```text
app/
  page.tsx                 Application entry point
  globals.css              Global layout and theme styles

components/
  Terminal.tsx             Main terminal shell and panel layout
  TopBar.tsx               Market, workspace and panel controls
  SurfacesView.tsx         3D surfaces view, controls and hover tooltip
  MarketStatsBar.tsx       Session hero card (price and key stats)
  FootprintChart.tsx       Footprint, session profile, VWAP and heatmap
  OrderBook.tsx            Order-book ladder
  OBIPanel.tsx             Order-book imbalance gauge and history
  TimeAndSales.tsx         Time & sales tape
  CVDPanel.tsx             Cumulative volume delta
  VolumeZScorePanel.tsx    Volume z-score study
  VolatilityPanel.tsx      Realized volatility, ATR and Parkinson
  OpenInterestPanel.tsx    Open interest, price overlay and regime
  LiquidationsPanel.tsx    Liquidations per bucket and cascade state
  DepthOfMarket.tsx        Cumulative depth chart
  StatusBar.tsx            Feed health, lag and clock
  Logo.tsx                 orderflow mark, wordmark and GitHub icon
  AssetLogo.tsx            Coin, stock and venue logos with monogram fallback
  IndicatorsMenu.tsx       Footprint indicator settings
  AlertsMenu.tsx           Alert rules, delivery and log
  AlertToasts.tsx          Alert toasts
  RecordingsMenu.tsx       Record button and saved-session list
  ReplayBar.tsx            Replay transport (play, speed, seek, exit)
  ExportMenu.tsx           CSV and PNG export
  VenuesPanel.tsx          Cross-venue price, flow and lead / lag
  ui/                      Shared primitives (cards, pills, menus) and icons

hooks/
  useCanvas.ts             DPR-aware canvas hook and theme palette
  useNow.ts                Ticking clock for countdowns and rolling windows
  useMarketNow.ts          Wall clock live, virtual clock during replay
  useAlerts.ts             Builds alert snapshots and delivers alerts
  usePriorSessions.ts      Fetches klines for prior-session levels
  useSpotPerpFlow.ts       Spot and perp trade streams for the split CVD
  useLiquidationHistory.ts Binance klines and open interest for the heatmap

lib/config/
  instruments.ts           Crypto instrument catalog and logo map
  stocks.ts                US stock perp namespace, venue mapping and the
                           New York cash-session clock
  stockListings.ts         Generated US stock perp catalog
  stockLogos.ts            Generated stock logo map (files in public/stocks)

scripts/
  generate-stock-listings.mjs  Builds the US stock perp catalog from venue APIs
  fetch-stock-logos.mjs        Bundles a logo per listed stock

app/api/
  kucoin/route.ts          Relays KuCoin's public WS token and contract details
  htx/route.ts             Relays HTX contract size, open interest and funding

lib/adapters/
  siebly.ts                Shared Siebly SDK lifecycle (acks, reconnects,
                           snapshot gating, stale watchdog, shutdown)
  binance.ts, bybit.ts, okx.ts, bitget.ts, coinbase.ts, hyperliquid.ts,
  gate.ts, kucoin.ts, kraken.ts, htx.ts
                           One adapter file per exchange
  book.ts                  Shared order-book helpers
  exchanges.ts             Deribit adapter and the adapter factory
  forex.ts                 Finnhub Forex adapter
  capabilities.ts          Venue, symbol and market capability checks

lib/shims/
  https.browser.js         Browser stand-ins for the Node modules the SDKs
  crypto.browser.js        import for REST and private signing (unused here)

lib/engine/
  orderFlowEngine.ts       Candle, footprint, volume profile and OBI logic
  analytics.ts             Flow bars, volume z-score, realized volatility,
                           ATR, Parkinson, session VWAP and tick sizing
  alerts.ts                Alert monitor and CVD divergence
  imbalance.ts             Imbalance and stacked-imbalance rules
  depthHistory.ts          One-second resting-liquidity snapshots
  microstructure.ts        Absorption and iceberg detectors
  venues.ts                Per-venue buckets and lead / lag
  priorSessions.ts         Prior-day levels and naked POCs from klines
  derivatives.ts           Open interest, funding, basis, regime and
                           liquidation aggregation
  surfaces.ts              One-second columns and frames for the 3D
                           surfaces, including the liquidation model
  spotPerpCvd.ts           Spot vs perp CVD bars, leader and divergence
  liquidationLevels.ts     Estimated liquidation levels for the heatmap

lib/managers/
  marketDataManager.ts     Adapter lifecycle and analytics dispatch

lib/store/
  terminalStore.ts         Session market data and terminal settings
  uiStore.ts               Shared UI settings
  alertStore.ts            Alert settings (persisted) and log

lib/recording/
  recorder.ts              Writes the event stream to storage in chunks
  player.ts                Replays a recording on a virtual clock
  storage.ts               IndexedDB storage (in-memory for tests)

lib/render/
  liquidityHeatmap.ts      Offscreen grid renderer for the depth heatmap
  surface3d.ts             WebGL2 surface mesh, camera and picking
  liquidationHeatmap.ts    Colour ramp and painter for the liquidation heatmap

lib/export/
  csv.ts                   CSV builders
  download.ts              Downloads and canvas snapshots

docs/
  forex_setup.md            Forex connection and symbol details

Dockerfile                   Production image
.dockerignore                Files excluded from the image build
```

## Design and implementation notes

The application uses a per-session market store so the terminal can process
live market data without putting exchange-specific state directly into
presentational components. The manager batches high-frequency updates before
dispatching them to the store.

Canvas-based panels use `ResizeObserver` to adapt to their containing panel.
Panel resizing is handled by pointer-driven split handles, with minimum and
maximum dimensions to keep the analytics readable.

Theme colors are defined as CSS variables and are reused by charts, panels,
heatmaps, status indicators, and controls.

## Troubleshooting

### The connection stays in an error state

Check the browser console and confirm that `.env.local` contains a valid
`NEXT_PUBLIC_FINNHUB_API_KEY` for Forex mode. Restart the development server
after changing environment variables.

### KuCoin or HTX never go live

These two venues fetch a token or contract details through the app's own
`/api/kucoin` and `/api/htx` routes. Make sure the app runs with its server
(`npm run dev`, `npm run start` or Docker) and that the server can reach
`api.kucoin.com`, `api-futures.kucoin.com` and `api.hbdm.com`.

### Forex prices are not updating

Confirm that the selected pair is one of the supported pairs and that Forex
market hours are open. The terminal does not process stale ticks while the
market is closed.

### OBI or depth appears limited in Forex mode

Finnhub provides trade ticks rather than a complete level-2 Forex order book.
Forex depth and OBI are therefore derived from the normalized quote proxy
described in the Forex data model section.

### A panel is not visible

Check the active workspace and the Panels menu. Panel choices are saved in the
browser, so clear the `oft-ui-preferences` local-storage key to restore the
defaults.

### The layout looks incorrect after a browser resize

Reload the page after resizing the browser window. Canvas panels use
`ResizeObserver` and will recalculate their dimensions when their containers
change.

## Contributing

Contributions are welcome. Before opening a pull request:

1. Create a focused feature branch.
2. Keep changes limited to the relevant feature or bug.
3. Run the test suite, build, and linter.
4. Explain data-source or analytics changes in the pull request description.
5. Do not include credentials, generated build output, or local environment
   files.

For bugs, include the selected market, venue or currency pair, timeframe,
browser, reproduction steps, and relevant console errors. Do not include API
keys in reports.

## Market data by Siebly

<a href="https://siebly.io">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/siebly-logo-dark.svg">
    <img alt="Siebly" src="docs/media/siebly-logo-light.svg" width="220">
  </picture>
</a>

Crypto market data is sourced through [Siebly](https://siebly.io)'s
open-source JavaScript SDKs for crypto exchange APIs
([github.com/sieblyio](https://github.com/sieblyio)): `binance`, `bybit-api`,
`okx-api`, `bitget-api`, `gateio-api`, `kucoin-api`, `coinbase-api`,
`@siebly/kraken-api`, `@siebly/htx-api` and `@siebly/hyperliquid-api`. They
handle each exchange's WebSocket connection, heartbeats, reconnects and
resubscription; this terminal normalizes the data and runs the analytics.
The SDKs are MIT licensed. The Siebly logo belongs to Siebly and is used here
for attribution.

## License

Apache License 2.0.
