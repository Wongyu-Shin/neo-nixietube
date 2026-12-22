import { describe, expect, it } from "vitest";
import { decode, template, synthesize, invert, columns } from "../../web/app/gallium/rings/inverse";
import { frame, spec, bands, positions, devices } from "../../web/app/gallium/rings/model";
import { ringGaps } from "../../web/app/study/ringGaps";
import { response, envelope, apparatus, choices } from "../../web/app/gallium/release/response";
import study from "../../web/app/gallium/rings.json";

const thin = spec("thin").rows;
const make = (x = -6, y = 3, p = 20, h = 3, post = false) =>
  synthesize(thin[frame(h)], x, y, p, post ? thin[0] : undefined);
const known = template(make());

describe("Floating guard and reference", () => {
  it("keeps the two near-onset profiles and aligns all five masks", () => {
    expect(positions).toEqual(ringGaps);
    expect(positions).toHaveLength(27);
    expect(thin[frame(2.21)].dry[0]).toBeCloseTo(0);
    expect(thin[frame(2.21)].dry[1]).toBeGreaterThan(0);
    expect(thin[frame(2.22)].dry[0]).toBeGreaterThan(0);
    for (const k of Object.keys(devices)) {
      expect(spec(k).rows.map((x) => x.h)).toEqual(ringGaps);
      for (const [i, r] of spec(k).rows.entries()) {
        const pts = study.shapes[i].profile;
        expect(pts).toHaveLength(101);
        for (const j of [0, 1])
          expect(r.dry[j] + study.shapes[i].area[j]).toBeCloseTo(study.shapes[0].area[j], 4);
        expect(pts[0][0]).toBeCloseTo(r.R[0], 5);
        expect(pts[100][0]).toBeCloseTo(r.R[1], 5);
        expect(pts[100][1]).toBeCloseTo(r.h, 5);
      }
    }
    expect(bands("thin")[0].outer - bands("thin")[0].inner).toBeCloseTo(0.28, 8);
    expect(() => frame(2.205)).toThrow();
    expect(() => spec("unknown")).toThrow();
  });
  it("does not pass missing data or a second record as zero", () => {
    expect(columns.length).toBe(20);
    expect(decode(known.replaceAll("-", "−"))).toEqual(decode(known));
    expect(decode(known.replace("\n", "\r\n"))).toEqual(decode(known));
    for (const x of ["", "NaN", "Infinity", "-", "0x1", "1e999"]) {
      expect(decode(known.replace(/\n[^,]*/, "\n" + x))).toBeNull();
    }
    expect(decode(known + "\n0")).toBeNull();
    expect(decode(known.replace("pF", "nF"))).toBeNull();
    expect(decode(known + ",0")).toBeNull();
  });
  it("recovers both signs and keeps instrument errors separate from geometry", () => {
    const z = invert(decode(known)!);
    if (!z.ok) throw Error(z.reason);
    expect(z.sigma[0]).toBeCloseTo(-5.8850869, 5);
    expect(z.sigma[1]).toBeCloseTo(2.949589, 5);
    expect(z.bounds[0][0]).toBeGreaterThan(-6);
    for (const i of [0, 1]) {
      expect(z.bounds[i][0]).toBeLessThan(z.sigma[i]);
      expect(z.bounds[i][1]).toBeGreaterThan(z.sigma[i]);
      expect(Math.abs(z.sigma[i] - [-6, 3][i])).toBeLessThan(thin[frame(3)].error[i]!);
    }
    const reverse = invert(make(6, -3, -20));
    if (!reverse.ok) throw Error(reverse.reason);
    for (const i of [0, 1]) expect(reverse.sigma[i]).toBeCloseTo(-z.sigma[i], 5);
  });
  it("checks common drive closure and uncertain reference before taking ratios", () => {
    const r = make();
    expect(invert({ ...r, mutual: [-0.0001, -0.1, -0.2] }).ok).toBe(false);
    expect(invert({ ...r, mutual: [-0.2, 0.1, -0.2] }).ok).toBe(false);
    expect(invert({ ...r, upper: r.lower }).ok).toBe(false);
    expect(invert({ ...r, kappa: 0 }).ok).toBe(false);
    expect(invert({ ...r, q: [1, 2, 3, NaN] }).ok).toBe(false);
    expect(invert(make(0, 0, 30, 2.2)).ok).toBe(false);
  });
  it("shows the false signal when zeroing after placement", () => {
    const a = invert(make(0, 0, 30)),
      b = invert(make(0, 0, 30, 3, true));
    if (!a.ok || !b.ok) throw Error("unresolved");
    for (const i of [0, 1]) {
      expect(a.sigma[i]).toBeCloseTo(0, 4);
      expect(b.sigma[i]).toBeCloseTo(-0.444, 2);
    }
  });
});

describe("Elapsed time at a retreating contact", () => {
  it("recovers the product of the time constant and speed with correct units", () => {
    const a = response("thin", 20, 3, 6),
      b = response("thin", 5, 12, 6);
    expect(a[9].avg).toBeCloseTo(9.241, 3);
    for (const [i, x] of a.entries()) {
      expect(x.signal).toEqual(b[i].signal);
      expect(4 * x.avg).toBeCloseTo(b[i].avg, 6);
      expect(x.apparent * x.area).toBeCloseTo(x.signal, 7);
    }
    expect(() => response("thin", 0, 1, 3)).toThrow();
    expect(() => response("thin", 50, 41, 3)).toThrow();
  });
  for (const k of Object.keys(choices)) {
    it(k + " preserves true inputs and rejects incompatible histories", () => {
      const m = apparatus(k);
      for (const e of m.examples) {
        for (const [j, [a, b]] of e.interval.entries()) {
          if (e.name === "mismatch") {
            expect([a, b]).toEqual([null, null]);
            continue;
          }
          expect(a).not.toBeNull();
          expect(a!).toBeLessThanOrEqual(e.truth[j] + 1e-5);
          if (j === 0) expect(b).toBeNull();
          if (b !== null) expect(b + 1e-5).toBeGreaterThanOrEqual(e.truth[j]);
        }
      }
      const brief = envelope(k, "short");
      expect(brief.interval[0][0]).toBe(0);
      expect(envelope(k, "weak").interval[0][0]).toBeGreaterThan(0);
      expect(Math.max(...brief.rows.map((r) => r.signal))).toBeLessThan(0.054);
      for (const speed of [2, 5, 20, 50])
        for (const tau of [0.1, 0.5, 3, 40]) {
          const q = response(k, speed, tau, 6);
          expect(q.every((r) => r.signal > 0 && r.apparent <= 6.001 && Number.isFinite(r.avg))).toBe(true);
        }
    });
  }
});
