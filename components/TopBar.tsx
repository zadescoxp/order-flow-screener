"use client";

import Link from "next/link";
import { useFitDensity } from "@/hooks/useFitDensity";
import { useSessionStore } from "@/lib/session/SessionContext";
import type { PanelVisibility, Timeframe, ToolProfile, Venue, VenueSelection } from "@/lib/types/market";
import { FOREX_SYMBOLS } from "@/lib/config/venues";
import { THEME_OPTIONS, type Theme } from "@/lib/theme";
import { venueForMarket, venuesForSelection, venueSupports } from "@/lib/adapters/capabilities";
import { ALL_ASSETS, METALS, venuesWithData } from "@/lib/config/instruments";
import { FOREX_GROUPS } from "@/lib/config/venues";
import { DEFAULT_STOCK_SYMBOL, displaySymbol, isStockSymbol, STOCK_GROUP_LABEL, stockSymbol, stockVenues } from "@/lib/config/stocks";
import { STOCK_LISTINGS, type StockKind } from "@/lib/config/stockListings";
import { AssetLogo, VenueLogo } from "@/components/AssetLogo";
import { Picker, type PickerOption } from "@/components/ui/Picker";
import { useUIStore } from "@/lib/store/uiStore";
import { GitHubIcon, REPO_URL, Wordmark } from "@/components/Logo";
import { Icon } from "@/components/ui/Icons";
import { Menu, MenuCheckbox, MenuSection, Segmented, Select } from "@/components/ui/Primitives";
import AlertsMenu from "@/components/AlertsMenu";
import RecordingsMenu from "@/components/RecordingsMenu";
import ExportMenu from "@/components/ExportMenu";
import LayoutMenu from "@/components/LayoutMenu";
import { useLayoutStore } from "@/lib/store/layoutStore";
import { isGridPanelId } from "@/lib/layout/gridPanels";

const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: "1m", label: "1m" }, { value: "5m", label: "5m" }, { value: "15m", label: "15m" },
  { value: "30m", label: "30m" }, { value: "1h", label: "1H" }, { value: "4h", label: "4H" },
];
const PROFILES: { value: ToolProfile; label: string; title: string }[] = [
  { value: "order-flow", label: "Order Flow", title: "Footprint, tape, CVD and volume z-score" },
  { value: "liquidity", label: "Liquidity", title: "Order book, depth, imbalance and traded-volume heatmap" },
  { value: "volatility", label: "Volatility", title: "Realized volatility, volume z-score and tape" },
];
const VENUES: Record<"perpetual" | "spot", { value: Venue; label: string }[]> = {
  perpetual: [
    { value: "binance-futures", label: "Binance" }, { value: "bybit-futures", label: "Bybit" },
    { value: "okx-futures", label: "OKX" }, { value: "hyperliquid", label: "Hyperliquid" },
    { value: "bitget-futures", label: "Bitget" }, { value: "deribit", label: "Deribit" },
    { value: "gate-futures", label: "Gate" },
    { value: "kucoin-futures", label: "KuCoin" },
    { value: "kraken-futures", label: "Kraken" },
    { value: "htx-futures", label: "HTX" },
  ],
  spot: [
    { value: "binance-spot", label: "Binance" }, { value: "coinbase-spot", label: "Coinbase" },
    { value: "okx-spot", label: "OKX" }, { value: "bybit-spot", label: "Bybit" }, { value: "bitget-spot", label: "Bitget" },
    { value: "gate-spot", label: "Gate" },
    { value: "kucoin-spot", label: "KuCoin" },
    { value: "kraken-spot", label: "Kraken" },
    { value: "htx-spot", label: "HTX" },
  ],
};
// The top bar's market switch. "US Perp" is a perpetual market (marketType
// "perpetual") whose symbols are US stocks and ETFs ("TSLA.US").
type MarketChoice = "perpetual" | "spot" | "forex" | "us-perp";
const STOCK_GROUP_ORDER: StockKind[] = ["stock", "etf", "leveraged-etf", "pre-ipo"];
const CRYPTO_DEFAULT = "BTCUSDT";

const PANEL_ITEMS: { key: keyof PanelVisibility; label: string; hint: string; group: "Chart" | "Studies" | "Sidebar" }[] = [
  { key: "volumeProfile", label: "Session profile", hint: "Volume by price beside the footprint", group: "Chart" },
  { key: "heatmap", label: "Traded-volume heatmap", hint: "Executed volume by price", group: "Chart" },
  { key: "cvd", label: "Cumulative delta", hint: "CVD, or spot vs perp CVD split", group: "Studies" },
  { key: "volumeZ", label: "Volume z-score", hint: "Unusual participation", group: "Studies" },
  { key: "openInterest", label: "Open interest", hint: "OI with price and regime (perps)", group: "Studies" },
  { key: "liquidations", label: "Liquidations", hint: "Forced closes, or estimated liquidation heatmap (perps)", group: "Studies" },
  { key: "venues", label: "Venues", hint: "Price, flow and lead / lag by venue", group: "Studies" },
  { key: "volatility", label: "Realized volatility", hint: "RV, ATR, Parkinson", group: "Studies" },
  { key: "depthOfMarket", label: "Market depth", hint: "Cumulative liquidity curve", group: "Studies" },
  { key: "orderBook", label: "Order book", hint: "Price ladder", group: "Sidebar" },
  { key: "obi", label: "Book imbalance", hint: "OBI gauge and history", group: "Sidebar" },
  { key: "timeSales", label: "Time & sales", hint: "Executed prints", group: "Sidebar" },
];

export default function TopBar() {
  // 0: full labels · 1: icon-only tools · 2: compact Contribute · 3: two rows.
  const { ref: topbarRef } = useFitDensity<HTMLElement>(3);
  const symbol = useSessionStore((s) => s.symbol);
  const venue = useSessionStore((s) => s.venue);
  const marketType = useSessionStore((s) => s.marketType);
  const timeframe = useSessionStore((s) => s.timeframe);
  const setSymbol = useSessionStore((s) => s.setSymbol);
  const setVenue = useSessionStore((s) => s.setVenue);
  const setSelectedVenues = useSessionStore((s) => s.setSelectedVenues);
  const setMarketType = useSessionStore((s) => s.setMarketType);
  const setTimeframe = useSessionStore((s) => s.setTimeframe);
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const panels = useUIStore((s) => s.panels);
  const toolProfile = useUIStore((s) => s.toolProfile);
  const setToolProfile = useUIStore((s) => s.setToolProfile);
  const setPanelVisible = useUIStore((s) => s.setPanelVisible);
  const view = useUIStore((s) => s.view);
  const setView = useUIStore((s) => s.setView);
  const layoutMode = useLayoutStore((s) => s.mode);
  const gridLayout = useLayoutStore((s) => s.layout);
  const addGridPanel = useLayoutStore((s) => s.addPanel);
  const removeGridPanel = useLayoutStore((s) => s.removePanel);
  // During a replay the market is fixed by the recording.
  const replaying = useSessionStore((s) => s.replay !== null);

  const isForex = marketType === "forex";
  const isStock = isStockSymbol(symbol);
  const market: MarketChoice = isStock ? "us-perp" : marketType;
  // Metals picked from the FX list open their aggregated perpetual (real order flow).
  const METAL_PREFIX = "metal:";
  const coinOption = (asset: (typeof ALL_ASSETS)[number], kind: "perpetual" | "spot"): PickerOption<string> => {
    const value = `${asset.base}USDT`;
    const venues = venuesWithData(value, kind).length;
    return {
      value,
      label: asset.kind === "metal" ? `${asset.base}/USDT` : value,
      sub: asset.name,
      // Common spellings: "BTCUSD", and for metals "XAUUSD" / "XAUSD".
      keywords: `${asset.base} ${asset.name} ${asset.base}USD${asset.kind === "metal" ? ` ${asset.base}SD` : ""}`,
      icon: <AssetLogo symbol={value} size={22} />,
      group: asset.kind === "metal" ? "Metals" : "Crypto",
      trailing: `${venues} venue${venues === 1 ? "" : "s"}`,
    };
  };
  const stockOptions = (): PickerOption<string>[] =>
    STOCK_GROUP_ORDER.flatMap((kind) =>
      STOCK_LISTINGS.filter((stock) => stock.kind === kind).map((stock) => {
        const value = stockSymbol(stock.ticker);
        const venues = Object.keys(stock.venues).length;
        return {
          value,
          label: stock.ticker,
          sub: stock.name || (kind === "pre-ipo" ? "Pre-IPO perpetual" : "US perpetual"),
          keywords: `${stock.ticker} ${stock.name} ${stock.ticker}USDT ${STOCK_GROUP_LABEL[kind]}`,
          icon: <AssetLogo symbol={value} size={22} />,
          group: STOCK_GROUP_LABEL[kind],
          trailing: `${venues} venue${venues === 1 ? "" : "s"}`,
        };
      })
    );
  const instrumentOptions: PickerOption<string>[] = isStock
    ? stockOptions()
    : isForex
    ? [
        ...FOREX_SYMBOLS.map((pair) => ({
          value: pair,
          label: pair,
          sub: FOREX_GROUPS[pair] === "Majors" ? "Major" : "Cross / exotic",
          icon: <AssetLogo symbol={pair} size={22} />,
          group: `FX ${FOREX_GROUPS[pair] === "Majors" ? "majors" : "crosses & exotics"}`,
        })),
        ...METALS.map((metal) => ({
          value: `${METAL_PREFIX}${metal.base}USDT`,
          label: `${metal.base}/USD`,
          sub: `${metal.name} · perpetual order flow`,
          keywords: `${metal.base} ${metal.name} ${metal.base}USD ${metal.base}USDT ${metal.base}SD`,
          icon: <AssetLogo symbol={`${metal.base}USDT`} size={22} />,
          group: "Metals",
          trailing: `${metal.perp.length} venues`,
        })),
      ]
    : ALL_ASSETS.filter((asset) => venuesWithData(`${asset.base}USDT`, marketType).length > 0).map((asset) =>
        coinOption(asset, marketType === "spot" ? "spot" : "perpetual")
      );
  const venueOptions = marketType === "perpetual" || marketType === "spot" ? VENUES[marketType] : [];
  const aggregateValue: VenueSelection = marketType === "perpetual" ? "all-perps" : "all-spot";

  const aggregateFor = (sym: string) =>
    venueOptions.filter((v) => venueSupports(v.value, sym, marketType)).map((v) => v.value);

  const chooseSymbol = (next: string) => {
    if (next.startsWith(METAL_PREFIX)) {
      // From FX: switch to the metal's aggregated perpetual across every venue that trades it.
      const metal = next.slice(METAL_PREFIX.length);
      setMarketType("perpetual");
      setSymbol(metal);
      setVenue("all-perps");
      setSelectedVenues([...venuesWithData(metal, "perpetual")]);
      return;
    }
    setSymbol(next);
    if (isForex) return;
    if (venue === aggregateValue) setSelectedVenues(aggregateFor(next));
    else if (!venueSupports(venue as Venue, next, marketType)) {
      // The current exchange doesn't list this coin: fall back to the first one that does.
      const fallback = venueOptions.find((v) => venueSupports(v.value, next, marketType));
      if (fallback) setVenue(fallback.value);
    }
  };

  // A single exchange keeps its market switch honest: Perp/Spot is disabled when
  // that exchange has no such market, or doesn't list the current coin in it.
  const venueLabel = (v: Venue) => [...VENUES.perpetual, ...VENUES.spot].find((o) => o.value === v)?.label ?? v;
  const singleVenue = !isForex && venue !== "all-perps" && venue !== "all-spot" ? (venue as Venue) : null;
  const marketBlocked = (target: "perpetual" | "spot"): string | undefined => {
    // Leaving US Perp opens BTC on the crypto market, so judge the exchange by BTC.
    const coin = isStock ? CRYPTO_DEFAULT : symbol;
    if (!singleVenue || market === target) return undefined;
    const kind = target === "spot" ? "spot" : "perpetual";
    const counterpart = venueForMarket(singleVenue, target);
    if (!counterpart) return `${venueLabel(singleVenue)} has no ${kind} market`;
    if (!venueSupports(counterpart, coin, target)) return `${venueLabel(singleVenue)} has no ${coin.replace(/USDT$/, "")} ${kind} market`;
    return undefined;
  };
  const perpBlocked = marketBlocked("perpetual");
  const spotBlocked = marketBlocked("spot");

  // Exchanges with only the other market, shown disabled so the gap is visible.
  const otherMarketOnly =
    isStock ? []
    : marketType === "spot" ? VENUES.perpetual.filter((v) => !venueForMarket(v.value, "spot"))
    : marketType === "perpetual" ? VENUES.spot.filter((v) => !venueForMarket(v.value, "perpetual"))
    : [];

  const venuePickerOptions: PickerOption<VenueSelection>[] = [
    {
      value: aggregateValue,
      label: isStock ? "All US perps" : marketType === "perpetual" ? "All perps" : "All spot",
      sub: `Aggregated · ${aggregateFor(symbol).length} venues`,
      icon: <VenueLogo venue={aggregateValue} size={20} />,
    },
    ...venueOptions.map((v) => ({
      value: v.value as VenueSelection,
      // Hyperliquid's stock perps are the builder-deployed "xyz" market.
      label: isStock && v.value === "hyperliquid" ? "Hyperliquid (xyz)" : v.label,
      sub: venueSupports(v.value, symbol, marketType)
        ? (isStock ? "US stock perpetual" : marketType === "perpetual" ? "Perpetual" : "Spot")
        : `No ${displaySymbol(symbol)} market`,
      disabled: !venueSupports(v.value, symbol, marketType),
      icon: <VenueLogo venue={v.value} size={20} />,
    })),
    ...otherMarketOnly.map((v) => ({
      value: v.value as VenueSelection,
      label: v.label,
      sub: marketType === "spot" ? "Perpetuals only" : "Spot only",
      disabled: true,
      icon: <VenueLogo venue={v.value} size={20} />,
    })),
  ];

  const chooseVenue = (next: VenueSelection) => {
    setVenue(next);
    if (next === aggregateValue) {
      setSelectedVenues(aggregateFor(symbol));
    }
  };

  return (
    <header className="topbar" ref={topbarRef}>
      <Link className="brand" href="/" aria-label="orderflow home">
        <Wordmark size={28} />
      </Link>

      <fieldset className="topbar-market" disabled={replaying} title={replaying ? "Exit the replay to change the market" : undefined}>
      <div className="topbar-group">
        <Segmented<MarketChoice>
          value={market}
          onChange={(next) => {
            if (next === market) return;
            if (next === "us-perp") {
              // US stock perps open on every venue that lists the default stock.
              setMarketType("perpetual");
              setSymbol(DEFAULT_STOCK_SYMBOL);
              setVenue("all-perps");
              setSelectedVenues([...stockVenues(DEFAULT_STOCK_SYMBOL)]);
              return;
            }
            setMarketType(next);
            if (next === "forex") setSymbol("EUR/USD");
            else if (isForex || isStock || venuesWithData(symbol, next).length === 0) {
              setSymbol(CRYPTO_DEFAULT);
              const aggregate = next === "perpetual" ? "all-perps" : "all-spot";
              // An aggregate was resolved for the old instrument; resolve it for BTC.
              if (venue === "all-perps" || venue === "all-spot") setSelectedVenues(venuesForSelection(aggregate, next, CRYPTO_DEFAULT));
              // A stock venue that doesn't list BTC in this market falls back to the aggregate.
              else if (isStock && next === "perpetual" && !venueSupports(venue as Venue, CRYPTO_DEFAULT, next)) {
                setVenue(aggregate);
                setSelectedVenues(venuesForSelection(aggregate, next, CRYPTO_DEFAULT));
              }
            }
          }}
          options={[
            { value: "perpetual", label: "Perp", title: perpBlocked ?? "Crypto perpetual futures", disabled: !!perpBlocked },
            { value: "spot", label: "Spot", title: spotBlocked ?? "Crypto spot", disabled: !!spotBlocked },
            { value: "forex", label: "FX", title: "Foreign exchange" },
            { value: "us-perp", label: "US Perp", title: "US stock and ETF perpetuals, traded around the clock" },
          ]}
          ariaLabel="Market"
        />
      </div>

      <div className="topbar-group">
        <Picker
          searchable
          className="instrument-picker"
          value={symbol}
          options={instrumentOptions}
          onChange={chooseSymbol}
          ariaLabel="Instrument"
          width={300}
        />
        {!isForex && (
          <Picker
            value={venue}
            options={venuePickerOptions}
            onChange={chooseVenue}
            ariaLabel="Venue"
            width={260}
          />
        )}
      </div>

      <div className="topbar-group">
        <Segmented accent value={timeframe} onChange={setTimeframe} options={TIMEFRAMES} ariaLabel="Candle interval" />
      </div>
      </fieldset>

      <div className="topbar-spacer" />

      <div className="topbar-group">
        <Segmented
          value={view}
          onChange={setView}
          ariaLabel="View"
          options={[
            { value: "terminal", label: <span className="view-switch-label"><Icon.Footprint /><span className="hide-compact">Terminal</span></span>, title: "Footprint, book, tape and studies" },
            { value: "surfaces", label: <span className="view-switch-label"><Icon.Box /><span className="hide-compact">3D Surfaces</span></span>, title: "Liquidity, liquidation, funding and OI surfaces in 3D" },
          ]}
        />
      </div>

      <div className="topbar-group topbar-tools">
        <AlertsMenu />
        <RecordingsMenu />
        <ExportMenu />
      </div>

      <div className="topbar-group">
        {layoutMode === "classic" && view === "terminal" && <Segmented value={toolProfile} onChange={setToolProfile} options={PROFILES} ariaLabel="Workspace" />}
        <LayoutMenu />
        <Menu hint="Panels" label={<><Icon.Layout /><span className="hide-compact">Panels</span></>}>
          {(["Chart", "Studies", "Sidebar"] as const).map((group) => (
            <MenuSection key={group} title={group}>
              {PANEL_ITEMS.filter((item) => item.group === group).map((item) => (
                <MenuCheckbox
                  key={item.key}
                  checked={layoutMode === "grid" && isGridPanelId(item.key) ? gridLayout.some((g) => g.i === item.key) : panels[item.key]}
                  onChange={(checked) => {
                    // In grid mode panels are placed on (or removed from) the grid.
                    if (layoutMode === "grid" && isGridPanelId(item.key)) {
                      if (checked) addGridPanel(item.key);
                      else removeGridPanel(item.key);
                    } else setPanelVisible(item.key, checked);
                  }}
                  label={item.label}
                  hint={item.hint}
                />
              ))}
            </MenuSection>
          ))}
        </Menu>
        <Select className="theme-select" value={theme} onChange={(e) => setTheme(e.target.value as Theme)} aria-label="Theme">
          {THEME_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
      </div>

      <a
        className="ui-button contribute-button is-primary"
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contribute on GitHub"
        data-hint="Contribute on GitHub"
      >
        <GitHubIcon size={15} />
        <span className="contribute-label">Contribute</span>
      </a>
      <span className="topbar-break" aria-hidden />
    </header>
  );
}
