"use client";

import React, { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useSessionStore } from "@/lib/session/SessionContext";
import { useSpotPerpFlow } from "@/hooks/useSpotPerpFlow";
import { summarizeSpotPerp, type SpotPerpPoint } from "@/lib/engine/spotPerpCvd";
import { useCanvas, withAlpha, monoFont, type Palette } from "@/hooks/useCanvas";
import {
  RESOLUTIONS,
  STUDY_AXIS_W,
  STUDY_TIME_H,
  drawAxisTag,
  drawCrosshairX,
  drawEmpty,
  drawTimeAxis,
  drawValueAxis,
} from "@/lib/chartUtils";
import { formatClock, formatCompact, formatPriceValue, priceDecimals, VENUE_LABEL } from "@/lib/format";
import { Icon } from "@/components/ui/Icons";
import { Panel, Segmented, Stat } from "@/components/ui/Primitives";
import { showTooltip, hideTooltip } from "./GlobalTooltip";
import { displaySymbol, isStockSymbol } from "@/lib/config/stocks";

// ─── Spot vs Perp CVD ────────────────────────────────────────────
// The coin's aggressive flow split by market, summed across every venue
// that lists it, in USD. Both lines share one scale so their sizes compare
// directly: spot-led moves tend to be real demand, perp-led moves leverage.

type Resolution = (typeof RESOLUTIONS)[number]["value"];
const SUMMARY_WINDOW_MS = 5 * 60_000;

const usdSigned = (value: number, digits = 1) => `${value >= 0 ? "+" : "−"}$${formatCompact(Math.abs(value), digits)}`;

export default function SpotPerpCvdPanel({ viewToggle }: { viewToggle: ReactNode }) {
  const symbol = useSessionStore((s) => s.symbol);
  const marketType = useSessionStore((s) => s.marketType);
  const replaying = useSessionStore((s) => s.replay !== null);
  const tickSize = useSessionStore((s) => s.tickSize);
  const crosshairTime = useSessionStore((s) => s.crosshairTime);
  const [resolution, setResolution] = useState<Resolution>(5);
  const [showPrice, setShowPrice] = useState(true);
  const enabled = marketType !== "forex" && !replaying;
  const { points, spotVenues, perpVenues, available } = useSpotPerpFlow(symbol, resolution, enabled);
  const visibleRef = useRef<{ points: SpotPerpPoint[]; slot: number; plotR: number }>({ points: [], slot: 0, plotR: 0 });
  const decimals = priceDecimals(tickSize, points[points.length - 1]?.price);

  const emptyText = marketType === "forex"
    ? "Spot vs perp split is for crypto and metals"
    : replaying
      ? "Spot vs perp is live only; it pauses during a replay"
      : isStockSymbol(symbol)
        ? `No spot market for ${displaySymbol(symbol)} (US stock perp)`
      : !available
        ? `${symbol} doesn't trade on both spot and perpetual venues`
        : "Waiting for spot and perp prints…";

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, W: number, H: number, p: Palette) => {
      ctx.fillStyle = p.bgPanel;
      ctx.fillRect(0, 0, W, H);
      const plotR = W - STUDY_AXIS_W;
      const plotT = 8;
      const plotB = H - STUDY_TIME_H;
      if (!enabled || !available || points.length < 2) {
        drawEmpty(ctx, W, H, emptyText, p);
        visibleRef.current = { points: [], slot: 0, plotR };
        return;
      }
      const shown = points.slice(-Math.max(10, Math.floor(plotR / 2)));
      // Rebase to the window's first bar so both lines start together at zero.
      const spot0 = shown[0].spotCvd - shown[0].spotDelta;
      const perp0 = shown[0].perpCvd - shown[0].perpDelta;
      const spot = shown.map((b) => b.spotCvd - spot0);
      const perp = shown.map((b) => b.perpCvd - perp0);
      const slot = plotR / Math.max(shown.length - 1, 1);
      const xOf = (i: number) => i * slot;
      let min = Math.min(0, ...spot, ...perp);
      let max = Math.max(0, ...spot, ...perp);
      const pad = (max - min) * 0.1 || 1;
      min -= pad;
      max += pad;
      const yOf = (v: number) => plotT + ((max - v) / (max - min)) * (plotB - plotT);
      drawValueAxis(ctx, min, max, yOf, plotR, plotT, plotB, W, p, (v) => `$${formatCompact(v)}`);
      ctx.fillStyle = p.border;
      ctx.fillRect(0, Math.round(yOf(0)), plotR, 1);

      if (showPrice) {
        const closes = shown.map((b) => b.price).filter((v) => v > 0);
        if (closes.length > 1) {
          const pMin = Math.min(...closes);
          const pMax = Math.max(...closes);
          const pPad = (pMax - pMin) * 0.1 || pMax * 0.0005 || 1;
          const pyOf = (v: number) => plotT + ((pMax + pPad - v) / (pMax - pMin + 2 * pPad)) * (plotB - plotT);
          ctx.beginPath();
          let started = false;
          shown.forEach((b, i) => {
            if (!(b.price > 0)) return;
            if (started) ctx.lineTo(xOf(i), pyOf(b.price));
            else { ctx.moveTo(xOf(i), pyOf(b.price)); started = true; }
          });
          ctx.strokeStyle = withAlpha(p.text, 0.35);
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      const line = (values: number[], color: string) => {
        ctx.beginPath();
        values.forEach((v, i) => (i ? ctx.lineTo(xOf(i), yOf(v)) : ctx.moveTo(xOf(i), yOf(v))));
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.75;
        ctx.stroke();
      };
      line(perp, p.vwap);
      line(spot, p.poc);

      // Legend
      ctx.font = monoFont(9, 600);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = p.poc;
      ctx.fillRect(6, plotT + 3, 10, 2);
      ctx.fillText("SPOT", 20, plotT + 4);
      ctx.fillStyle = p.vwap;
      ctx.fillRect(56, plotT + 3, 10, 2);
      ctx.fillText("PERP", 70, plotT + 4);
      if (showPrice) {
        ctx.fillStyle = p.textMuted;
        ctx.fillText("┄ PRICE", 106, plotT + 4);
      }

      const lastSpot = spot[spot.length - 1];
      const lastPerp = perp[perp.length - 1];
      drawAxisTag(ctx, yOf(lastPerp), plotR, W, `$${formatCompact(lastPerp)}`, p.vwap, p);
      drawAxisTag(ctx, yOf(lastSpot), plotR, W, `$${formatCompact(lastSpot)}`, p.poc, p);
      drawTimeAxis(ctx, shown.map((b) => b.time), xOf, plotB, W, p, resolution < 60);
      if (crosshairTime !== null) {
        const idx = (crosshairTime - shown[0].time) / (resolution * 1000);
        if (idx >= 0 && idx <= shown.length - 1) drawCrosshairX(ctx, xOf(idx), plotT, plotB, p);
      }
      visibleRef.current = { points: shown, slot, plotR };
    },
    [points, showPrice, crosshairTime, resolution, enabled, available, emptyText]
  );

  const { containerRef, canvasRef } = useCanvas(draw);

  const handleMove = (e: React.MouseEvent) => {
    const rect = containerRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const { points: shown, slot, plotR } = visibleRef.current;
    if (!shown.length || x > plotR) return hideTooltip();
    const bar = shown[Math.round(x / slot)];
    if (!bar) return hideTooltip();
    showTooltip(
      `Spot vs Perp · ${formatClock(bar.time)}`,
      [
        `Spot delta: ${usdSigned(bar.spotDelta, 2)} (vol $${formatCompact(bar.spotVolume, 2)})`,
        `Perp delta: ${usdSigned(bar.perpDelta, 2)} (vol $${formatCompact(bar.perpVolume, 2)})`,
        ...(bar.price > 0 ? [`Price: ${formatPriceValue(bar.price, decimals)}`] : []),
        "",
        "What this means: When spot CVD leads a move, real buyers or sellers are driving it. When only perp CVD moves, it is leveraged positioning, which unwinds more easily. Spot and perps pulling in opposite directions is a divergence worth watching.",
      ].join("\n"),
      e
    );
  };

  const summary = useMemo(() => summarizeSpotPerp(points, SUMMARY_WINDOW_MS), [points]);
  const leaderText = { spot: "Spot-led", perp: "Perp-led", balanced: "Balanced", none: "—" }[summary.leader];
  const agreementText = summary.agreement === "diverging"
    ? `Diverging (spot ${summary.spotDelta >= 0 ? "buying" : "selling"})`
    : summary.agreement === "aligned" ? "Aligned" : "—";
  const label = (venues: readonly string[]) => venues.map((v) => VENUE_LABEL[v] ?? v).join(", ");

  return (
    <Panel
      title="Spot vs Perp CVD" icon={<Icon.Delta />}
      subtitle={available ? `USD delta · ${spotVenues.length} spot, ${perpVenues.length} perp venues` : "USD delta by market"}
      value={
        points.length ? (
          <span className="spot-perp-value">
            <span className="tone-poc" title={`Spot: ${label(spotVenues)}`}>S {usdSigned(points[points.length - 1].spotCvd)}</span>
            <span className="tone-vwap" title={`Perp: ${label(perpVenues)}`}>P {usdSigned(points[points.length - 1].perpCvd)}</span>
          </span>
        ) : "—"
      }
      actions={
        <>
          {viewToggle}
          <button type="button" className={`ui-button chip ${showPrice ? "is-active" : ""}`} onClick={() => setShowPrice((v) => !v)}>
            Price
          </button>
          <Segmented size="xs" value={resolution} onChange={setResolution} options={RESOLUTIONS} ariaLabel="Bar size" />
        </>
      }
      footer={
        <div className="study-stats">
          <Stat label="Spot 5m" value={summary.spotVolume ? usdSigned(summary.spotDelta) : "—"} tone={summary.spotDelta >= 0 ? "buy" : "sell"} />
          <Stat label="Perp 5m" value={summary.perpVolume ? usdSigned(summary.perpDelta) : "—"} tone={summary.perpDelta >= 0 ? "buy" : "sell"} />
          <Stat
            label="Driver 5m"
            value={leaderText}
            sub={
              summary.agreement === "diverging"
                ? agreementText
                : summary.spotShare !== null ? `spot ${Math.round(summary.spotShare * 100)}% of volume` : undefined
            }
            tone={summary.agreement === "diverging" ? "warn" : "muted"}
            title={`Which market's net flow is at least 1.5× the other's over 5 minutes. ${agreementText}.`}
          />
        </div>
      }
    >
      <div ref={containerRef} className="canvas-host" onMouseMove={handleMove} onMouseLeave={hideTooltip}>
        <canvas ref={canvasRef} />
      </div>
    </Panel>
  );
}
