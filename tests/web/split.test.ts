import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { plates, fly, ideal, required, equilibration, type Tag } from "../../web/app/gallium/split/model";
import { data, texture, effort, envelope, coupledRows } from "../../web/app/gallium/posts/model";
import {
  trials,
  fixed,
  prob,
  fromCharge,
  firstPass,
  binsByF,
  feedback,
} from "../../web/app/gallium/twins/model";
import model from "../../web/app/gallium/split.json";
import { waveform, classify, defaults, type State } from "../../web/app/gallium/ammeter/model";
import series from "../../web/app/gallium/split-meter.json";
import {
  parse,
  features,
  estimate,
  conditions,
  cumulative,
  header,
  fullHeader,
  defaults as limits,
  inputNames,
  scale,
  screenRows,
} from "../../web/app/gallium/loop/model";
import nulls from "../../web/app/gallium/split-null.json";
import { evidence, query } from "../../web/app/gallium/glass/evidence";
import { current, trials as examples, start, upper } from "../../web/app/gallium/glass/model";
const near = (x: number, y: number) => expect(Math.abs(x - y)).toBeLessThan(2e-6 * Math.max(1, Math.abs(y)));
describe("dual droplet induction", () => {
  it("cross-checks every trajectory and cumulative energy accounting against the independent solves", () => {
    expect(model.tests).toHaveLength(48);
    for (const row of model.tests) {
      const tag = row.tag as Tag;
      const z = fly(plates[tag].path, row);
      expect(z).toHaveLength(29);
      near(z[0].charge, fromCharge(tag, row.drive, row.fill));
      for (const a of z) near(a.energy + a.heat, z[0].energy + a.work);
      for (const k of [
        "remaining",
        "charge",
        "voltage",
        "induced",
        "energy",
        "gasEnergy",
        "work",
        "heat",
        "force",
      ] as const)
        near(z.at(-1)![k], row[k]);
      near(Math.max(...z.map((v) => v.voltage)), row.peak);
    }
  });
  it("separates the two distinct loss budgets and excludes unphysical settings", () => {
    const path = plates.large.path,
      r = fly(path).at(-1)!;
    const w = required(r, 0.75, ideal);
    expect(w.resistance).toBeCloseTo(325.47, 2);
    for (const cfg of [{ life: w.life }, { resistance: w.resistance }])
      near(fly(path, { ...ideal, ...cfg }).at(-1)!.remaining, 0.75);
    expect(required(r, 0.75, { ...ideal, life: 1 }).resistance).toBeNull();
    expect(fly(path, { ...ideal, drive: 0 }).at(-1)!.energy).toEqual(0);
    expect(equilibration(10, 2, 10)).toBeCloseTo(1 - Math.exp(-1), 12);
    expect(() => fly(path, { ...ideal, drive: -1 })).toThrow();
    expect(() => fly([...path, path[2]])).toThrow();
    expect(() => required(r, 1, ideal)).toThrow();
  });
  it("keeps the support map symmetric and the electrical bounds ordered", () => {
    const { frames, peak } = data("large", "aligned", 0);
    expect(peak.ratio).toBeLessThan(data("large", "edge", 0).peak.ratio);
    for (const z of frames) {
      const t = texture(z.profile);
      for (let k = 0; k <= 40; k++) expect(t(k, 10)).toEqual(t(40 - k, 10));
    }
    expect(() => texture("broken")).toThrow();
    expect(coupledRows("large", "aligned", 0, 90).length).toBeGreaterThan(0);
    const q = envelope("large", "aligned", 6.7, 0.1, false);
    expect(q.lo).toBeLessThanOrEqual(q.hi);
    expect(q.cmin).toBeGreaterThan(0);
    expect(effort("large", 0, 14, 1).margin).toBeLessThan(0);
  });
  it("uses the final survivor probability for independent starts", () => {
    expect(trials.length).toEqual(308);
    expect(trials.reduce((s, t) => s + t.samples, 0)).toBe(model.counts.electrons);
    const f = fixed("large", 30);
    const q = feedback("large", 30);
    near(q.series[1].at(-1)!, f.survival6);
    near(prob(f, 1, 3), 1 - (1 - f.survival6) ** 3);
    expect(prob(f, 1, 0)).toBe(0);
    expect(() => prob(f, 4, 2)).toThrow();
    const thresholds = [0.1, 0.08, 0.05].flatMap((h) =>
      [0.5, 0.9, 0.995].map((k) => firstPass(binsByF(h, k), 0.03)!),
    );
    expect(Math.max(...thresholds)).toBeCloseTo(0.775, 5);
    expect(Math.min(...thresholds)).toBeCloseTo(0.725, 5);
  });
});
describe("floating charge and measured electrode charge", () => {
  it("agrees with the Python one-pole analog trajectories, including input error", () => {
    for (const row of series.examples) {
      const w = waveform({ ...defaults, ...row, kind: row.kind as State });
      for (const k of ["peak", "A", "B"] as const) near(w[k], row[k]);
      near(w.last.volts, row.volts);
      near(w.last.q, row.charge);
      near(w.last.pad, row.pad);
      near(Math.max(...w.trace.map((s) => Math.abs(s.node))), row.node);
    }
  });
  it("reproduces the leaky counterexample in a classifier that cannot measure charge retention", () => {
    const bad = { ...defaults, resistance: 10, fill: 0.5 };
    const u = waveform(bad);
    expect(classify(bad, 1, u)).toEqual(["carry"]);
    near(u.ratio, 0.00122734);
    expect(() => waveform({ ...bad, disconnect: 3 })).toThrow();
    expect(() => classify(defaults, -0.5)).toThrow();
  });
  it("fits all simulated standards including the sign of the falling calibration step", () => {
    for (const r of nulls.settings) {
      const out = estimate(
        { a: [r.a0, r.a1], b: [r.b0, r.b1], z: [r.delta, r.area], duration: 153 },
        { ...limits, mean: 0, end: 0, other: 0, ref: 0, factor: 0 },
      )!;
      near(out.g, r.g);
      near(out.c, r.c);
      near(out.pad, r.read);
      near(out.ratio, out.lo);
      near(out.hi, out.lo);
    }
  });
  it("rechecks the eight downloadable CSVs and their 40 bounded-error cases", () => {
    for (const key of inputNames) {
      const r = parse(
        readFileSync(
          new URL("../../web/public/lab/metal-split-input-" + key + ".csv", import.meta.url),
          "utf8",
        ),
      );
      expect(r.t.length).toBe(2449);
      expect(conditions(r)).toEqual([]);
      const h = features(r);
      for (const k of nulls.examples.filter((v) => v.kind === key)) {
        const bounds = estimate(h, { ...limits, mean: k.mean })!;
        near(bounds.lo, k.bounds.lo);
        near(bounds.hi, k.bounds.hi);
        near(cumulative(r, bounds).at(-1)!, scale * bounds.ratio);
      }
    }
  });
  it("removes linear repeat drift with equally spaced ABBA, integrates using actual time and rejects malformed rows", () => {
    const record = [0, 1, 3].map((t) =>
      [t, ...[1, 2, 3].flatMap((u) => [1, -1, -1, 1].map((p, j) => p * t * u + 2.5 + j * 0.3))].join(","),
    );
    const s = parse([fullHeader, ...record].join("\r\n"));
    const h = features(s);
    near(h.z[0], 0.003);
    near(h.z[1], 0.0045);
    near(h.a[1], 0.009);
    near(h.b[1], 0.0135);
    expect(conditions(s)).toHaveLength(2);
    expect(estimate(h, limits)).toBeNull();
    const ok = header + "\n0,0,0,0\n1,0,0,0\n";
    for (const tail of [
      "2,1,2",
      "2,1,2,",
      "1,2,3,4",
      "2,1,1e444,0",
      "2,5001,0,0",
      "2,0x04,0,0",
      "2,NaN,0,0",
      "2,0,0,=42",
    ]) {
      expect(() => parse(ok + tail)).toThrow();
    }
    expect(() => estimate(h, { ...limits, factor: 100 })).toThrow();
  });
  it("bounds plot complexity without discarding spikes or endpoints", () => {
    const n = 100001,
      a = Array.from({ length: n }, (_, i) => i),
      v = a.map(() => 0);
    v[159] = -9;
    v[160] = 9;
    const s = screenRows(a, [a, v]);
    expect(s.length).toBeLessThan(5000);
    for (const k of [0, 159, 160, 100000]) expect(s).toContain(k);
  });
});
describe("direct glass evidence and non-identifiability", () => {
  it("does not conflate a missing test with zero, or pure metal with an alloy", () => {
    expect(new Set(evidence.map((v) => v.id)).size).toEqual(evidence.length);
    expect(query("mix", "glass", "charge", "slide")).toEqual([]);
    expect(query("mix", "glass", "surface", "slide").map((x) => x.id)).toEqual(
      expect.arrayContaining(["kim", "video"]),
    );
    expect(query("hg", "glass", "charge", "all").map((x) => x.id)).toEqual(["dawson", "zou"]);
    expect(query("mix", "all", "charge", "lift").map((x) => x.id)).not.toContain("kap");
  });
  it("gives five equal readings for distinct causes, and refuses a finite bound for invisible charge", () => {
    for (const preset of Object.values(examples)) near(current({ ...start, ...preset }).read, 20);
    expect(current({ ...start, opposite: 0.5 }).net).toBe(0);
    near(current({ ...start, opposite: 1 }).read, -20);
    near(upper(0.5, 10, 0.6, 0.1, 0.1)!, Math.E / 12);
    expect(upper(0.5, 10, 0, 0.1, 0.1)).toBeNull();
    expect(upper(0.5, 10, 0.6, 0.1, 0)).toBeNull();
    near(upper(0.5, 10, 0.6, 0, 0)!, 1 / 12);
  });
});
