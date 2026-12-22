import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  decode,
  estimate,
  schedule,
  clock,
  twins,
  spans,
  sets,
  analyzers,
  photons,
  samples,
  both,
  stokes,
  errors,
} from "../../web/app/gallium/edge/model";
import {
  judge,
  start,
  check,
  minimum,
  sample,
  confidence,
  threshold,
  readout,
  parse,
  text,
  type Coating,
} from "../../web/app/gallium/edge/light";
import { guidePath, rayContact } from "../../web/app/study/edgePath";
const file = (name: string) =>
  Uint8Array.from(readFileSync(new URL("../../web/public/optics/edge-" + name + ".bin", import.meta.url)))
    .buffer;
const near = decode(file("near"));
describe("grazing ellipsometry at the moving edge", () => {
  it("aligns the three-dimensional guide with the glass and the two keep-out rings", () => {
    const path = rayContact();
    expect(guidePath()).toHaveLength(15);
    expect(path.slice(2, -2).filter((p) => p.z === 0.17)).toHaveLength(6);
    expect(path[7]).toMatchObject({ y: 0, z: 0, r: 4.7 });
    expect(path.some((p) => p.blocked)).toBe(false);
    expect(rayContact(4.7, 0.085, 2, false).some((p) => p.port && p.blocked)).toBe(true);
    expect(rayContact(4.7, 0.085, 1.8).some((p) => !p.port && p.blocked)).toBe(true);
    expect(() => guidePath(0.2)).toThrow();
  });
  it("browser and Python accept the same projection envelopes", () => {
    for (const { key } of sets) {
      const d = decode(file(key));
      for (const a of spans.filter((w) => w.key === key)) {
        const got = estimate(d, a, a.error);
        expect(got).toMatchObject({ lo: 1000 * a.lo, hi: 1000 * a.hi, count: a.count, clipped: false });
      }
    }
  });

  it("keeps the moving position inside finite shutter bounds", () => {
    for (const { key } of sets) {
      const d = decode(file(key));
      for (const exp of samples) {
        const a = clock.filter((z) => z.exposure === exp);
        const b = schedule(d, 0.001, exp, 200, a);
        expect(b.frames.every((f, i) => f.lo <= 1000 * a[i].r && f.hi >= 1000 * a[i].r)).toBe(true);
        if (exp === 10 && key === "near") {
          expect(b.compare.e).toBeCloseTo(0.04021, 5);
          expect(b.local?.e).toBeCloseTo(0.05228, 5);
          expect(b.local?.rows.length).toBe(48);
        }
      }
    }
    expect(() =>
      schedule(
        near,
        0.001,
        5,
        40,
        clock.filter((z) => z.exposure === 5),
      ),
    ).toThrow();
  });
  it("flags saturation, impossible readings and resolves shifted pairs", () => {
    const a = estimate(near, errors[8], 0.001),
      b = estimate(near, errors[9], 0.001);
    const p = both(a, b)!;
    expect(p.lo).toBeLessThanOrEqual(4689);
    expect(p.hi).toBeGreaterThanOrEqual(4689);
    expect(p.minCenter).toBeLessThanOrEqual(5);
    expect(p.maxCenter).toBeGreaterThanOrEqual(5);
    expect(estimate(near, { q: 0.9, u: 0.9 }, 0.1)).toBeNull();
    expect(both(null, a)).toBeNull();
    expect(() => decode(new ArrayBuffer(20))).toThrow();
    expect(() => stokes([1, 0, 0, 0])).toThrow();
    const x = analyzers(twins[0]);
    expect(stokes(x).q).toBeCloseTo(twins[0].q, 5);
    expect(stokes(x.map((v) => v * 5))).toEqual(stokes(x));
    expect(photons(0.001, 10).electrons).toBe(9e6);
    expect(photons(0.001, 10).microwatt).toBeCloseTo(1.412, 2);
  });
  it("matches the direct 20 degree projections against an independent time integral", () => {
    for (const k of check) {
      const s = { ...start, key: k.key as Coating, trans: k.trans, eta: k.eta, factor: k.factor };
      if (k.allowed === null) expect(() => judge(s)).toThrow();
      else {
        const z = judge(s);
        expect(z.compare.e).toBeCloseTo(k.allowed, 7);
        expect(z.noise).toBeCloseTo(k.stat, 7);
        expect(z.frames[0].hi - z.frames[0].lo).toBe(k.span);
      }
    }
  });
  it("checks an engineering minimum before interpreting measured data", () => {
    const result = judge(start);
    expect(result.compare.e).toBeGreaterThan(0.05);
    expect(judge(start, parse(text(start))).compare.e).toBe(result.compare.e);
    const v = threshold(start)!;
    expect(v.counts).toBeCloseTo(8443498, -1);
    expect(v.counts).toBeLessThan(result.counts);
    expect(judge(start, { ...sample(start), counts: v.counts, dry: v.dry }).compare.e).toBeGreaterThan(0.05);
    expect(() => judge(start, { ...sample(start), counts: 100, dry: 100 })).toThrow(/반지름/);
    expect(minimum(confidence(10000, 10000, 61), 61, 1)).toBeCloseTo(10000, -1);
    expect(readout({ q: 1, u: 0 }, 45)).toBeCloseTo(0);
    expect(() => parse("0,2\n2,3")).toThrow();
    expect(() => parse("0,.5,1,1\n0,.5,1,1")).toThrow();
    expect(() => judge({ ...start, angle: 19, key: "wide" })).toThrow();
  });
});
