import { it, expect, describe } from "vitest";
import { readFileSync } from "node:fs";
import {
  metadata,
  gaps,
  evaluate,
  table,
  readpoints,
  bounds,
  clock,
  raster,
  boundary,
  exc,
  ion,
} from "../../web/app/gallium/voltage/model";
import {
  cases,
  tests,
  reconstruction,
  group,
  bounds as limits,
  envelope,
  flux,
} from "../../web/app/gallium/balance/model";
import { exponent, inspect, rank, guardOrder, travel, sweep, guard } from "../../web/app/gallium/rim/model";
const sums = (values: number[]) => values.reduce((x, y) => x + y, 0);
describe("Gas energy from a receding charge", () => {
  it("keeps per-face sign and uses a quadratic field energy", () => {
    const f = (j: number, n = 6, s = "opposite") => evaluate("thin", s, "outside", j, n);
    const best = (j: number) => Math.max(...f(j).map((z) => z.span));
    expect(clock(5, 50)).toBeCloseTo(0.1);
    expect(clock(null, 50)).toBeNull();
    expect(best(2)).toBeCloseTo(0.519, 3);
    expect(best(6)).toBeCloseTo(10.478, 3);
    expect(best(7)).toBeCloseTo(21.519, 3);
    expect(best(7)).toBeLessThan(ion);
    expect(best(7)).toBeGreaterThan(exc);
    expect(best(11)).toBeCloseTo(177.99, 2);
    for (const a of [0, 2, 6, 11]) {
      expect(f(a, 6, "lower")[2].upper).toBe(0);
      expect(f(a, 6, "both")[2].upper).toBeLessThan(0);
      expect(f(a)[2].upper).toBeGreaterThan(0);
      expect(f(a)[2].low).toBeLessThan(0);
      expect(f(a, 12)[2].span).toBeCloseTo(2 * f(a)[2].span);
      expect(f(a, 12)[2].energy).toBeCloseTo(4 * f(a)[2].energy);
    }
    expect(() => f(-1)).toThrow();
    expect(() => f(2, NaN)).toThrow();
  });
  it("places metal on the left, preserves the gas boundary and orientation in 3 maps", () => {
    for (const [i, row] of metadata.rows.entries()) {
      const buf = readFileSync(new URL("../../web/public/optics/" + row.name, import.meta.url));
      const raw = Uint8Array.from(buf).buffer;
      const fn = raster(raw, i, 7, "opposite", 6);
      expect(() => raster(raw.slice(2), i, 1, "both", 6)).toThrow();
      const a = boundary(row, 0),
        b = boundary(row, row.gap);
      expect(fn(a - 0.01, 0)).toBeNull();
      expect(fn(b + 5, row.gap)).toBeNull();
      expect(fn(a + 0.01, 0)).toBeLessThan(0);
      expect(fn(b + 0.01, row.gap)).toBeGreaterThan(0);
      const y = evaluate("thin", "opposite", "outside", 7, 6).find((t) => t.h === row.gap)!;
      let lo = 0,
        hi = 0;
      for (let j = 0; j < metadata.ny; j++) {
        const t = (j * 2) / (metadata.ny - 1) - 1;
        const z = (row.gap / 2) * (1 + Math.sign(t) * (1 - (1 - Math.abs(t)) ** 3));
        const r = boundary(row, z);
        for (let k = 0; k < metadata.nx - 1; k++) {
          const x =
            r +
            metadata.step * Math.expm1((Math.log1p(metadata.reach / metadata.step) * k) / (metadata.nx - 1));
          const v = fn(x, z)!;
          lo = Math.min(v, lo);
          hi = Math.max(v, hi);
        }
      }
      expect((hi - lo) / y.span).toBeCloseTo(1, 3);
    }
  });
  it("checks all 300 response constraints, witnesses, and dual budgets", () => {
    expect(table.examples).toHaveLength(300);
    for (const z of table.examples) {
      const { example: w, budget: M, noise: e, ceiling: u } = z;
      const use = readpoints(z.mask, z.plan);
      expect(use).toHaveLength(({ late: 2, pair: 2, both: 4, full: 48 } as Record<string, number>)[z.plan]);
      expect(Math.max(...z.profile)).toBe(u);
      expect(w.volts).toBeLessThanOrEqual(u + 1e-6);
      expect(Math.max(...use.map(([h, j]) => Math.abs(w.read[gaps.indexOf(h)][j])))).toBeCloseTo(
        w.max_read,
        6,
      );
      expect(w.max_read).toBeLessThanOrEqual(e + 1e-7);
      expect(Math.abs((M * sums(z.mu) + e * sums(z.terms.map((x) => x[2]))) / u - 1)).toBeLessThan(2e-6);
      for (let j = 0; j < 2; j++) {
        const s = sums(w.atoms.filter((x) => x[0] === j).map((x) => x[2]!));
        expect(s).toBeLessThanOrEqual(M * (1 + 2e-6));
        expect(Math.abs(s - w.charge[j])).toBeLessThan(2e-6 * M);
      }
    }
  });
  it("does not confuse one channel each with both channels at each pose", () => {
    expect(readpoints("thin", "pair")).toEqual([
      [2.6, 1],
      [2.7, 0],
    ]);
    expect(bounds("thin", "pair", 100, 0.2).ceiling).toBeCloseTo(7.562, 3);
    expect(bounds("thin", "late", 100, 0.2).example.volts).toBeGreaterThan(71);
    expect(bounds("fast", "pair", 100, 0.2).ceiling).toBeCloseTo(5.028, 3);
    expect(bounds("fast", "both", 100, 0.2).ceiling).toBeCloseTo(4.825, 3);
    expect(() => bounds("thin", "pair", 100, 0.01)).toThrow();
    expect(() => readpoints("fake", "full")).toThrow();
  });
});
describe("Charged metal and reference signal", () => {
  it("matches the closed-form exponent and refined inner weight", () => {
    for (const a of [90, 120, 150]) expect(exponent(a, 1)).toBeCloseTo(180 / (360 - a), 10);
    expect(() => exponent(180, 1)).toThrow();
    for (const k of ["thin", "fast", "soda", "sheet", "af"]) {
      const { t, rows } = inspect(k);
      expect(Math.abs(t.power! - exponent(t.angle, t.k))).toBeLessThan(0.002);
      expect(rows.length).toBe(travel.length);
      expect(rows[6].best).toBeLessThan(rows[6].external);
      expect(rows[6].external).toBeLessThan(rows[6].free);
    }
  });
  it("compares continuous blocks of read positions, not the isolated best reading", () => {
    expect(sweep).toHaveLength(318);
    expect(guard).toHaveLength(468);
    const best = rank("sheet", 6);
    expect(best[0].min).toBeCloseTo(0.054631895, 7);
    expect(best.filter((x) => x.min > 0.05)).toHaveLength(51);
    expect(best[0].end - best[0].idx).toBe(5);
    expect(guardOrder("sheet", 1).filter((x) => x.allowed[1] > 0.05)).toHaveLength(23);
    expect(guardOrder("sheet", 2)[0].allowed[2]).toBeLessThan(0.05);
  });
  it("reconstructs both cases with the same net charge and all six passive ports", () => {
    for (const m of cases.filter((x) => x.upper === 6)) {
      const a = reconstruction(m, 0),
        b = reconstruction(m, 1);
      expect(m.diff).toBeLessThan(1e-8);
      expect(Math.max(...a.map((x, i) => Math.abs(x - b[i])))).toBeLessThan(0.000005);
      expect(sums(a)).toBeCloseTo(-m.settings[0][0], 5);
      expect(m.scale).toBeLessThan(1);
      expect(reconstruction(m, 1, 0, 0, 0)).toEqual(m.raw);
    }
    for (const x of tests) expect(Math.abs(x.ceiling - x.allowed)).toBeLessThan(1e-6);
  });
  it("finds a collision at the reference interval endpoint and rejects the pinned case", () => {
    const { a } = group("sheet", "base", 0, 10),
      feed = 0.0005;
    const y = limits(a, 0.1, 1, feed);
    expect(y.e).toBeCloseTo(0.051776, 6);
    const close = (t: number) => {
      const z = envelope(a, t, 1, y.e, feed);
      return z.one[0] - z.zero[1];
    };
    expect(Math.min(close(-0.1), close(0.1))).toBeCloseTo(0, 8);
    expect(limits(group("sheet", "mass", 0, 10).a, 0.1, 1, feed).e).toBeLessThan(0.05);
    expect(group("sheet", "bottom", 1, 10).bad).toBeDefined();
    for (const z of flux.filter((t) => t.mode === "hold" && t.bias === 30 && t.h === 2.25)) {
      expect(Math.abs(z.qref)).toBeLessThan(1e-8);
      expect(z.avg1).toBeGreaterThan(1);
    }
  });
});
