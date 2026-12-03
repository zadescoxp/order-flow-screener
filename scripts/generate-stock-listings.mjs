#!/usr/bin/env node
// ============================================================
// US STOCK PERPETUAL CATALOG GENERATOR
//
//   node scripts/generate-stock-listings.mjs            → writes lib/config/stockListings.ts
//   node scripts/generate-stock-listings.mjs --report   → prints candidates, writes nothing
//
// Reads every venue's public instrument list and 24h tickers (no keys),
// keeps US-listed stocks and ETFs (plus an allowlist of pre-IPO names)
// that trade with real volume, and records each venue's own symbol for
// them. Venues name these contracts inconsistently (Bybit AMDSTOCKUSDT,
// HTX TSLAX-USDT, Hyperliquid xyz:TSLA), and some stock tickers collide
// with crypto coins (QNT, STX), so native symbols are stored explicitly
// rather than derived from the ticker.
// ============================================================

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "config", "stockListings.ts");
const REPORT = process.argv.includes("--report");

// Listing thresholds (24h quote volume, USD).
const MIN_VENUE_VOLUME = 1_000_000; // a venue counts when it trades at least this much
const MIN_VENUES = 2; // …on at least this many venues
const MIN_SINGLE_VENUE = 20_000_000; // or one venue trades at least this much

// Private companies traded as perpetuals ahead of a listing. Never inferred:
// only names on this list are shown, in their own picker group.
const PRE_IPO = {
  ANT: "Anthropic",
  OPENAI: "OpenAI",
  SPCX: "SpaceX",
};

// Display names, reviewed by hand. A ticker missing here is shown by its
// ticker alone; names are never guessed. `lev` marks leveraged / inverse ETFs.
const NAMES = {
  // Stocks
  AAOI: ["Applied Optoelectronics"], AAPL: ["Apple"], ABNB: ["Airbnb"], ACN: ["Accenture"], ADBE: ["Adobe"],
  AMAT: ["Applied Materials"], AMD: ["AMD"], AMZN: ["Amazon"], APP: ["AppLovin"], ARM: ["Arm Holdings"],
  ASML: ["ASML"], ASTS: ["AST SpaceMobile"], AVGO: ["Broadcom"], AXTI: ["AXT"], BA: ["Boeing"], BABA: ["Alibaba"],
  BAC: ["Bank of America"], BBAI: ["BigBear.ai"], BE: ["Bloom Energy"], BIDU: ["Baidu"], BMNR: ["BitMine Immersion"],
  BRKB: ["Berkshire Hathaway B"], BX: ["Blackstone"], CBRS: ["Cerebras Systems"], CEG: ["Constellation Energy"], CIFR: ["Cipher Mining"],
  CLSK: ["CleanSpark"], COHR: ["Coherent"], COIN: ["Coinbase"], COST: ["Costco"], CRCL: ["Circle"],
  CRDO: ["Credo Technology"], CRM: ["Salesforce"], CRWD: ["CrowdStrike"], CRWV: ["CoreWeave"], CSCO: ["Cisco"],
  CVX: ["Chevron"], DELL: ["Dell"], DIS: ["Disney"], DKNG: ["DraftKings"], EBAY: ["eBay"], FIG: ["Figma"],
  FLNC: ["Fluence Energy"], FUTU: ["Futu"], GE: ["GE Aerospace"], GLXY: ["Galaxy Digital"], GME: ["GameStop"],
  GOOGL: ["Alphabet"], GS: ["Goldman Sachs"], HD: ["Home Depot"], HIMS: ["Hims & Hers"], HOOD: ["Robinhood"],
  HPE: ["Hewlett Packard Enterprise"], HUT: ["Hut 8"], IBM: ["IBM"], INTC: ["Intel"], IONQ: ["IonQ"], IREN: ["IREN"],
  JD: ["JD.com"], JNJ: ["Johnson & Johnson"], JPM: ["JPMorgan Chase"], KO: ["Coca-Cola"], LCID: ["Lucid"],
  LITE: ["Lumentum"], LLY: ["Eli Lilly"], LMT: ["Lockheed Martin"], LRCX: ["Lam Research"], MA: ["Mastercard"],
  MARA: ["MARA Holdings"], MCD: ["McDonald's"], META: ["Meta"], MRNA: ["Moderna"], MRVL: ["Marvell"],
  MSFT: ["Microsoft"], MSTR: ["Strategy"], MU: ["Micron"], NBIS: ["Nebius"], NET: ["Cloudflare"], NFLX: ["Netflix"],
  NIO: ["NIO"], NKE: ["Nike"], NOK: ["Nokia"], NOW: ["ServiceNow"], NVDA: ["NVIDIA"], NVO: ["Novo Nordisk"],
  OKLO: ["Oklo"], ONDS: ["Ondas"], ORCL: ["Oracle"], PANW: ["Palo Alto Networks"], PDD: ["PDD Holdings"],
  PEP: ["PepsiCo"], PFE: ["Pfizer"], PG: ["Procter & Gamble"], PLTR: ["Palantir"], PYPL: ["PayPal"],
  QBTS: ["D-Wave Quantum"], QCOM: ["Qualcomm"], RDDT: ["Reddit"], RGTI: ["Rigetti Computing"], RIOT: ["Riot Platforms"],
  RIVN: ["Rivian"], RKLB: ["Rocket Lab"], SBET: ["SharpLink Gaming"], SHOP: ["Shopify"], SMCI: ["Super Micro Computer"],
  SNDK: ["Sandisk"], SNOW: ["Snowflake"], SOFI: ["SoFi"], SPOT: ["Spotify"], STRC: ["Strategy Stretch Preferred"],
  T: ["AT&T"], TEM: ["Tempus AI"], TSLA: ["Tesla"], TSM: ["TSMC"], UBER: ["Uber"], UNH: ["UnitedHealth"],
  USAR: ["USA Rare Earth"], V: ["Visa"], VRT: ["Vertiv"], WDC: ["Western Digital"], WMT: ["Walmart"], XOM: ["Exxon Mobil"],
  ZM: ["Zoom"], GLW: ["Corning"], TTWO: ["Take-Two Interactive"], GTLB: ["GitLab"], APLD: ["Applied Digital"],
  DJT: ["Trump Media & Technology Group"], PENG: ["Penguin Solutions"], FWDI: ["Forward Industries"], BNC: ["CEA Industries"],
  // ETFs
  SOXX: ["iShares Semiconductor ETF"], KSTR: ["KraneShares SSE STAR Market 50 ETF"],
  DIA: ["SPDR Dow Jones Industrial Average ETF"], EEM: ["iShares MSCI Emerging Markets ETF"],
  EWJ: ["iShares MSCI Japan ETF"], EWT: ["iShares MSCI Taiwan ETF"], EWY: ["iShares MSCI South Korea ETF"],
  EWZ: ["iShares MSCI Brazil ETF"], GDX: ["VanEck Gold Miners ETF"], GLD: ["SPDR Gold Shares"],
  IBIT: ["iShares Bitcoin Trust"], IWM: ["iShares Russell 2000 ETF"], QQQ: ["Invesco QQQ"], SLV: ["iShares Silver Trust"],
  SMH: ["VanEck Semiconductor ETF"], SPY: ["SPDR S&P 500 ETF"], TLT: ["iShares 20+ Year Treasury Bond ETF"],
  URNM: ["Sprott Uranium Miners ETF"], USO: ["United States Oil Fund"], XLE: ["Energy Select Sector SPDR"],
  XLF: ["Financial Select Sector SPDR"],
  // Leveraged / inverse ETFs
  KORU: ["Direxion Daily South Korea Bull 3X", "lev"], MSTU: ["T-Rex 2X Long MSTR Daily Target", "lev"],
  NVDL: ["GraniteShares 2x Long NVDA Daily", "lev"], SOXL: ["Direxion Daily Semiconductor Bull 3X", "lev"],
  SOXS: ["Direxion Daily Semiconductor Bear 3X", "lev"], SQQQ: ["ProShares UltraPro Short QQQ", "lev"],
  TQQQ: ["ProShares UltraPro QQQ", "lev"], TSLL: ["Direxion Daily TSLA Bull 2X", "lev"],
  UVXY: ["ProShares Ultra VIX Short-Term Futures", "lev"], CONL: ["GraniteShares 2x Long COIN Daily", "lev"],
  AMDL: ["GraniteShares 2x Long AMD Daily", "lev"], MUU: ["Direxion Daily MU Bull 2X", "lev"],
};

// Bare ETF tickers some venues don't tag as ETFs (Binance only says EQUITY).
const ETF = new Set(["SOXX", "KSTR", "DIA", "EEM", "EWJ", "EWT", "EWY", "EWZ", "GDX", "GLD", "IBIT", "IWM", "QQQ", "SLV", "SMH", "SPY", "TLT", "URNM", "USO", "XLE", "XLF"]);

const VENUES = ["binance-futures", "bybit-futures", "okx-futures", "bitget-futures", "gate-futures", "kucoin-futures", "htx-futures", "hyperliquid"];

async function json(url, init) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`);
  return response.json();
}
const hl = (body) => json("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** ticker → venue → { symbol, volume } */
const seen = new Map();
const usTickers = new Set(); // authoritative US classification (Binance EQUITY, KuCoin US.*)
const etfTickers = new Set(); // venue-tagged ETFs (Bybit ETF)
function add(ticker, venue, symbol, volume) {
  if (!ticker || !Number.isFinite(volume)) return;
  const venues = seen.get(ticker) ?? {};
  // Keep the busier contract if a venue lists the same ticker twice.
  if (!venues[venue] || venues[venue].volume < volume) venues[venue] = { symbol, volume };
  seen.set(ticker, venues);
}

async function binance() {
  const [info, tickers] = await Promise.all([json("https://fapi.binance.com/fapi/v1/exchangeInfo"), json("https://fapi.binance.com/fapi/v1/ticker/24hr")]);
  const volume = new Map(tickers.map((t) => [t.symbol, Number(t.quoteVolume)]));
  for (const s of info.symbols) {
    // USDT-quoted only (SpaceX is also listed against USD1, which this app doesn't stream).
    if (s.status !== "TRADING" || s.contractType !== "TRADIFI_PERPETUAL" || s.quoteAsset !== "USDT") continue;
    if (s.underlyingType === "EQUITY") usTickers.add(s.baseAsset);
    if (s.underlyingType === "EQUITY" || (s.underlyingType === "PREMARKET" && PRE_IPO[s.baseAsset])) add(s.baseAsset, "binance-futures", s.symbol, volume.get(s.symbol) ?? 0);
  }
}

async function bybit() {
  const [info, tickers] = await Promise.all([
    json("https://api.bybit.com/v5/market/instruments-info?category=linear&limit=1000"),
    json("https://api.bybit.com/v5/market/tickers?category=linear"),
  ]);
  const volume = new Map(tickers.result.list.map((t) => [t.symbol, Number(t.turnover24h)]));
  for (const s of info.result.list) {
    if (s.status !== "Trading" || s.quoteCoin !== "USDT" || !["stock", "ETF"].includes(s.symbolType)) continue;
    const ticker = s.baseCoin.replace(/STOCK$/, ""); // AMDSTOCKUSDT is AMD
    if (s.symbolType === "ETF") etfTickers.add(ticker);
    add(ticker, "bybit-futures", s.symbol, volume.get(s.symbol) ?? 0);
  }
}

async function okx() {
  const [info, tickers] = await Promise.all([
    json("https://www.okx.com/api/v5/public/instruments?instType=SWAP"),
    json("https://www.okx.com/api/v5/market/tickers?instType=SWAP"),
  ]);
  const byId = new Map(tickers.data.map((t) => [t.instId, Number(t.volCcy24h) * Number(t.last || 0)]));
  for (const s of info.data) {
    if (s.state !== "live" || s.instCategory !== "3" || s.settleCcy !== "USDT") continue;
    add(s.instFamily.split("-")[0], "okx-futures", s.instId, byId.get(s.instId) ?? 0);
  }
}

async function bitget(stockBases) {
  const [info, tickers] = await Promise.all([
    json("https://api.bitget.com/api/v2/mix/market/contracts?productType=USDT-FUTURES"),
    json("https://api.bitget.com/api/v2/mix/market/tickers?productType=USDT-FUTURES"),
  ]);
  const volume = new Map(tickers.data.map((t) => [t.symbol, Number(t.usdtVolume)]));
  // Bitget's isRwa also covers tokenized gold (PAXG), so only bases other venues call stocks count.
  for (const s of info.data) {
    if (s.isRwa !== "YES" || s.symbolStatus !== "normal" || !stockBases.has(s.baseCoin)) continue;
    add(s.baseCoin, "bitget-futures", s.symbol, volume.get(s.symbol) ?? 0);
  }
}

async function gate() {
  const [info, tickers] = await Promise.all([
    json("https://api.gateio.ws/api/v4/futures/usdt/contracts"),
    json("https://api.gateio.ws/api/v4/futures/usdt/tickers"),
  ]);
  const volume = new Map(tickers.map((t) => [t.contract, Number(t.volume_24h_quote || 0)]));
  for (const s of info) {
    if (s.contract_type !== "stocks" || s.status !== "trading" || s.in_delisting) continue;
    add(s.name.replace(/_USDT$/, ""), "gate-futures", s.name, volume.get(s.name) ?? 0);
  }
}

async function kucoin() {
  const info = await json("https://api-futures.kucoin.com/api/v1/contracts/active");
  for (const s of info.data) {
    if (s.status !== "Open" || s.quoteCurrency !== "USDT") continue;
    const us = (s.subMarketType ?? "").startsWith("US.");
    if (us) usTickers.add(s.baseCurrency);
    if (us || PRE_IPO[s.baseCurrency]) add(s.baseCurrency, "kucoin-futures", s.symbol, Number(s.turnoverOf24h || 0));
  }
}

async function htx(stockBases) {
  const [info, tickers] = await Promise.all([
    json("https://api.hbdm.com/linear-swap-api/v1/swap_contract_info"),
    json("https://api.hbdm.com/linear-swap-ex/market/detail/batch_merged?business_type=swap"),
  ]);
  const volume = new Map(tickers.ticks.map((t) => [t.contract_code, Number(t.trade_turnover || 0)]));
  for (const s of info.data) {
    if (s.contract_status !== 1 || !(s.labels ?? []).includes("stock")) continue;
    const base = s.contract_code.replace(/-USDT$/, "");
    // HTX suffixes some tickers with X (TSLAX); map back only when the bare ticker is a known stock.
    const ticker = stockBases.has(base) ? base : base.endsWith("X") && stockBases.has(base.slice(0, -1)) ? base.slice(0, -1) : base;
    add(ticker, "htx-futures", s.contract_code, volume.get(s.contract_code) ?? 0);
  }
}

async function hyperliquid() {
  const [meta, ctxs] = await hl({ type: "metaAndAssetCtxs", dex: "xyz" });
  meta.universe.forEach((u, i) => {
    if (u.isDelisted) return;
    add(u.name.split(":")[1], "hyperliquid", u.name, Number(ctxs[i]?.dayNtlVlm || 0));
  });
}

await Promise.all([binance(), bybit(), okx(), gate(), kucoin(), hyperliquid()]);
const stockBases = new Set([...usTickers, ...Object.keys(PRE_IPO)]);
await Promise.all([bitget(stockBases), htx(stockBases)]);

const listings = [];
const skipped = [];
for (const [ticker, venues] of seen) {
  const preIpo = Boolean(PRE_IPO[ticker]);
  if (!usTickers.has(ticker) && !preIpo) continue; // non-US, commodities, indices, FX
  const active = VENUES.filter((v) => venues[v]?.volume >= MIN_VENUE_VOLUME);
  const top = Math.max(0, ...Object.values(venues).map((v) => v.volume));
  const total = Object.values(venues).reduce((sum, v) => sum + v.volume, 0);
  if (!(active.length >= MIN_VENUES || top >= MIN_SINGLE_VENUE)) {
    if (total >= 250_000) skipped.push(`${ticker} $${(total / 1e6).toFixed(1)}M`);
    continue;
  }
  const [name, flag] = preIpo ? [PRE_IPO[ticker]] : (NAMES[ticker] ?? [""]);
  const kind = preIpo ? "pre-ipo" : flag === "lev" ? "leveraged-etf" : ETF.has(ticker) || etfTickers.has(ticker) ? "etf" : "stock";
  const symbols = Object.fromEntries(active.map((v) => [v, venues[v].symbol]));
  listings.push({ ticker, name, kind, venues: symbols, volume: total });
}
listings.sort((a, b) => b.volume - a.volume);

if (REPORT) {
  for (const l of listings) console.log(`${l.ticker.padEnd(8)} ${l.kind.padEnd(13)} $${(l.volume / 1e6).toFixed(1).padStart(8)}M  ${String(Object.keys(l.venues).length)} venues  ${l.name || "‹no name›"}`);
  console.log(`\n${listings.length} listed. Unnamed: ${listings.filter((l) => !l.name).map((l) => l.ticker).join(", ") || "none"}`);
  console.log(`Below threshold (≥$0.25M total): ${skipped.join(", ")}`);
  process.exit(0);
}

const today = new Date().toISOString().slice(0, 10);
const lines = listings.map((l) => {
  const venues = Object.entries(l.venues).map(([v, s]) => `"${v}": "${s}"`).join(", ");
  return `  { ticker: "${l.ticker}", name: ${JSON.stringify(l.name)}, kind: "${l.kind}", venues: { ${venues} } },`;
});
writeFileSync(
  OUT,
  `// GENERATED by scripts/generate-stock-listings.mjs — do not edit by hand.
// US-listed stocks and ETFs (Binance EQUITY or KuCoin US.* classification) plus
// allowlisted pre-IPO names, traded as USDT perpetuals with real 24h volume
// (≥ $${MIN_VENUE_VOLUME / 1e6}M on ≥ ${MIN_VENUES} venues, or ≥ $${MIN_SINGLE_VENUE / 1e6}M on one). Ordered by 24h volume.
// Venue symbols are each venue's own name for the contract. Measured ${today}.

import type { Venue } from "@/lib/types/market";

export type StockKind = "stock" | "etf" | "leveraged-etf" | "pre-ipo";

export interface StockListing {
  ticker: string;
  name: string; // "" when no reviewed name exists; show the ticker alone
  kind: StockKind;
  venues: Readonly<Partial<Record<Venue, string>>>; // venue → native contract symbol
}

export const STOCK_LISTINGS: readonly StockListing[] = [
${lines.join("\n")}
];
`
);
console.log(`Wrote ${listings.length} listings to ${OUT}`);
