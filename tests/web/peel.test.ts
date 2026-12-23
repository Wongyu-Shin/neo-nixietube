import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { linearMax } from "../../web/app/gallium/peel/linear";
import {
  synth,
  fit,
  limits,
  interval,
  csv,
  grid,
  readCsv,
  series,
  zones,
} from "../../web/app/gallium/peel/charge";
import numbers from "../../web/app/gallium/peel/electrical.json";
const src = (id: string) =>
  readFileSync(new URL("../../web/public/lab/metal-peel-" + id + ".csv", import.meta.url), "utf8");
describe("free signed coefficients", () => {
  it("preserves negative and unbounded optima, rejects inconsistent constraints", () => {
    expect(
      linearMax(
        [
          { a: [1], b: -3 },
          { a: [-1], b: 4 },
        ],
        [1],
      ),
    ).toBeCloseTo(-3);
    expect(
      linearMax(
        [
          { a: [1], b: -3 },
          { a: [-1], b: 2 },
        ],
        [1],
      ),
    ).toBeNull();
    expect(() => linearMax([{ a: [-1], b: 3 }], [1])).toThrow();
    expect(
      linearMax(
        [
          { a: [1, 1], b: 1 },
          { a: [1, 0], b: 3 },
          { a: [0, -1], b: 1 },
        ],
        [1, -1],
      ),
    ).toBeCloseTo(3);
  });
  it("ties the calibration to the correct acquisition times", () => {
    const s = series.hold,
      text = src("example");
    const y = readCsv(text, s);
    expect(readCsv(csv(y, s), s)).toEqual(y);
    expect(() => readCsv(text, series.moving)).toThrow();
    for (const invalid of ["!", "1e999", "NaN", "2,4", "", "0x10"])
      expect(() => readCsv(text.replace(/80,0\.0,[^,]+/, "80,0," + invalid), s)).toThrow();
    expect(() => readCsv(text.replace(/80,0\.0,/, "80,2,"), s)).toThrow();
    const check = synth(s, 20, 0.2, 0.2).flat();
    expect(Math.max(...y.flat().map((v, i) => Math.abs(v - check[i])))).toBeLessThan(1e-9);
  });
  for (const name of ["moving", "hold", "compact", "split"] as const)
    it(
      "matches independent HiGHS bounds over every trial lifetime " + name,
      () => {
        const s = series[name];
        expect(grid.length).toBe(57);
        for (const test of numbers.examples[name]) {
          const y = synth(s, 20, test.inner, test.outer);
          const result = limits(s, y, 5, test.zones === 2);
          expect(result?.valid.length ?? 0).toBe(test.accepted);
          if (!result) continue;
          expect(result.lo).toBeCloseTo(test.low!, 5);
          expect(result.hi).toBeCloseTo(test.high!, 5);
          test.valid.forEach((v, i) => {
            expect(result.valid[i].low).toBeCloseTo(v.low, 5);
            expect(result.valid[i].high).toBeCloseTo(v.high, 5);
          });
        }
      },
      15000,
    );
  it("rejects the wrong glass while avoiding an apparent null at high error", () => {
    const y = readCsv(src("thick-clean"), series.thick);
    expect(fit(series.hold, y, 20, false).mean).toBeCloseTo(-0.01164853, 6);
    expect(interval(series.hold, y, 20, 5, false)).toBeNull();
    expect(interval(series.hold, y, 20, 10, false)?.low).toBeCloseTo(-0.070264, 5);
    expect(fit(series.thick, y, 20, false).mean).toBeCloseTo(1, 7);
    expect(interval(series.thick, y, 20, 5, false)?.low).toBeCloseTo(0.734505, 5);
  });
  it("separates a false net reading from two oppositely charged regions", () => {
    const s = series.hold;
    const y = synth(s, 20, 1, -1, false);
    expect(fit(s, y, 20, false).mean).toBeCloseTo(numbers.zones[0].mean[3], 6);
    expect(fit(s, y, 20, true).mean).toBeCloseTo(0, 8);
    expect(interval(s, y, 20, 5, false)).toBeNull();
    expect(interval(s, y, 20, 5, true)?.high).toBeGreaterThan(0);
  });
  it("rejects arbitrary liquid potentials and independent pad offsets/slopes", () => {
    for (const s of Object.values(series)) {
      const y = synth(s, 20, -0.7, 0.3, false).map((x, i) =>
        x.map((v, k) => v + 2 - k + 0.01 * s.t[i] * (k - 1) + s.c[i][k] * Math.sin(i * 0.73)),
      );
      const a = fit(s, y, 20, true);
      expect(a.inner).toBeCloseTo(-0.7, 8);
      expect(a.outer).toBeCloseTo(0.3, 8);
      expect(a.err).toBeLessThan(1e-7);
      expect(interval(s, y, 20, 0.001, true)?.low).toBeLessThan(-0.199);
    }
  });
  it("only releases past parcels and accepts no decay", () => {
    expect(zones(series.hold, Infinity).total[0]).toEqual([0, 0, 0]);
    expect(() => zones(series.hold, 0)).toThrow();
    expect(() => limits(series.hold, [], NaN, false)).toThrow();
  });
});

import { enclose, lifetime, polynomials } from "../../web/app/gallium/peel/continuous";
import cont from "../../web/app/gallium/peel/continuous.json";
import { profile, solid, volume, reflectance } from "../../web/app/gallium/peel/solid";
import shapes from "../../web/app/gallium/peel/shapes.json";

describe("continuous clock", () => {
  it("matches exponential weights after removing the liquid voltage", () => {
    for (const s of Object.values(series))
      for (const q of [0.002, 0.53, 0.99, 1]) {
        const tau = lifetime(q, s.dt[0]);
        const y = synth(s, tau, 1.34, -0.7, false);
        const p = polynomials(s, y, true);
        const scale = q === 1 ? 1 : (1 - q) / -Math.log(q);
        for (const r of p) {
          const z = r.poly.map((col) => col.reduceRight((a, v) => a * q + v, 0));
          expect(scale * (z[0] * 1.34 - z[1] * 0.7)).toBeCloseTo(r.b, 9);
        }
      }
  });
  for (const test of cont)
    it(
      "encloses Python finite-rate solutions " + test.name + " " + test.density + " n=" + test.n,
      () => {
        const s = series[test.name as keyof typeof series];
        const y = synth(s, 20, test.density, test.reversed ? -test.density : test.density);
        const iter = enclose(s, y, 5, test.n === 2);
        let z = iter.next();
        while (!z.done) z = iter.next();
        const { kind, lo, hi, min, max } = z.value;
        if (test.tail === "both") expect(kind).toBe("both");
        else if (test.low === null) expect(kind).toBe("none");
        else {
          expect(kind).toBe("bounded");
          expect(lo).toBeLessThanOrEqual(Number(test.low) + 1e-6);
          expect(hi).toBeGreaterThanOrEqual(Number(test.high) - 1e-6);
          expect(min).toBeGreaterThanOrEqual(Number(test.outer_low) - 1e-6);
          expect(max).toBeLessThanOrEqual(Number(test.outer_high) + 1e-6);
          expect(min - lo).toBeLessThan(0.002001);
          expect(hi - max).toBeLessThan(0.002001);
        }
      },
      15000,
    );
});
describe("closed measured meshes", () => {
  it("keeps imposed volumes and oriented triangles over the attached and detached cases", () => {
    for (const data of [shapes["2"]["80"], shapes["2"]["276"], shapes["3"]["1150"], shapes.bright["1025"]]) {
      const u = profile(data, false),
        target = volume(u.r, u.b, u.z);
      for (const tilt of [0, 0.2, -0.2]) {
        const x = profile(data, true, tilt, target);
        expect(volume(x.r, x.b, x.z)).toBeCloseTo(target, 9);
        const { v, tri } = solid(x, 24);
        const used = new Map<string, number>();
        let sum = 0;
        for (let j = 0; j < tri.length; j += 3) {
          const [a, b, c] = tri.slice(j, j + 3);
          for (const [l, r] of [
            [a, b],
            [b, c],
            [c, a],
          ]) {
            const k = Math.min(l, r) + "|" + Math.max(l, r);
            used.set(k, (used.get(k) ?? 0) + Math.sign(r - l));
          }
          for (let i = 0; i < 3; i++)
            sum +=
              (v[a * 3 + i] *
                (v[b * 3 + ((i + 1) % 3)] * v[c * 3 + ((i + 2) % 3)] -
                  v[b * 3 + ((i + 2) % 3)] * v[c * 3 + ((i + 1) % 3)])) /
              6;
        }
        expect(used.size).toBe(tri.length / 2);
        expect([...used.values()].every((z) => z === 0)).toBe(true);
        // Linear interpolation between successive ellipses is triangulated.
        expect(Math.abs(sum / target - 1)).toBeLessThan(0.013);
      }
    }
    for (const nm of [420, 540, 680]) expect(reflectance(nm)).toBeGreaterThan(0.8);
  });
});
