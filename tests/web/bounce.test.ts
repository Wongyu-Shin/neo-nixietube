import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  basic,
  transfer,
  choose,
  summary,
  checks,
  count,
  coupled,
  flight,
  coefficient,
  recorded,
  mass,
  g,
} from "../../web/app/gallium/bounce/model";
import {
  sample,
  setup,
  names,
  fileName,
  header,
  decode,
  examples,
  gates,
  exampleFloor,
  tests,
  assessment,
} from "../../web/app/gallium/catch/model";

const trace = (key: string) =>
  decode(readFileSync(new URL("../../web/public/lab/" + fileName(key), import.meta.url), "utf8"));
const coords = (x: number[]) => header + "\n" + x.map((a, i) => [i, a, 0].join(",")).join("\n");
const ideal = { ...setup, cal: 0, jitter: 0, diffUV: 0, other: 0 };
describe("Single bounce with uncertain surface and old charge", () => {
  it("looks up validated geometries, keeps independent checks, and refuses unsupported shapes", () => {
    expect(count).toBe(3330);
    expect(summary).toHaveLength(54);
    expect(checks).toHaveLength(18);
    for (const row of checks) {
      const c = choose(0, row.target, row.shift);
      for (const channel of ["ref", "local"] as const) {
        expect(c[channel].lo).toBeLessThanOrEqual(row[channel].lo);
        expect(c[channel].hi).toBeGreaterThanOrEqual(row[channel].hi);
        expect(c[channel].memory).toBeGreaterThanOrEqual(row[channel].memory);
      }
    }
    for (const a of summary) expect(a.ref.lo > 0 && a.local.lo > 0 && a.local.hi >= a.local.lo).toBe(true);
    expect(() => choose(6, 2, 0)).toThrow();
    expect(() => choose(1, 2, 0.25)).toThrow();
  });
  it("distinguishes a bound at a measured null from disjoint intervals for detection", () => {
    const r = transfer({ ...basic, signal: 0 });
    const w = r.answer!;
    expect(w.hi).toBeCloseTo(0.1005, 4);
    expect(w.hi).toBeCloseTo(-w.lo, 10);
    expect(w.step).toBeCloseTo(2 * w.nullBound, 10);
    expect(transfer({ ...basic, reverse: 1 }).answer).toBeNull();
    expect(transfer({ ...basic, reverse: 0.88 }).answer).toBeNull();
    expect(() => transfer({ ...basic, err: -1 })).toThrow();
    expect(() => transfer(basic, NaN)).toThrow();
    for (const b of [0, 0.1, 0.55, 0.85]) {
      const s = transfer({ ...basic, reverse: b })!;
      const a = s.answer!;
      for (const v of [s.local.lo, s.local.hi])
        for (const u of [s.local.lo, s.local.hi])
          for (const f of [0, b / 2, b]) {
            const gain = (v - u * f) / (1 - f);
            expect(gain + 1e-10).toBeGreaterThanOrEqual(a.min);
            expect(gain - 1e-10).toBeLessThanOrEqual(a.max);
            for (const q of [-2, -0.25, 0, 0.02, 0.7])
              for (const noise of [-s.E, s.E]) {
                const inv = transfer({ ...basic, reverse: b, signal: q * gain + noise }).answer!;
                expect(q).toBeGreaterThanOrEqual(inv.lo - 1e-10);
                expect(q).toBeLessThanOrEqual(inv.hi + 1e-10);
              }
          }
    }
  });
  it("checks gravity, q² work and the change of outcome when charge returns before the crest", () => {
    for (const d of [1.5, 2, 2.5])
      for (const v of [0.1, 0.135, 0.22, 0.4]) {
        const a = flight(d, v, 0, 0),
          z = coupled(d, v, 0, 0, 0);
        if (a.t === null) expect(z.t).toBeNull();
        else expect(z.t!).toBeCloseTo(a.t, 8);
        const r = coupled(d, v, 0, 0, 60);
        if (r.t !== null) {
          const work = coefficient(60, recorded(d)).energy - coefficient(60, recorded(1.1)).energy;
          expect(r.work).toBeCloseTo(work, 4);
          expect(0.5 * mass * (v * v - r.arrival ** 2) * 1e12).toBeCloseTo(
            work + mass * g * (d - 1.1) * 1e9,
            4,
          );
        }
      }
    const lim = Math.sqrt(
      ((0.5 * 0.135 ** 2 - g * 0.0009) * mass * 1e12) / (recorded(2).energy - recorded(1.1).energy),
    );
    expect(lim).toBeCloseTo(70.13, 1);
    expect(coupled(2, 0.135, 0, 0, lim - 0.01).t).not.toBeNull();
    expect(coupled(2, 0.135, 0, 0, lim + 0.01).t).toBeNull();
    expect(coupled(2, 0.135, 0, 0, 75).t).toBeNull();
    expect(coupled(2, 0.135, 0.01, 0, 75).t).not.toBeNull();
    expect(coupled(2, 0.22, 1e12, 0.5, 40).t!).toBeCloseTo(coupled(2, 0.22, 0, 0, 20).t!, 8);
    expect(coupled(2, 0.22, 0, 1, 75).t!).toBeCloseTo(flight(2, 0.22, 0, 0).t!, 8);
    expect(coupled(2, 0.22, 0.1, 0, 1).left).toBeLessThan(1e-15);
    expect(() => coupled(2, 0.22, 0, 0, 81)).toThrow();
    expect(() => flight(1, -2, 0, 0)).toThrow();
  });
});
describe("Optically gated terminal charge", () => {
  it("compares the two integrals with all files and the independent Python calculation", () => {
    expect(Object.keys(names).length).toBe(11);
    expect(examples).toHaveLength(11);
    expect(tests).toBe(792);
    expect(assessment).toHaveLength(132);
    for (const r of examples) {
      const a = trace(r.name);
      expect(a.t.length).toBe(1601);
      expect(a.maxGap).toBeCloseTo(0.0625, 9);
      const s = sample(a, gates, ideal);
      [s.ref, s.impact].forEach((w, i) => {
        expect(w.value).toBeCloseTo(r.obs[i], 5);
        expect(w.cap).toBeCloseTo(r.endpoint[i], 5);
        expect(w.leak).toBeCloseTo(r.resistor[i], 5);
        expect(w.error).toBe(0);
        expect(Math.abs(w.value - r.truth[i])).toBeLessThanOrEqual(0.001 * exampleFloor(r.name) + 1e-6);
      });
      if (r.name === "negative") {
        expect(s.impact.value).toBeLessThan(0);
        expect(s.impact.cap).toBeGreaterThan(0);
      }
      if (r.name === "pulse" || r.name === "negative") {
        const w = sample(a, gates).result.answer!;
        expect(w.lo).toBeLessThan(r.step);
        expect(w.hi).toBeGreaterThan(r.step);
        expect(w.lo * w.hi).toBeGreaterThan(0);
      }
    }
    expect(exampleFloor("strong")).toBe(25);
    expect(() => exampleFloor("noSuchWave")).toThrow();
  });
  it("includes extrema between gate times, along with independent voltage and component tolerances", () => {
    const a = decode(coords([0, 1, 3, -8, 11, 15, -5, -10, 0, 9, 15, -8]));
    const at = [1.5, 4.3, 7, 9.5];
    const h = { ...ideal, jitter: 1000, cf: 1, rf: 0.1, cal: 0.5, diffUV: 2 };
    const r = sample(a, at, h);
    for (let j = 0; j <= 100; j++) {
      const b = sample(
        a,
        at.map((v, i) => v + (i % 2 ? -1 : 1) * (j / 50 - 1)),
        { ...ideal, cf: 1.005, rf: 0.0995 },
      );
      for (const k of ["ref", "impact"] as const)
        expect(Math.abs(r[k].value - b[k].value)).toBeLessThanOrEqual(r[k].error);
    }
    const linear = decode(coords([0, 100, 200, 300, 400]));
    expect(sample(linear, [0.25, 1.75, 2, 4], ideal).ref.value).toBeCloseTo(-1.65, 9);
  });
  it("rejects hostile or malformed samples and unobserved gates", () => {
    const str = coords([1, 2, 3, 4, 5]);
    const z = decode("\uFEFF" + str);
    for (const bad of [
      "",
      str.replace("0,1", "1,1"),
      str.replace("2,3", "1,3"),
      str.replace("0,1", "0,=1+1"),
      str.replace("0,1", "0,1e999"),
      str.replace("0,1", "0,-1450"),
      str.replace("ms", "s"),
      str.replace("0,1,0", "0,1"),
    ])
      expect(() => decode(bad)).toThrow();
    for (const at of [
      [0, 1, 2],
      [NaN, 1, 2, 3],
      [0, 2, 1, 3],
      [0, 1, 2, 4.01],
      [0, 1, 1, 2],
    ])
      expect(() => sample(z, at, ideal)).toThrow();
    for (const adjust of [
      { rf: 0 },
      { cf: -1 },
      { cal: 100 },
      { old: NaN },
      { diffUV: Infinity },
      { jitter: 500 },
    ])
      expect(() => sample(z, [0.5, 1.5, 2.5, 3.5], { ...ideal, ...adjust })).toThrow();
  });
});
