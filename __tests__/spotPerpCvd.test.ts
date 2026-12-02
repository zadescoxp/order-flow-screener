import { SpotPerpCvd, resampleSpotPerp, summarizeSpotPerp, type SpotPerpBar } from "@/lib/engine/spotPerpCvd";

const trade = (timestamp: number, marketType: "spot" | "perpetual", side: "buy" | "sell", quoteVolume: number, price = 100) => ({
  timestamp, marketType, side, quoteVolume, price,
});

describe("SpotPerpCvd", () => {
  it("keeps spot and perp delta apart in quote notional", () => {
    const t = new SpotPerpCvd();
    t.add(trade(1_000, "spot", "buy", 500));
    t.add(trade(1_200, "perpetual", "sell", 300));
    t.add(trade(2_100, "perpetual", "buy", 100));
    const pts = t.points(1);
    expect(pts).toHaveLength(2);
    expect(pts[0]).toMatchObject({ spotDelta: 500, perpDelta: -300, spotCvd: 500, perpCvd: -300 });
    expect(pts[1]).toMatchObject({ spotCvd: 500, perpCvd: -200 });
  });

  it("ignores forex and empty prints", () => {
    const t = new SpotPerpCvd();
    t.add({ ...trade(1_000, "spot", "buy", 10), marketType: "forex" });
    t.add(trade(1_000, "spot", "buy", 0));
    expect(t.size).toBe(0);
  });

  it("places a late print in its own second", () => {
    const t = new SpotPerpCvd();
    t.add(trade(1_000, "spot", "buy", 10));
    t.add(trade(3_000, "spot", "buy", 10));
    t.add(trade(2_500, "perpetual", "sell", 5));
    expect(t.points(1).map((p) => p.time)).toEqual([1_000, 2_000, 3_000]);
    expect(t.points(1)[1].perpDelta).toBe(-5);
  });

  it("prefers the perp price for the bar", () => {
    const t = new SpotPerpCvd();
    t.add(trade(1_000, "perpetual", "buy", 10, 101));
    t.add(trade(1_100, "spot", "buy", 10, 99));
    expect(t.points(1)[0].price).toBe(101);
  });

  it("caps history", () => {
    const t = new SpotPerpCvd(3);
    for (let i = 0; i < 5; i++) t.add(trade(i * 1_000, "spot", "buy", 1));
    expect(t.size).toBe(3);
  });
});

describe("resampleSpotPerp / summarizeSpotPerp", () => {
  const bar = (time: number, spotDelta: number, perpDelta: number): SpotPerpBar => ({
    time, spotDelta, perpDelta, spotVolume: Math.abs(spotDelta), perpVolume: Math.abs(perpDelta), price: 1,
  });

  it("sums into larger buckets with running CVD", () => {
    const out = resampleSpotPerp([bar(0, 1, 2), bar(1_000, 1, 2), bar(5_000, -1, 0)], 5);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ spotDelta: 2, perpDelta: 4, spotCvd: 2, perpCvd: 4 });
    expect(out[1]).toMatchObject({ spotCvd: 1, perpCvd: 4 });
  });

  it("names the leading market and flags divergence", () => {
    expect(summarizeSpotPerp([bar(0, 900, 100)], 60_000).leader).toBe("spot");
    expect(summarizeSpotPerp([bar(0, 100, 900)], 60_000).leader).toBe("perp");
    expect(summarizeSpotPerp([bar(0, 500, 450)], 60_000).leader).toBe("balanced");
    const div = summarizeSpotPerp([bar(0, 500, -400)], 60_000);
    expect(div.agreement).toBe("diverging");
    expect(div.spotShare).toBeCloseTo(500 / 900);
    expect(summarizeSpotPerp([], 60_000).leader).toBe("none");
  });

  it("only counts bars inside the window", () => {
    const s = summarizeSpotPerp([bar(0, 1_000, 0), bar(120_000, 5, 5)], 60_000);
    expect(s.spotDelta).toBe(5);
  });
});
