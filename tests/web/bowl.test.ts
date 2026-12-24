import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
  ball,
  contact,
  current,
  byClock,
  D,
  copies,
  faces,
  positions,
  opticalCenter,
  part,
  type Pose,
} from "../../web/app/gallium/bowl/geometry";
import { invert, detect, ring, type Pixels } from "../../web/app/gallium/bowl/centres";
import { align, findControls, rectify } from "../../web/app/gallium/bowl/rectify";
import { cradle, net, nominal } from "../../web/app/gallium/bowl/sleeve";
import { slack, missing, freeFall } from "../../web/app/gallium/bowl/turn";
import { slots, measure, compare, expected } from "../../web/app/gallium/bowl/sheet";
import { readMarks, visibleRatio } from "../../web/app/gallium/bowl/ink";
import { indexes } from "../../web/app/gallium/bowl/frames";
import { parse, inspect, example, examples, print, fields } from "../../web/app/gallium/bowl/pairing";
import arc from "../../web/app/gallium/bowl/arc.json";
import paired from "../../web/app/gallium/bowl/paired.json";
import camera from "../../web/app/gallium/bowl/camera.json";
import fall from "../../web/app/gallium/bowl/descent.json";
import charts from "../../web/app/gallium/bowl/charts.json";
import anchor from "../../web/app/gallium/bowl/anchor.json";
import shapes from "../../web/app/gallium/bowl/shapes.json";

const sharp = createRequire(new URL("../../web/package.json", import.meta.url))("sharp");
const file = (name: string) => readFileSync(new URL("../../web/public/" + name, import.meta.url));
const lab = (name: string) => file("lab/metal-bowl-" + name + ".csv").toString();
async function pixels(name: string, w?: number, turn = 0): Promise<Pixels> {
  const img = sharp(file("optics/bowl-" + name + ".webp"));
  if (w) img.resize(w);
  const o = await img.rotate(turn).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: o.info.width, height: o.info.height, data: new Uint8ClampedArray(o.data) };
}

describe("revolving cell with a single drop", () => {
  it("keeps the measured irregular clock when the source skips exposures", () => {
    for (const p of arc.points) {
      expect(p.ms).toEqual(2 * Math.floor((5 * p.i + 1) / 4));
      expect(byClock(p.ms)).toBe(p.i);
      expect(byClock(p.ms + 1.99)).toBe(p.i);
      if (p.i > 27) expect(byClock(p.ms - 1e-5)).toBe(p.i - 1);
    }
    expect(() => byClock(NaN)).toThrow();
    expect(() => current(124)).toThrow();
  });
  it("measures the signed volume of all WebGL surfaces after remapping axes", () => {
    const ix = faces();
    for (const form of shapes.forms) {
      const a = positions(form);
      let v = 0;
      for (let j = 0; j < ix.length; j += 3) {
        const i = ix[j] * 3,
          k = ix[j + 1] * 3,
          l = ix[j + 2] * 3;
        v +=
          a[i] * (a[k + 1] * a[l + 2] - a[k + 2] * a[l + 1]) +
          a[i + 1] * (a[k + 2] * a[l] - a[k] * a[l + 2]) +
          a[i + 2] * (a[k] * a[l + 1] - a[k + 1] * a[l]);
      }
      expect(Math.abs(v / 6 - shapes.ul)).toBeLessThan(3e-6);
    }
  });
  it("checks the ideal touch angle independently using the six reflected distances", () => {
    for (const lag of [0, 2, 5, 10, 15, 20]) {
      const theta = contact(lag)!;
      const { x, z } = ball(theta, lag);
      const points = copies(x, z);
      const distances = points.flatMap(([a, b], k) =>
        points.slice(k + 1).map(([j, l]) => Math.hypot(j - a, l - b)),
      );
      expect(Math.min(...distances)).toBeCloseTo(D, 8);
    }
    const p: Pose = {
      mode: "parts",
      camera: 0,
      rotate: 30,
      lag: 0,
      film: false,
      beta: 15,
      i: 99,
      spread: 100,
      windows: false,
      reset: 0,
    };
    const f = opticalCenter(p);
    expect(f.x).toBeCloseTo(0.57, 2);
    expect(part(p, "nearWindow").shown).toBe(false);
    expect(part({ ...p, windows: true }, "nearWindow").shown).toBe(true);
    expect(part({ ...p, mode: "bead" }, "bead").shown).toBe(true);
    expect(opticalCenter({ ...p, film: true, i: 27 }).x).toBe(current(27).x_mm);
  });
  it("recovers a known in-plane arc after perspective and a mirrored ordering", () => {
    const project = (x: number, z: number) => {
      const w = 1 + 0.013 * x - 0.018 * z;
      return { x: (204 + 28 * x - 6 * z) / w, y: (219 + 9 * x - 42 * z) / w };
    };
    const ref = anchor.controls.map(([x, z]) => project(x, z));
    for (const theta of [0, 10, 15, 20, 25, 30])
      for (const beta of [0, theta / 2, theta]) {
        const a = ball(theta, beta);
        const pts = copies(a.x, a.z)
          .map(([u, w]) => project(u, w))
          .reverse();
        const fit = invert(pts, theta, 0.0001);
        expect(fit.compatible).toBe(true);
        expect(fit.estimate).toBeCloseTo(beta, 7);
        const pt = rectify(project(a.x, a.z), ref);
        expect(pt.x).toBeCloseTo(a.x, 8);
        expect(pt.z).toBeCloseTo(a.z, 8);
      }
    expect(() => ring(new Array(6).fill(project(0, 0)))).toThrow();
    expect(() =>
      rectify(
        project(0, 0),
        ref.map(() => ref[0]),
      ),
    ).toThrow();
  });
  it("reads the printed-plane ray traces, including a deliberately invalid control", async () => {
    for (const row of charts.cases.filter((x) => ["cross", "stay", "free"].includes(x.case))) {
      const im = await pixels("chart-" + row.case);
      const c = align(detect(im, 24), findControls(im, 24), row.theta);
      expect(c.close).toBeTruthy();
      expect(c.medianAngle).toBeCloseTo(row.phase, 0);
    }
    const broken = await pixels("chart-apex");
    const read = () => align(detect(broken, 40), findControls(broken, 40), 30);
    let ok = false;
    try {
      ok = read().close;
    } catch {
      /* a clipped mark can also be rejected before fitting */
    }
    expect(ok).toBeFalsy();
  });
  it("matches the developed paper stock to the backs of two finite plates", () => {
    const a = cradle(nominal);
    expect(a.roof - a.top).toBeCloseTo(nominal.free);
    expect(a.step).toBe(6);
    expect(net(nominal)).toContain("svg");
    expect(() => cradle({ ...nominal, t: 25 })).toThrow();
  });
  it("does not interpolate a missing image or accept an out-of-bounds WebP", () => {
    const n = 61,
      offset = 8 + (n + 1) * 4;
    const array = new ArrayBuffer(offset + 16 * n);
    const data = new DataView(array);
    data.setUint32(0, 0x4e424c31);
    data.setUint32(4, n, true);
    for (let i = 0; i <= n; i++) {
      data.setUint32(8 + i * 4, 16 * i, true);
      if (i < n) {
        data.setUint32(offset + 16 * i, 0x52494646);
        data.setUint32(offset + 16 * i + 4, 8, true);
        data.setUint32(offset + 16 * i + 8, 0x57454250);
      }
    }
    expect(indexes(array, "spin").at(-1)).toEqual([array.byteLength - 16, array.byteLength]);
    expect(() => indexes(array, "roll")).toThrow();
    data.setUint32(40, 500000, true);
    expect(() => indexes(array, "spin")).toThrow();
  });
});
describe("conditional force and calibrated image tests", () => {
  it("keeps the true gravity direction even with irregular sample spacing", () => {
    const t = fall.t,
      g = fall.gp;
    const a = -3.1;
    const synthetic = t.map((x) => -85 + 6 * x + 0.5 * g * x * x * Math.sin((a * Math.PI) / 180));
    const sol = freeFall(t, synthetic, g, 0)!;
    expect(sol.lo).toBeCloseTo(a, 8);
    expect(sol.hi).toBeCloseTo(a, 8);
    expect(slack(t, synthetic, g, a)).toBeLessThan(1e-8);
    const x = fall.tracks[2].xy.map((p) => p[0]),
      band = freeFall(t, x, g, 0.5)!;
    expect(slack(t, x, g, band.lo)).toBeCloseTo(0.5, 7);
    expect(slack(t, x, g, -5.797)).toBeGreaterThan(1);
    const r = arc.points.filter((p) => p.i >= fall.frame && p.i <= fall.last);
    const q = missing(
      r.map((p) => p.ms),
      r.map((p) => p.deg - 0.5),
      r.map((p) => p.deg + 0.5),
      band.lo,
    )!;
    expect(q.force).toBeCloseTo(fall.ranges[4].force, 6);
    expect(q.down_min).toBeCloseTo(fall.ranges[4].down_min, 6);
    expect(missing(t, synthetic, synthetic, 0)).toEqual(null);
    expect(() => freeFall([0, 1, 1], [0, 1, 2], g, 1)).toThrow();
  });
  it("matches all six independent Python estimates on 30 paired perturbations", () => {
    for (const row of camera.cases) {
      const data = example(row.at, row.change as keyof typeof examples);
      const a = parse(data);
      expect(parse(print(a))).toEqual(a);
      const report = inspect(row.at, a);
      report.results.forEach((q, j) => {
        expect(q.eta).toBeCloseTo(row.values[j], 6);
        expect(q.contrib.reduce((a, b) => a + b)).toBeCloseTo(q.eta, 10);
      });
    }
    for (const t of [24, 36, 40]) {
      const sample = parse(lab("pair-" + t));
      const result = inspect(t, sample).results.at(-1)!;
      expect(result.eta).toBeCloseTo(0.1, 2);
      expect(result.budget).toBeLessThan(0.04);
    }
  });
  it("rejects incomplete, duplicated and invalid CSV rows", () => {
    const good = lab("pair-24");
    expect(parse("\uFEFF" + good.replaceAll("\n", "\r\n")).b.length).toBe(13);
    for (const text of [
      good.slice(0, 123),
      good.replace(fields, "a,b,c"),
      good.replace("-12,", "-10,"),
      ...["", "NaN", "1e999", "-0x11", "0,0", "Infinity", "=SUM(A1:A9)"].map((s) =>
        good.replace(/-12,[^,]+,/, "-12," + s + ","),
      ),
    ])
      expect(() => parse(text)).toThrow();
    expect(() => inspect(25, parse(good))).toThrow();
  });
  it("decodes all 240 print variants and compares them with independent area integration", async () => {
    let count = 0,
      worst = 0;
    for (const w of [360, 540, 920, 1544])
      for (const rot of [0, 90, 180, 270]) {
        const pics = await Promise.all(slots.map((t) => pixels("sheet-" + t, w, rot)));
        for (const threshold of [24, 40, 64]) {
          const result = pics.map((pic) => measure(pic, threshold));
          expect(result.map((r) => r.slot)).toEqual([...slots]);
          count += result.length;
          for (const r of result.slice(1)) {
            expect(Math.abs(r.angles! - r.slot)).toBeLessThan(0.15);
            const test = compare(r, result[0]);
            expect(test.valid).toBeTruthy();
            expect(Math.sign(test.test)).toBe(Math.abs(r.slot) === 30 ? 1 : -1);
            worst = Math.max(worst, ...expected(r.slot).map((q, j) => Math.abs(q - r.fractions[j])));
          }
        }
      }
    expect(worst).toBeLessThan(0.047);
    expect(count).toBe(240);
    const blank: Pixels = { width: 400, height: 400, data: new Uint8ClampedArray(640000) };
    expect(() => measure(blank, 40)).toThrow();
    expect(() => measure(blank, NaN)).toThrow();
  }, 40000);
  it("recognizes the two kinds of motion in Cycles views through both mirrors", async () => {
    for (const dir of [1, -1]) {
      const [ref, stick, flow] = await Promise.all(
        ["blankdisk", "pathdisk", "relaxdisk"].map((x) => pixels(x + "-" + dir * 30)),
      );
      for (const cut of [12, 25, 40, 48]) {
        const blank = readMarks(ref, dir, cut);
        const a = visibleRatio(readMarks(stick, dir, cut), blank, dir);
        const b = visibleRatio(readMarks(flow, dir, cut), blank, dir);
        expect(a.delta).toBeLessThan(-0.68);
        expect(b.delta).toBeGreaterThan(0.68);
        expect(Math.abs(a.extra! - 1)).toBeLessThan(0.15);
        expect(Math.abs(b.extra! - 1)).toBeLessThan(0.15);
        expect(a.minimum).toBeGreaterThan(0.3);
      }
    }
  }, 18000);
  it("checks a counterexample to one-sided reading and one to paired reading", () => {
    expect(paired.sweep.filter((r) => Math.min(r.ar, r.ap) <= 0)).toHaveLength(38);
    expect(paired.sweep.filter((r) => Math.min(r.br, r.bp) <= 0)).toHaveLength(27);
    expect(paired.sweep.every((r) => Math.min(r.ar + r.br, r.ap + r.bp) > 0)).toBe(true);
    const d = paired.fail.find((v) => v.reg === 0.2 && !v.paired && v.side === 0)!;
    expect(d.first).toBeLessThan(-0.35);
    expect(d.mean).toBeGreaterThan(0.17);
    const w = paired.fail.find((v) => v.reg === 0.25 && v.paired && v.side === 0)!;
    expect(w.power.every((x) => x < 0)).toBe(true);
  });
});
