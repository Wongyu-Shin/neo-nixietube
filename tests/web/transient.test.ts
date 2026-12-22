import { describe, it, expect } from "vitest";
import { reference, inventory } from "../../web/app/gallium/oxide/model";
import { analysis, homography, W, H, type Quad } from "../../web/app/gallium/oxide/frame";
import { samples as streak, clock, resistance, snapshot } from "../../web/app/gallium/streak/model";
import { ledger, table as single, crossed, independent } from "../../web/app/gallium/pulse/model";
import { checked, compare, table, samples, find } from "../../web/app/gallium/relay/model";
import { data, lightRange, response, select } from "../../web/app/gallium/induction/model";
import {
  views,
  lookup,
  decode,
  images,
  diameter,
  aperture,
  bytes,
  matrix,
} from "../../web/app/gallium/flash/model";
import { mark, factor, stats, selectMap } from "../../web/app/gallium/uv/model";
import {
  table as routes,
  originals,
  detail,
  path,
  design,
  budget,
  get,
  positions,
  sources,
} from "../../web/app/gallium/guide/model";
describe("image and contact controls", () => {
  it("subtracts liquid and uses the same oxygen budget for each allocation", () => {
    const a = inventory(reference),
      b = inventory({ ...reference, ppm: 0 });
    expect(a.v).toBeLessThan(reference.volume);
    expect(b.areaHalf).toBe(0);
    expect(b.seconds).toBeNull();
    expect(b.bound).toBe(a.bound);
    expect(inventory({ ...reference, ppm: a.waterPpm }).oxide).toBeCloseTo(a.bound, 8);
    expect(inventory({ ...reference, ppm: a.targetPpm }).whole).toBeCloseTo(0.5, 8);
    expect(() => inventory({ ...reference, volume: 0 })).toThrow();
  });
  it("maps a tilted set of fiducials to the four specified corners", () => {
    const pts: Quad = [
      [44, 17],
      [647, 30],
      [601, 401],
      [9, 348],
    ];
    const { at } = homography(pts);
    const corners = [
      [-15, 10],
      [15, 10],
      [15, -10],
      [-15, -10],
    ];
    for (const [i, [x, y]] of corners.entries())
      at(x, y).forEach((p, j) => expect(p).toBeCloseTo(pts[i][j], 8));
    expect(() => homography([pts[0], pts[1], pts[3], pts[2]])).toThrow();
  });
  it("counts a one square millimetre stripe without inventing an electrical signal", () => {
    const change = new Float32Array(W * H);
    for (let i = 0; i < 24; i++) change.fill(63, W * (H / 2 + i) + W / 2, W * (H / 2 + i) + W / 2 + 24);
    const a = analysis(
      { blank: new Float32Array(W * H), change, reference: 2, minimum: 12, clipped: 0, offset: 0 },
      10,
    );
    expect(a.output.map((z) => z.hit)).toEqual([0, 1, 0]);
    expect(a.warnings).toEqual([]);
  });
  it("matches the continuous RC curve to the tabulated endpoints", () => {
    const r = streak("gap16"),
      a = r[0];
    for (const fraction of [0.01, 0.1, 0.9]) {
      const ohms = resistance(a.cap, fraction, 1000);
      expect(clock(a.cap, ohms, 1000).alpha).toBeCloseTo(fraction, 10);
    }
    expect(snapshot("gap16", 1).heat).toBeCloseTo(a.energy - r.at(-1)!.energy, 4);
    expect(snapshot("gap16", 0).heat).toBe(0);
    expect(() => clock(a.cap, -1, 0)).toThrow();
  });
});
describe("independent electron starts and transient histories", () => {
  it("matches thresholds and conserved work", () => {
    for (const a of samples) {
      expect(crossed(a, 120)).toBe(a.k);
      expect(a.k + a.stop + a.uncertain).toBe(800);
    }
    expect(independent(0, 800, 50)).toBe(0);
    expect(independent(800, 800, 1)).toBe(1);
    for (const z of [...single, ...table]) {
      expect(z.charge_error).toBeLessThan(1e-7);
      const v = ledger(z);
      if (!v) continue;
      expect(Math.abs(v.accounted - z.drop_pJ!)).toBeLessThan(0.005);
      expect(Math.abs(v.electrical - z.drop_pJ!)).toBeLessThan(0.005);
    }
  });
  it("counts changed histories as well as changes to the total", () => {
    for (const a of checked) {
      const { counts } = compare(a.name);
      expect(counts[1] + counts[2]).toBe(a.changed);
      expect(counts[1] + counts[3]).toBe(a.updated.k);
      expect(counts[2] + counts[3]).toBe(a.frozen.k);
    }
    expect(compare("pair").counts).toEqual([512, 23, 23, 242]);
    expect(find("pair-1").maximum).toBeLessThan(1000);
  });
  it("closes the exterior current budget within JSON rounding", () => {
    for (const d of Object.values(data)) {
      expect(d.t.length).toBe(d.light.length);
      for (const [k, pad] of d.signal.entries()) {
        const err = pad.map((q, i) => Math.abs(q - d.surface[k][i] - d.gas[k][i] - d.liquid[k][i]));
        expect(Math.max(...err)).toBeLessThan(3e-7);
      }
    }
    const z = data["pair-pair-0"];
    expect(select(z.signal, 1, "sum").at(-1)).toBeCloseTo(0.008351, 5);
    expect(select(z.signal, 1, "diff").at(-1)).toBeCloseTo(2.12296, 5);
  });
  it("integrates a constant current and a subsequent open interval for any sample phase", () => {
    const r = response([0, 10, 20], [0, 5, 5], 2, 5, 2, 0.25);
    expect(r.stamps[0]).toBe(0.5);
    expect(r.v[1]).toBeCloseTo(2.5 * (1 - Math.exp(-1)), 9);
    expect(r.v[2]).toBeCloseTo(r.v[1] * Math.exp(-1), 9);
    expect(r.read[0]).toBeCloseTo(2.5 * (1 - Math.exp(-0.05)), 9);
    expect(r.captured).toBeLessThan(r.peak);
    expect(response([0, 1], [1, 2], 1, 1, 4, 0.5).read).toEqual([]);
    expect(lightRange([0, 2, 4], [0, 4, 20], -1, 3)).toBe(4);
    expect(lightRange([0, 2, 4], [0, 4, 20], 1, 5)).toBe(18);
    expect(() => response([0, 0], [1, 2], 1, 1, 1, 0)).toThrow();
  });
});
describe("spectral, spatial and waveguide budgets", () => {
  it("maps every camera to a stored image and keeps the spectral probability normalized", () => {
    expect(views.length).toBe(136);
    views.forEach((a, i) => expect(lookup(a.distance, a.angle, a.azimuth, a.glass)).toBe(i));
    matrix.forEach((z) => expect(z.reduce((a, b) => a + b)).toBeCloseTo(1, 6));
    const d = diameter(300);
    expect(d).toBeCloseTo(0.872665, 5);
    const b = new Uint8Array(images.length * bytes).fill(255);
    const vals = decode(b, 0);
    expect(vals[0]).toBe(images[0].scale);
    expect(
      Math.abs(aperture(vals, 0, 0, d) / (Math.PI * (d / 0.32) ** 2 * images[0].scale) - 1),
    ).toBeLessThan(0.02);
    expect(() => decode(b.subarray(1), 0)).toThrow();
  });
  it("keeps the rejected starting points out of UV collection", () => {
    for (const z of stats) {
      const sum = z.loss + z.liquid + z.inside + z.atoms + z.exterior + z.unresolved;
      expect(Math.abs(sum / z.total - 1)).toBeLessThan(2e-7);
    }
    for (const kind of ["top", "bottom", "side", "outer"]) {
      const m = selectMap(kind),
        t = mark(kind);
      expect(m.a.length).toBe(m.w * m.h);
      expect(t.rod).toBeCloseTo(t.checked * factor, 4);
    }
  });
  it("traces the recorded path within the intended port and conserves each weighted ray bundle", () => {
    const x = path.at(-1)!;
    expect(Math.abs(x[0] - 15.25)).toBeLessThan(0.35);
    expect(Math.abs(x[1])).toBeLessThan(1e-6);
    for (const z of [...routes, ...originals, ...detail]) {
      const sum = z.coupled + z.bulk + z.plane + z.mirror + z.stem_loss + z.residual;
      expect(Math.abs(sum / z.collected - 1)).toBeLessThan(2e-7);
      expect(z.input).toBeGreaterThanOrEqual(z.collected);
    }
    for (const a of [0.85, 0.9, 0.95, 0.98, 0.99])
      for (const b of [0.8, 0.9, 0.95, 0.98, 0.99, 0.995, 0.999]) expect(design(a, b).inner).toBe(b);
    for (const k of Object.keys(sources))
      for (const z of Object.keys(positions)) expect(get(z, k).pupil).toBeGreaterThan(0);
  });
  it("keeps the lead loss separate from conversion and extraction", () => {
    const a = get("direct2"),
      b = get("lead2");
    expect(a.collected).toBe(b.collected);
    expect(a.coupled).toBeCloseTo(b.coupled + b.stem_loss, 0);
    const u = budget(b, 1, 1, 7, 54),
      v = budget(b, 0.8, 0.8, 7, 54);
    expect(u.illumination).toBeCloseTo(80.16, 2);
    expect(v.illumination).toBeLessThan(54);
    expect(u.required).toBeCloseTo(0.674, 3);
    expect(budget(b, 1, 1, 3.5, 54).illumination).toBeCloseTo(u.illumination / 4, 5);
  });
});
