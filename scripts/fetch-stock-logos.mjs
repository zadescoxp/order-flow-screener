#!/usr/bin/env node
// ============================================================
// US STOCK PERPETUAL LOGOS
//
//   node scripts/fetch-stock-logos.mjs     → public/stocks/*, lib/config/stockLogos.ts
//
// Run after scripts/generate-stock-listings.mjs. For every listed ticker it
// takes the icon of a venue that actually lists that contract, so the logo
// matches what the venue trades (tickers collide across markets: ANT is
// also the Aragon coin, so an icon looked up by ticker alone can be wrong).
//
// Sources, first match wins:
//   1. Hyperliquid's icon for the xyz contract (SVG)
//   2. OKX's icon for the swap's base (PNG, 96 px)
//   3. Gate's icon for the contract's base (PNG, 64 px)
//   4. FALLBACK: the NVSTly ticker logo set, only for the reviewed tickers
//      below that no listing venue has an icon for
// An SVG that embeds a large bitmap is rasterised to a 128 px PNG (with
// sharp, which Next.js installs; skipped with a warning if it is missing).
// Tickers with no source keep the ticker monogram. Logos are trademarks of
// their owners and are shown only to identify the instrument.
// ============================================================

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LISTINGS = join(ROOT, "lib", "config", "stockListings.ts");
const DIR = join(ROOT, "public", "stocks");
const OUT = join(ROOT, "lib", "config", "stockLogos.ts");

// NVSTly logo for a ticker no venue has an icon for: ticker → NVSTly file.
// Reviewed by hand (the file is that company, or the ETF's issuer).
const NVSTLY_COMMIT = "29787df7fa57585e169b11ceceb9c1997d1731fa";
const FALLBACK = {
  APLD: "APLD", APP: "APP", CRM: "CRM", DJT: "DJT", GTLB: "GTLB", IONQ: "IONQ", MRNA: "MRNA", PENG: "PENG", TTWO: "TTWO",
  IBIT: "BLK", SOXX: "BLK", // iShares ETFs: BlackRock
};

// Venue icons that are not the instrument's logo, found by reviewing every
// logo after a run: "source:TICKER". OKX and Gate give several unnamed tickers
// the same generic mountain image.
const DENY = new Set(["okx:INTW", "okx:MVLL", "gate:MVLL", "okx:SKDD", "okx:SKUU"]);

const UA = { "user-agent": "Mozilla/5.0" };

async function get(url) {
  try {
    const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    const body = Buffer.from(await response.arrayBuffer());
    return { type, body };
  } catch {
    return null;
  }
}

/** Served from our own origin, so an SVG must be inert: no scripts, handlers or external references. */
function safeSvg(text) {
  return (
    text.trimStart().startsWith("<svg") &&
    !/<script|<foreignObject|\son[a-z]+\s*=|javascript:|(?:xlink:)?href\s*=\s*["'](?!#|data:image\/)/i.test(text)
  );
}

const isPng = (body) => body.length > 8 && body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

const sources = [
  {
    name: "hyperliquid",
    url: (venues) => venues.hyperliquid && `https://app.hyperliquid.xyz/coins/${venues.hyperliquid}.svg`,
    ext: "svg",
    ok: (r) => r.type.includes("svg") && safeSvg(r.body.toString("utf8")),
  },
  {
    name: "okx",
    url: (venues) => venues["okx-futures"] && `https://static.okx.com/cdn/oksupport/asset/currency/icon/${venues["okx-futures"].split("-")[0].toLowerCase()}.png`,
    ext: "png",
    ok: (r) => isPng(r.body),
  },
  {
    name: "gate",
    url: (venues) => venues["gate-futures"] && `https://icon.gateimg.com/images/coin_icon/64/${venues["gate-futures"].split("_")[0].toLowerCase()}.png`,
    ext: "png",
    ok: (r) => isPng(r.body),
  },
  {
    name: "nvstly",
    url: (_venues, ticker) => FALLBACK[ticker] && `https://raw.githubusercontent.com/nvstly/icons/${NVSTLY_COMMIT}/ticker_icons/${FALLBACK[ticker]}.png`,
    ext: "png",
    ok: (r) => isPng(r.body),
  },
];

const listings = [...readFileSync(LISTINGS, "utf8").matchAll(/ticker: "([A-Z0-9]+)".*?venues: \{([^}]*)\}/g)].map((m) => ({
  ticker: m[1],
  venues: Object.fromEntries([...m[2].matchAll(/"([a-z-]+)": "([^"]+)"/g)].map((v) => [v[1], v[2]])),
}));
if (listings.length === 0) throw new Error("No listings found; run scripts/generate-stock-listings.mjs first");

const found = {};
const used = {};
await Promise.all(
  listings.map(async ({ ticker, venues }) => {
    for (const source of sources) {
      if (DENY.has(`${source.name}:${ticker}`)) continue;
      const url = source.url(venues, ticker);
      if (!url) continue;
      const response = await get(url);
      if (!response || !source.ok(response)) continue;
      found[ticker] = { ext: source.ext, body: response.body };
      used[ticker] = source.name;
      return;
    }
  })
);

// Some venue SVGs wrap a multi-megapixel bitmap; a 128 px PNG shows the same at icon size.
const MAX_SVG_BYTES = 24_000;
const heavy = Object.keys(found).filter((t) => found[t].ext === "svg" && found[t].body.length > MAX_SVG_BYTES);
if (heavy.length) {
  const sharp = await import("sharp").then((m) => m.default).catch(() => null);
  if (!sharp) console.warn(`sharp not available; keeping large SVGs as they are: ${heavy.join(" ")}`);
  for (const t of sharp ? heavy : []) {
    found[t] = { ext: "png", body: await sharp(found[t].body, { density: 72 }).resize(128, 128, { fit: "cover" }).png().toBuffer() };
    used[t] += " (png)";
  }
}

// Replace the folder's contents, so a delisted ticker's logo goes with it.
mkdirSync(DIR, { recursive: true });
for (const file of readdirSync(DIR)) rmSync(join(DIR, file));
const tickers = listings.map((l) => l.ticker).filter((t) => found[t]).sort();
for (const t of tickers) writeFileSync(join(DIR, `${t.toLowerCase()}.${found[t].ext}`), found[t].body);

const entries = tickers.map((t) => `  ${/^[A-Z_][A-Z0-9_]*$/.test(t) ? t : JSON.stringify(t)}: "/stocks/${t.toLowerCase()}.${found[t].ext}",`);
writeFileSync(
  OUT,
  `// GENERATED by scripts/fetch-stock-logos.mjs — do not edit by hand.
// Bundled logo per US stock perp ticker, taken from a venue that lists the
// contract (see the script for sources). Tickers without one show a monogram.
// Logos are trademarks of their owners, shown only to identify the instrument.

export const STOCK_LOGOS: Readonly<Record<string, string>> = {
${entries.join("\n")}
};
`
);

const bySource = Object.entries(used).reduce((acc, [t, s]) => ((acc[s] ??= []).push(t), acc), {});
for (const [source, list] of Object.entries(bySource)) console.log(`${source.padEnd(12)} ${list.length}  ${list.sort().join(" ")}`);
const missing = listings.map((l) => l.ticker).filter((t) => !found[t]);
console.log(`\n${tickers.length}/${listings.length} logos written to public/stocks. Monogram: ${missing.join(" ") || "none"}`);
