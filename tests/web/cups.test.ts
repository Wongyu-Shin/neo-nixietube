import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { belt, aim, shift, visible, time, travel, type Pose } from "../../web/app/gallium/cups/geometry";
import { unpack, weight, material, pigment, pose } from "../../web/app/gallium/cups/heat";
import { interval, budget, parse, leg, pair, eventWarning, type Key } from "../../web/app/gallium/cups/read";
import { inspect, table } from "../../web/app/gallium/cups/inverse";
import codes from "../../web/app/gallium/cups/codes.json";
import { packet, clocks, cross, dot, digitise, tone, adcStep } from "../../web/app/gallium/cups/comb";
import pack from "../../web/app/gallium/cups/pack.json";
import rec from "../../web/app/gallium/cups/return.json";
import trace from "../../web/app/gallium/cups/trace.json";
import meta from "../../web/app/gallium/cups/map.json";
import cols from "../../web/app/gallium/cups/columns.json";

const bytes = (name: string) =>
  new Uint8Array(readFileSync(new URL("../../web/public/lab/" + name, import.meta.url)));
const csv = (name: string) => new TextDecoder().decode(bytes("metal-cups-leg-" + name + ".csv"));
const maxDiff = (a: number[], b: number[]) => Math.max(...a.map((n, j) => Math.abs(n - b[j])));
const template: Pose = { pos: 0, mode: "joint", angle: 0, reset: 0, indicate: true, cut: false };
describe("opposed through-bore pickup", () => {
  it("reproduces a third-order mains rejection filter and an independent irregular-clock solution", () => {
    const kernel = [1, 3, 6, 10, 15, 18, 19, 18, 15, 10, 6, 3, 1];
    expect(
      maxDiff(
        packet(kernel.map((_, i) => i / 300)),
        kernel.map((x) => x / 125),
      ),
    ).toBeLessThan(1e-12);
    for (const [name, v] of Object.entries(codes.examples)) {
      const weights = clocks(v.t, 0.4),
        z = v.v.map(digitise);
      const check = cross(v.t, z, 0.4);
      for (const i of [0, 1]) {
        const row = codes.fields.find(
          (r) => r.channel + r.jitter_us === name && r.duration_s === 0.4 && r.grouped === i,
        )!;
        expect(maxDiff(weights[i], v.reference[i])).toBeLessThan(2e-7);
        expect(dot(weights[i], z)).toBeCloseTo(row.estimate_fC, 7);
        expect(tone(v.t, weights[i], 60)).toBeCloseTo(row.tone60, 7);
        expect(tone(v.t, weights[i], 120)).toBeCloseTo(row.tone120, 7);
        for (let j = 0; j <= 43; j++) {
          const hz = 59.8 + (0.4 * j) / 43;
          expect(tone(v.t, weights[i], hz)).toBeLessThan(row.range60);
          expect(tone(v.t, weights[i], 2 * hz)).toBeLessThan(row.range120);
        }
        if (i) {
          expect(check.y).toBeCloseTo(row.estimate_fC, 7);
          expect(check.round).toBeCloseTo(row.round_fC, 7);
        }
      }
    }
    expect(() => packet(kernel)).toThrow();
    expect(() => clocks(codes.examples.M0.t.slice(0, 170), 0.4)).toThrow();
    expect(() => digitise(32767 * adcStep)).toThrow();
    expect(digitise(-1.5 * adcStep)).toBe(-2 * adcStep);
    expect(digitise(2.5 * adcStep)).toBe(2 * adcStep);
  });
  it("ties both arms to opposite lanes of one continuous 800 mm pitch line", () => {
    expect(Object.keys(pack.parts)).toHaveLength(66);
    expect(Object.keys(pack.movers)).toHaveLength(20);
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const pos = travel(t);
      const p = { ...template, pos };
      expect(time(pos)).toBeCloseTo(t, 7);
      expect(shift(p, "lake")[1]).toBeCloseTo(pos, 12);
      expect(shift(p, "disc")[1]).toBeCloseTo(-pos, 12);
      expect(shift(p, "GSense")[1]).toBe(0);
      expect(belt(190 + pos)[1]).toBeCloseTo(pos, 10);
      expect(belt(590 + pos)[1]).toBeCloseTo(-pos, 10);
      expect(aim({ ...p, mode: "follow" }).where[1]).toBeCloseTo(pos + 0.15);
      expect(pose(1, pos).seat).toBeCloseTo(pos + 1.427778);
    }
    for (let i = -300; i <= 800; i++) {
      const a = belt(i),
        b = belt(i + 800),
        c = belt(i + 0.02);
      expect(maxDiff(a, b)).toBeLessThan(1e-8);
      expect(Math.hypot(c[0] - a[0], c[1] - a[1])).toBeCloseTo(0.02, 6);
    }
    expect(visible(template, "web")).toBe(false);
    expect(visible({ ...template, mode: "open" }, "GOuter")).toBe(false);
    expect(visible({ ...template, mode: "open" }, "MOuter")).toBe(true);
  });
  it("decodes and bounds all 46 electrode maps and rejects malformed runs", () => {
    const data = bytes(meta.file);
    expect(meta.frames).toHaveLength(46);
    for (const [i, frame] of meta.frames.entries()) {
      expect(frame.mm).toBe(meta.stroke[Math.floor(i / 2)]);
      const image = unpack(data, frame);
      expect(image.length).toBe(81000);
      const seen = new Set(image);
      expect(seen.has(242) && seen.has(241) && seen.has(244)).toBe(true);
      if (i % 2) expect(seen.has(243)).toBe(true);
      expect(weight(243, frame)).toBe(frame.fluid);
      expect(weight(242, frame)).toBe(1);
      expect(weight(241, frame)).toBe(0);
    }
    expect(material(243)).toBe("액체금속");
    for (let i = 0; i <= 244; i++) expect(pigment(i).every((x) => x >= 0 && x <= 255)).toBe(true);
    expect(() => unpack(data.subarray(13), meta.frames[0])).toThrow();
    data[0] = 0;
    expect(() => unpack(data, meta.frames[0])).toThrow();
  });
  it("recovers the actual 390 quantised CSV samples and matches Python at all 49 positions", () => {
    const y = leg(csv("out"), 0.4, false);
    y.forEach((v, j) => {
      expect(v.t.length).toBe(195);
      expect(
        maxDiff(
          v.grid,
          trace.observations.map((a) => a[j]),
        ),
      ).toBeLessThan(1e-8);
    });
    for (const c of Object.values(rec.cases)) {
      const d = pair(csv(c.names[0]), csv(c.names[1]), c.time[0], c.time[1]);
      expect(maxDiff(d.delta.flat(), c.delta.flat())).toBeLessThan(1e-8);
      expect(maxDiff(d.values, c.verdict.estimate)).toBeLessThan(1e-8);
      const r = interval(d.values);
      expect(r.opposite).toBe(c.verdict.opposite);
      expect(r.balance).toBe(c.verdict.balance);
      expect(maxDiff(r.density.flat(), c.verdict.density.flat())).toBeLessThan(1e-10);
    }
  });
  it("fails closed on discontinuity, clipping, wrong ordering and incomplete tails", () => {
    const text = csv("in"),
      raw = text.trim().split("\n");
    expect(parse("\uFEFF" + text.replaceAll("\n", "\r\n"))[0].t).toHaveLength(195);
    for (const bad of ["", "0x1", "NaN", "1e440", ".256", "-.2559921875", "-.3", "0,0", "1_2"])
      expect(() => parse(text.replace(/,G,[^\n]+/, ",G," + bad))).toThrow();
    for (const bad of [
      raw.slice(0, -1),
      raw.slice(0, -6),
      raw.slice(5),
      [...raw.slice(0, 100), ...raw.slice(102)],
    ]) {
      expect(() => leg(bad.join("\n"), 0.4, true)).toThrow();
    }
    expect(() => parse(text.replace(",G,", ",M,"))).toThrow();
    expect(() => leg(text, 0.67, true)).toThrow();
    expect(() => parse(text, 0.1)).toThrow();
    expect(() => interval([1, 2], { ...budget, meter: -1 })).toThrow();
    expect(() => interval([1, 2], budget, 0)).toThrow();
  });
  it("shows why an apparently balanced cycle may carry zero head charge", () => {
    const a = rec.cases.offset.verdict.estimate;
    expect(interval(a).opposite).toBe(true);
    expect(interval(a, { ...budget, drift: 80 }).opposite).toBe(false);
    expect(eventWarning("offset", "park", 10, 0.05)).not.toBe("");
    expect(eventWarning("smudge", "fit", 50)).not.toBe("");
    expect(eventWarning("smudge", "fit", 400)).toBe("");
    expect(rec.cases.fast.verdict.opposite).toBe(false);
    expect(rec.cases.unpaired.verdict.balance).toBe(false);
  });
  const matrices = cols.channels.map((spec, j) => table(bytes(spec.file).buffer, j === 0 ? 0 : 1));
  it("reproduces independent HiGHS fits, both signs, the degenerate seam and the bound on mixed charge", () => {
    for (const e of rec.tests) {
      const i = e.channel === "G" ? 0 : 1;
      const data = (
        e.case === "single" || e.case === "strict" ? trace.observations : rec.cases[e.case as Key].delta
      ).map((row) => row[i]);
      const a = inspect(matrices[i], data, e.eta_fC, 5, [e.H_fC, e.B_fC, e.U_mV]);
      for (const k of ["required", "low", "high", "pos", "neg"] as const) {
        const v = a[k]!;
        expect(v.bound).toBeCloseTo(e[k], 3);
        expect(Math.abs(v.gap)).toBeLessThan(0.001);
        expect(v.residual).toBeLessThanOrEqual(e.eta_fC + 0.0001);
      }
    }
  }, 25000);
  it("does not certify an infeasible trace, or accept a corrupted matrix", () => {
    const t = matrices[0];
    const z = cols.x.map(() => 0);
    expect(inspect(t, z, 0, 5, [0, 0, 0]).required.bound).toBe(0);
    expect(
      inspect(
        t,
        cols.x.map(() => 5000),
        17,
      ).low,
    ).toBeUndefined();
    expect(() => inspect(t, z.slice(1), 0)).toThrow();
    expect(() => inspect(t, z, -1)).toThrow();
    expect(() => inspect(t, z, 0, 5, [200, -1, 5])).toThrow();
    const a = bytes(cols.channels[0].file);
    a.fill(255, 0, 4);
    expect(() => table(a.buffer, 0)).toThrow();
    expect(() => table(a.buffer, 1)).toThrow();
  });
  it("widens monotonically as extra geometries and bias or contamination are admitted", () => {
    const t = table(bytes(cols.channels[0].file).buffer, 0, true);
    const data = rec.cases.normal.delta.map((x) => x[0]);
    const a = inspect(t, data, 26, 5, [800, 50, 200]),
      b = inspect(matrices[0], data, 26, 5, [800, 50, 200]);
    const v = inspect(matrices[0], data, 51, 5, [800, 400, 200]);
    expect(a.low!.bound).toBeGreaterThanOrEqual(b.low!.bound - 1e-5);
    expect(v.low!.bound).toBeLessThan(0);
    expect(v.high!.bound).toBeGreaterThan(b.high!.bound);
  });
});
