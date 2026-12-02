"use client";

import { useEffect, useRef, useState } from "react";
import type { BaseExchangeAdapter } from "@/lib/adapters/base";
import { acquireAdapter, releaseAdapter } from "@/lib/session/adapterPool";
import { venuesWithData } from "@/lib/config/instruments";
import { SpotPerpCvd, type SpotPerpPoint } from "@/lib/engine/spotPerpCvd";
import type { MarketType, NormalizedTrade, Venue } from "@/lib/types/market";

const PUBLISH_MS = 500;

export interface SpotPerpFlow {
  points: SpotPerpPoint[];
  spotVenues: readonly Venue[];
  perpVenues: readonly Venue[];
  /** The coin trades on both markets, so a split is possible. */
  available: boolean;
}

/**
 * Streams the coin's trades from every spot and every perpetual venue that
 * lists it, whatever market the terminal is showing, and keeps a split CVD.
 * Connections are shared with the main feed through the adapter pool, so
 * the current market's venues don't open twice. Off while `enabled` is false.
 */
export function useSpotPerpFlow(symbol: string, resolution: number, enabled: boolean): SpotPerpFlow {
  const spotVenues = venuesWithData(symbol, "spot");
  const perpVenues = venuesWithData(symbol, "perpetual");
  const available = spotVenues.length > 0 && perpVenues.length > 0;
  const [points, setPoints] = useState<SpotPerpPoint[]>([]);
  const venueKey = `${spotVenues.join(",")}|${perpVenues.join(",")}`;

  const trackerRef = useRef<SpotPerpCvd | null>(null);

  // One tracker per coin; changing the bar size only changes how it is read.
  useEffect(() => {
    if (!enabled || !available) return;
    const tracker = new SpotPerpCvd();
    trackerRef.current = tracker;
    const held: { adapter: BaseExchangeAdapter; venue: Venue; marketType: MarketType; listener: (trade: NormalizedTrade) => void }[] = [];
    const markets: [readonly Venue[], MarketType][] = [[spotVenues, "spot"], [perpVenues, "perpetual"]];
    for (const [venues, marketType] of markets) {
      for (const venue of venues) {
        const adapter = acquireAdapter(venue, symbol, marketType);
        if (!adapter) continue;
        // Stamp the market from the venue rather than trusting each parser.
        const listener = (trade: NormalizedTrade) => tracker.add({ ...trade, marketType });
        adapter.on("trade", listener);
        held.push({ adapter, venue, marketType, listener });
      }
    }
    return () => {
      for (const { adapter, venue, marketType, listener } of held) {
        adapter.removeListener("trade", listener);
        releaseAdapter(venue, symbol, marketType);
      }
      if (trackerRef.current === tracker) trackerRef.current = null;
      setPoints([]);
    };
    // venueKey stands in for the two venue arrays, which are rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, enabled, available, venueKey]);

  useEffect(() => {
    if (!enabled || !available) return;
    const publish = () => {
      if (trackerRef.current) setPoints(trackerRef.current.points(resolution));
    };
    publish();
    const timer = setInterval(publish, PUBLISH_MS);
    return () => clearInterval(timer);
  }, [resolution, enabled, available, venueKey]);

  return { points, spotVenues, perpVenues, available };
}
