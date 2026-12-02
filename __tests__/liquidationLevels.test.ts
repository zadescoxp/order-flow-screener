import {
  attachOpenInterest,
  buildLiquidationMap,
  liquidationPrice,
  liquidationPriceRange,
  parseLevelKlines,
  summarizeClusters,
  type LevelBar,
} from "@/lib/engine/liquidationLevels";

const bar = (time: number, close: number, openInterest: number, buyShare = 0.5, range = 0.001): LevelBar => ({
  time, close, high: close * (1 + range), low: close * (1 - range), openInterest, volume: 100, buyVolume: 100 * buyShare,
});

const total = (arr: Float32Array, col: number, bins: number) => {
  let sum = 0;
  for (let b = 0; b < bins; b++) sum += arr[col * bins + b];
  return sum;
};

describe("liquidationPrice", () => {
  it("puts longs below and shorts above the entry", () => {
    expect(liquidationPrice(100, 10, "long")).toBeCloseTo(90.4);
    expect(liquidationPrice(100, 10, "short")).toBeCloseTo(109.6);
    expect(liquidationPrice(100, 100, "long")).toBeCloseTo(99.4);
  });
});

describe("buildLiquidationMap", () => {
  const range = { min: 80, max: 120 };
  const bins = 400;

  it("adds levels when open interest rises, split by taker side", () => {
    const map = buildLiquidationMap([bar(0, 100, 1_000), bar(1, 100, 1_100, 0.75)], range, bins);
    const longs = total(map.long, 1, bins);
    const shorts = total(map.short, 1, bins);
    expect(longs + shorts).toBeCloseTo(100 * 100, 0); // ΔOI × entry
    expect(longs / (longs + shorts)).toBeCloseTo(0.75);
    expect(total(map.long, 0, bins)).toBe(0);
  });

  it("clears levels price trades through and keeps the rest", () => {
    const bars = [bar(0, 100, 1_000), bar(1, 100, 1_100), { ...bar(2, 99, 1_100), low: 98.9 }];
    const map = buildLiquidationMap(bars, range, bins);
    // The 100× long level (~99.4) is gone; the 10× level (~90.4) remains.
    const before = total(map.long, 1, bins);
    const after = total(map.long, 2, bins);
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThan(0);
    expect(total(map.short, 2, bins)).toBeCloseTo(total(map.short, 1, bins));
  });

  it("shrinks levels when open interest falls", () => {
    const map = buildLiquidationMap([bar(0, 100, 1_000), bar(1, 100, 1_200), bar(2, 100, 600)], range, bins);
    expect(total(map.short, 2, bins)).toBeCloseTo(total(map.short, 1, bins) * 0.5, 1);
  });

  it("summarises the biggest cluster on each side of price", () => {
    const map = buildLiquidationMap([bar(0, 100, 1_000), bar(1, 100, 1_100)], range, bins);
    const s = summarizeClusters(map, 100);
    expect(s.above?.side).toBe("short");
    expect(s.above!.price).toBeGreaterThan(100);
    expect(s.below?.side).toBe("long");
    expect(s.below!.price).toBeLessThan(100);
    expect(s.longTotal + s.shortTotal).toBeGreaterThan(0);
  });
});

describe("history parsing", () => {
  it("reads taker buy volume and attaches open interest by bar close", () => {
    const rows = [
      [0, "1", "2", "0.5", "1.5", "10", 0, "15", 5, "6"],
      [300_000, "1", "2", "0.5", "1.5", "10", 0, "15", 5, "4"],
    ];
    const bars = parseLevelKlines(rows);
    expect(bars[0]).toMatchObject({ time: 0, high: 2, low: 0.5, close: 1.5, volume: 10, buyVolume: 6 });
    const withOi = attachOpenInterest(bars, [{ timestamp: 300_000, sumOpenInterest: "7" }], 300_000);
    expect(withOi.map((b) => b.openInterest)).toEqual([7, 7]);
  });

  it("widens the price range around the action", () => {
    const r = liquidationPriceRange([bar(0, 100, 1), bar(1, 101, 1)])!;
    expect(r.min).toBeLessThanOrEqual(101 * 0.96);
    expect(r.max).toBeGreaterThanOrEqual(101 * 1.04);
  });
});
