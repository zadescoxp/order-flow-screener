import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { applyTheme, type Theme } from "@/lib/theme";
import type { HeatmapSettings, PanelVisibility, ToolProfile } from "@/lib/types/market";
import type { SurfaceKind } from "@/lib/engine/surfaces";

/** The terminal workspace, or the full-window 3D surfaces view. */
export type AppView = "terminal" | "surfaces";

// Workspace presets. Each profile is a starting layout; panels stay
// individually toggleable from the Panels menu.
export const PROFILE_PANELS: Record<ToolProfile, PanelVisibility> = {
  "order-flow": {
    footprint: true, volumeProfile: true, heatmap: false, orderBook: true, obi: true,
    timeSales: true, cvd: true, volumeZ: true, volatility: false, depthOfMarket: false,
    liquidations: true, openInterest: true, venues: false,
  },
  liquidity: {
    footprint: true, volumeProfile: true, heatmap: true, orderBook: true, obi: true,
    timeSales: false, cvd: false, volumeZ: false, volatility: false, depthOfMarket: true,
    liquidations: true, openInterest: false, venues: true,
  },
  volatility: {
    footprint: true, volumeProfile: true, heatmap: false, orderBook: false, obi: false,
    timeSales: true, cvd: false, volumeZ: true, volatility: true, depthOfMarket: false,
    liquidations: false, openInterest: true, venues: false,
  },
};

export type FootprintMode = "bidask" | "delta" | "volume";

/** Cumulative delta: the selected market alone, or spot and perps split. */
export type CvdView = "market" | "spotPerp";
/** Liquidations: realised forced closes over time, or estimated levels by price. */
export type LiquidationView = "timeline" | "heatmap";

export interface IndicatorSettings {
  vwap: boolean;
  vwapBands: boolean; // ±1σ and ±2σ volume-weighted bands
  vwapColor: string | null; // null = theme colour
  sessionPoc: boolean;
  valueArea: boolean;
  valueAreaPct: number; // 0.6 | 0.7 | 0.8
  sessionHighLow: boolean;
  pocColor: string | null;
  imbalances: boolean;
  imbalanceRatio: number; // 2 | 2.5 | 3 | 4
  stackedImbalances: boolean;
  stackedLevels: number; // 2..5
  candlePoc: boolean;
  ohlcStrip: boolean;
  summaryRows: boolean;
  lastPrice: boolean;
  liquidations: boolean; // liquidation bubbles on the footprint (perpetuals)
  bigTrades: boolean; // big-print bubbles on the footprint
  bigTradeRatio: number; // 5 | 10 | 20 | 50 × the session average print
  venueBadges: boolean; // exchange logo on each bubble when several venues are aggregated
  absorption: boolean; // absorption markers on the footprint
  icebergs: boolean; // iceberg markers on the footprint
  priorDay: boolean; // previous UTC day's POC / VAH / VAL / VWAP
  nakedPocs: boolean; // untested POCs of earlier days
}

export const DEFAULT_INDICATORS: IndicatorSettings = {
  vwap: true,
  vwapBands: false,
  vwapColor: null,
  sessionPoc: true,
  valueArea: true,
  valueAreaPct: 0.7,
  sessionHighLow: false,
  pocColor: null,
  imbalances: true,
  imbalanceRatio: 3,
  stackedImbalances: true,
  stackedLevels: 3,
  candlePoc: true,
  ohlcStrip: true,
  summaryRows: true,
  lastPrice: true,
  liquidations: true,
  bigTrades: true,
  bigTradeRatio: 10,
  venueBadges: true,
  absorption: true,
  icebergs: true,
  // Prior-session references are opt-in: they crowd the ladder on first load.
  priorDay: false,
  nakedPocs: false,
};

interface UIStore {
  toolProfile: ToolProfile;
  panels: PanelVisibility;
  theme: Theme;
  heatmap: HeatmapSettings;
  footprintMode: FootprintMode;
  indicators: IndicatorSettings;
  /** The studies dock under the chart starts folded into a single bar. */
  studiesCollapsed: boolean;
  view: AppView;
  surface: SurfaceKind;
  cvdView: CvdView;
  liquidationView: LiquidationView;
  setCvdView: (view: CvdView) => void;
  setLiquidationView: (view: LiquidationView) => void;
  setView: (view: AppView) => void;
  setSurface: (surface: SurfaceKind) => void;
  setStudiesCollapsed: (collapsed: boolean) => void;
  setIndicator: <K extends keyof IndicatorSettings>(key: K, value: IndicatorSettings[K]) => void;
  resetIndicators: () => void;
  setToolProfile: (profile: ToolProfile) => void;
  setPanelVisible: (panel: keyof PanelVisibility, visible: boolean) => void;
  setTheme: (theme: Theme) => void;
  setHeatmapVisible: (mode: keyof HeatmapSettings, visible: boolean) => void;
  setFootprintMode: (mode: FootprintMode) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      toolProfile: "order-flow",
      panels: PROFILE_PANELS["order-flow"],
      theme: "dark",
      heatmap: { tradedVolume: false, restingLiquidity: false },
      footprintMode: "bidask",
      indicators: DEFAULT_INDICATORS,
      studiesCollapsed: true,
      view: "terminal",
      surface: "liquidity",
      cvdView: "market",
      liquidationView: "timeline",
      setCvdView: (cvdView) => set({ cvdView }),
      setLiquidationView: (liquidationView) => set({ liquidationView }),
      setView: (view) => set({ view }),
      setSurface: (surface) => set({ surface }),
      setStudiesCollapsed: (studiesCollapsed) => set({ studiesCollapsed }),
      setIndicator: (key, value) => set((state) => ({ indicators: { ...state.indicators, [key]: value } })),
      resetIndicators: () => set({ indicators: DEFAULT_INDICATORS }),
      setToolProfile: (toolProfile) => {
        const panels = PROFILE_PANELS[toolProfile];
        // The liquidity workspace shows resting depth; the others start without it.
        set({ toolProfile, panels, heatmap: { tradedVolume: panels.heatmap, restingLiquidity: toolProfile === "liquidity" } });
      },
      setPanelVisible: (panel, visible) =>
        set((state) => ({
          panels: { ...state.panels, [panel]: visible },
          heatmap: panel === "heatmap" ? { ...state.heatmap, tradedVolume: visible } : state.heatmap,
        })),
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      setHeatmapVisible: (mode, visible) =>
        set((state) => ({
          heatmap: { ...state.heatmap, [mode]: visible },
          panels: mode === "tradedVolume" ? { ...state.panels, heatmap: visible } : state.panels,
        })),
      setFootprintMode: (footprintMode) => set({ footprintMode }),
    }),
    {
      name: "oft-ui-preferences",
      version: 3,
      storage: createJSONStorage(() => localStorage),
      // Hydrated manually after mount to keep SSR markup stable.
      skipHydration: true,
      partialize: (state) => ({
        toolProfile: state.toolProfile,
        panels: state.panels,
        theme: state.theme,
        heatmap: state.heatmap,
        footprintMode: state.footprintMode,
        indicators: state.indicators,
        studiesCollapsed: state.studiesCollapsed,
        view: state.view,
        surface: state.surface,
        cvdView: state.cvdView,
        liquidationView: state.liquidationView,
      }),
      // v3 (glass redesign): keep everything, but fold away the prior-day
      // levels that earlier versions switched on by default.
      migrate: (persisted, version) => {
        const saved = (persisted ?? {}) as Partial<UIStore>;
        if (version < 2) return {} as UIStore;
        return {
          ...saved,
          indicators: { ...DEFAULT_INDICATORS, ...(saved.indicators ?? {}), priorDay: false, nakedPocs: false },
        } as UIStore;
      },
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<UIStore>;
        return {
          ...current,
          ...saved,
          panels: { ...current.panels, ...(saved.panels ?? {}) },
          indicators: { ...DEFAULT_INDICATORS, ...(saved.indicators ?? {}) },
          heatmap: { ...current.heatmap, ...(saved.heatmap ?? {}) },
          cvdView: saved.cvdView === "spotPerp" ? "spotPerp" : "market",
          liquidationView: saved.liquidationView === "heatmap" ? "heatmap" : "timeline",
        };
      },
    }
  )
);
