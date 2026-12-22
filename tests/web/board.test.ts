import { describe, it, expect } from "vitest";
import {
  conditions,
  history,
  screen,
  uniform,
  parse,
  implied,
  variants,
  choices,
  sizes,
  bends,
} from "../../web/app/gallium/board/model";
import { envelope } from "../../web/app/gallium/balance/intervals";
import { readFileSync } from "node:fs";

describe("External dry PCB and discrete dewetting", () => {
  const rows = conditions(20);
  it("uses the actual limits of the explored family", () => {
    expect([sizes.length, choices.length, bends.length, variants.length, rows.length]).toEqual([
      162, 1449, 54, 446, 326,
    ]);
    expect(rows.filter((z) => z.group === "mixed")).toHaveLength(128);
    expect(
      variants.every(
        (z) =>
          z.data[0] === 0 &&
          z.data.length === 181 &&
          z.minimum === 0 &&
          z.minus === 0 &&
          z.peak > 0 &&
          z.data.every((x, i, a) => i === 0 || x >= a[i - 1]) &&
          z.data.at(-1)! <= z.area * 1e6 + 0.1,
      ),
    ).toBe(true);
    const k = choices.filter((z) => z.gate === 0.3 && z.mv === 3).sort((a, b) => b.allowed - a.allowed)[0];
    expect([k.center, k.ref, k.width, k.slot]).toEqual([4.88, 3.7, 0.6, 0.2]);
    const d = bends.filter((z) => z.radius === 8 && z.physical === 1 && z.support === "slip");
    expect(d.map((z) => z.bow_um < 10)).toEqual([false, true, true]);
  });
  it("exhausts pairs of different geometries at both residual endpoints", () => {
    expect([0, 10, 20, 40, 80].map((g) => screen(conditions(g), 0.25, 3, 0.05).pass?.d)).toEqual([
      9, 9, 11, 12, 16,
    ]);
    const m = screen(rows, 0.25, 3, 0.05);
    expect(m.tests[9].e).toBeCloseTo(0.04761839, 7);
    expect(m.tests[10].e).toBeCloseTo(0.05985488, 7);
    for (const j of [9, 10]) {
      const e = m.tests[j].e;
      const q = rows.map((z) => ({ ...z, signal: z.lower[j] }));
      const gap = Math.min(
        ...[-0.25, 0.25].map((r) => {
          const v = envelope(q, r, 3, e);
          return v.one[0] - v.zero[1];
        }),
      );
      expect(Math.abs(gap)).toBeLessThan(1e-12);
    }
    expect(() => conditions(-1)).toThrow();
    expect(() => conditions(20, "x")).toThrow();
  });
  it("recovers only lower bounds and respects sign reversal", () => {
    const a = implied(rows, 0.35, 0.1, 3, 0.05);
    const b = implied(rows, -0.35, -0.1, 3, 0.05);
    expect(a.mass).toBeCloseTo(0.32808423, 7);
    expect(a.density).toBeCloseTo(0.1060941844, 7);
    expect(a.mass).toBe(b.mass);
    expect(implied(rows, 0.02, 0.1, 3, 0.05).density).toBe(0);
    expect(implied(rows, 0.35, 0.1, 3, 0.06).mass).toBeLessThan(a.mass);
    expect(() => implied(rows, NaN, 0.1, 3, 0.05)).toThrow();
  });
  it("stops at ambiguous data, rewetting and unphysical travel", () => {
    for (const text of [
      "",
      "3,",
      "3,4,a",
      "3,NaN",
      "Inf 3",
      "3, 4\n0, 6",
      "30, 19\n50, 10",
      "9, 1e4",
      "1,-4.01",
    ]) {
      expect(() => history(rows, parse(text), 2, 100, 0, 0.25, 3)).toThrow();
    }
    expect(history(rows, parse("1, -4\n3, 0"), 2, 100, 0, 0.25, 3).lo).toBe(0);
    expect(history(rows, parse("30, 10\n50, 8"), 2, 100, 0, 0.25, 3).frames.map((z) => z.at)).toEqual([6, 6]);
    expect(history(rows, parse("30, 85"), 2, 100, 0, 0.25, 3).rows.length).toBeLessThan(326);
  });
  it("never awards signal before a measured interval exposes an area", () => {
    const trial = (dt: number, lag = 0, d = 2) => history(rows, uniform(dt, 150), d, 100, lag, 0.25, 3);
    const a = trial(25);
    expect(a.e).toBeCloseTo(0.05220094, 7);
    expect(a.frames.at(-1)?.at).toBe(41);
    expect(a.e).toBeGreaterThan(0.05);
    expect(trial(50).e).toBeLessThan(0.05);
    expect(trial(25, 10).e).toBeLessThan(0.05);
    expect(trial(25, 0, 3).e).toBeLessThan(a.e);
    expect(trial(25, 0, 50).lo).toEqual(0);
    expect(a.frames.slice(0, 3).map((z) => z.at)).toEqual([0, 3, 7]);
    for (const z of trial(25, 0, 0).rows) expect(z.signal).toBeLessThan(z.lower[13]);
  });
  it("keeps both plated signal paths visible in isolation", () => {
    const glb = readFileSync("public/optics/board.glb");
    const m = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString("utf8"));
    const groups = m.nodes.map((n: { extras: { group: string } }) => n.extras.group);
    expect(groups.length).toBe(43);
    for (const side of ["top", "bottom"])
      for (const n of ["Q", "R"])
        for (const v of ["", "-trace", "-barrel"]) expect(groups).toContain(side + "-" + n + v);
  });
});
