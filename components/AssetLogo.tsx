/* eslint-disable @next/next/no-img-element -- small static SVGs from /public; no optimisation needed */
import { assetFor, baseOf, VENUE_LOGOS } from "@/lib/config/instruments";
import { STOCK_LOGOS } from "@/lib/config/stockLogos";
import { isStockSymbol, stockTicker } from "@/lib/config/stocks";

/** A stable muted colour per ticker, so each stock's monogram is recognisable. */
function tickerColor(ticker: string): string {
  let h = 0;
  for (const ch of ticker) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 38% 36%)`;
}

export function AssetLogo({ symbol, size = 20 }: { symbol: string; size?: number }) {
  // US stock perps: the bundled logo (public/stocks), else a ticker monogram.
  if (isStockSymbol(symbol)) {
    const ticker = stockTicker(symbol);
    const logo = STOCK_LOGOS[ticker];
    if (logo) return <img className="asset-logo stock-logo" src={logo} alt="" width={size} height={size} loading="lazy" />;
    return (
      <span
        className="asset-logo asset-monogram"
        style={{ width: size, height: size, fontSize: Math.max(6, size * (ticker.length > 3 ? 0.3 : 0.36)), background: tickerColor(ticker) }}
        aria-hidden
      >
        {ticker.slice(0, 4)}
      </span>
    );
  }
  const asset = assetFor(symbol);
  const base = baseOf(symbol);
  if (asset?.logo) {
    return <img className="asset-logo" src={`/coins/${base.toLowerCase()}.svg`} alt="" width={size} height={size} />;
  }
  // Monogram fallback (FX pairs, metals and coins without a bundled logo).
  const color = asset?.color ?? "var(--bg-active)";
  const element = asset?.kind === "metal" ? (base === "XAU" ? "Au" : base === "XAG" ? "Ag" : null) : null;
  return (
    <span
      className="asset-logo asset-monogram"
      style={{ width: size, height: size, fontSize: Math.max(7, size * 0.38), background: color }}
      aria-hidden
    >
      {element ?? base.slice(0, base.length > 3 ? 2 : 3)}
    </span>
  );
}

export function VenueLogo({ venue, size = 16 }: { venue: string; size?: number }) {
  const src = VENUE_LOGOS[venue];
  if (!src) {
    return (
      <span className="asset-logo asset-monogram venue-monogram" style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
        {venue === "deribit" ? "D" : venue.startsWith("all") ? "∑" : venue.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return <img className="asset-logo venue-logo" src={src} alt="" width={size} height={size} />;
}
