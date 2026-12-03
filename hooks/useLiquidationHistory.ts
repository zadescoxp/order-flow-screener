"use client";

import { useEffect, useState } from "react";
import { venuesWithData } from "@/lib/config/instruments";
import { isStockSymbol, stockNativeSymbol } from "@/lib/config/stocks";
import { attachOpenInterest, parseLevelKlines, type LevelBar } from "@/lib/engine/liquidationLevels";

export const LIQUIDATION_WINDOWS = [
  { value: "12h", label: "12h", period: "5m", periodMs: 5 * 60_000, bars: 144 },
  { value: "24h", label: "24h", period: "5m", periodMs: 5 * 60_000, bars: 288 },
  { value: "3d", label: "3d", period: "15m", periodMs: 15 * 60_000, bars: 288 },
  { value: "7d", label: "7d", period: "1h", periodMs: 60 * 60_000, bars: 168 },
] as const;
export type LiquidationWindow = (typeof LIQUIDATION_WINDOWS)[number]["value"];

export interface LiquidationHistory {
  bars: LevelBar[];
  status: "idle" | "loading" | "ready" | "error" | "unsupported";
  error?: string;
  periodMs: number;
  fetchedAt: number;
}

const FAPI = "https://fapi.binance.com";

async function fetchHistory(symbol: string, win: (typeof LIQUIDATION_WINDOWS)[number], signal: AbortSignal): Promise<LevelBar[]> {
  const s = encodeURIComponent(symbol);
  // One extra bar so the first column already has an open interest change.
  const limit = win.bars + 1;
  const [klines, oi] = await Promise.all([
    fetch(`${FAPI}/fapi/v1/klines?symbol=${s}&interval=${win.period}&limit=${limit}`, { signal }),
    fetch(`${FAPI}/futures/data/openInterestHist?symbol=${s}&period=${win.period}&limit=${Math.min(500, limit)}`, { signal }),
  ]);
  if (!klines.ok) throw new Error(`Kline request failed (${klines.status})`);
  if (!oi.ok) throw new Error(`Open interest request failed (${oi.status})`);
  const bars = parseLevelKlines((await klines.json()) as unknown[][]);
  const history = (await oi.json()) as { timestamp: number; sumOpenInterest: string }[];
  if (!Array.isArray(history)) throw new Error("Unexpected open interest response");
  return attachOpenInterest(bars, history, win.periodMs);
}

/**
 * Binance USDⓈ-M klines (with taker buy volume) and open interest history
 * for the liquidation-level model. Binance is the reference: it publishes
 * open interest history for every perp it lists. Refreshes once per bar.
 */
export function useLiquidationHistory(symbol: string, windowKey: LiquidationWindow, enabled: boolean): LiquidationHistory {
  const win = LIQUIDATION_WINDOWS.find((w) => w.value === windowKey) ?? LIQUIDATION_WINDOWS[1];
  const supported = venuesWithData(symbol, "perpetual").includes("binance-futures");
  const [state, setState] = useState<LiquidationHistory & { key: string }>({
    key: "",
    bars: [],
    status: "idle",
    periodMs: win.periodMs,
    fetchedAt: 0,
  });
  const key = `${symbol}:${win.value}`;

  useEffect(() => {
    if (!enabled || !supported) return;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    const load = async (first: boolean) => {
      controller = new AbortController();
      if (first) setState((s) => (s.key === key ? s : { key, bars: [], status: "loading", periodMs: win.periodMs, fetchedAt: 0 }));
      try {
        // Stock perps ("TSLA.US") use Binance's own contract symbol.
        const native = isStockSymbol(symbol) ? stockNativeSymbol("binance-futures", symbol) ?? symbol : symbol;
        const bars = await fetchHistory(native, win, controller.signal);
        if (!cancelled) setState({ key, bars, status: "ready", periodMs: win.periodMs, fetchedAt: Date.now() });
      } catch (error) {
        if (cancelled || (error as Error).name === "AbortError") return;
        setState((s) => ({ ...s, key, status: s.key === key && s.bars.length ? "ready" : "error", error: (error as Error).message }));
      }
      if (cancelled) return;
      // Refetch just after the next bar closes (Binance publishes open interest a little late).
      const now = Date.now();
      const nextClose = Math.ceil(now / win.periodMs) * win.periodMs;
      timer = setTimeout(() => void load(false), Math.max(30_000, nextClose - now + 20_000));
    };
    void load(true);
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
    };
    // `win` is derived from windowKey, which `key` already covers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, supported]);

  if (!supported) return { bars: [], status: "unsupported", periodMs: win.periodMs, fetchedAt: 0 };
  if (state.key !== key) return { bars: [], status: enabled ? "loading" : "idle", periodMs: win.periodMs, fetchedAt: 0 };
  return state;
}
