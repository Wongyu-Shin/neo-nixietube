import { testWindow, materialCases, check } from "../../web/app/gallium/shell/tolerance";
import { select, envelope, retest, threshold, profiles } from "../../web/app/gallium/shell/retention";
import { wires } from "../../web/app/gallium/shell/wires";
import { budget, leadRange } from "../../web/app/gallium/shell/budget";
import bounds from "../../web/app/gallium/shell/leads.json";
import {
  contrast as diff,
  family,
  standard,
  sample,
  readFrame,
  asCsv,
  jitter,
  parse,
  type Triple,
} from "../../web/app/gallium/shell/triplet";
import { catalogue, total, filterTable, take, readTable } from "../../web/app/gallium/shell/ledger";
import { describe, it, expect } from "vitest";
import { band, cell, signal, steady, support, type Case } from "../../web/app/gallium/shell/port";
import { library, profile, contrast, dot, type Scope } from "../../web/app/gallium/shell/contrast";
import witness from "../../web/app/gallium/shell/witness.json";
import fixture from "../../web/app/gallium/shell/support.json";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { summary, inspect, csv, baseline } from "../../web/app/gallium/shell/screen";
import {
  fromAmplitude,
  predict,
  calibrations,
  reference,
  fixedReading,
  infer,
  candidates,
} from "../../web/app/gallium/shell/infer";
import { numbers, nominal, evaluate, output } from "../../web/app/gallium/shell/diagnose";
import { states, decode, triangles, paint, length } from "../../web/app/gallium/shell/surface";
import {
  readCard,
  report,
  rank,
  exportRows,
  reference as silhouettes,
} from "../../web/app/gallium/shell/paper";
const cases: Case[] = ["point", "wide", "sheet"];

describe("glass and a free metal surface", () => {
  it("distinguishes charge conservation, short circuit and slow leakage", () => {
    for (const name of cases) {
      const r = cell(name),
        src = { hz: 0, short: r.kt, loss: 0, g: r.g, gi: 0, c: r.c, ci: 0 };
      expect(steady(r.kt0, r.c, r.g0, 0).after).toBeCloseTo(r.ku0, 4);
      expect(Math.abs(steady(r.kt, r.c, r.g, 0).after - r.ku)).toBeLessThan(0.03);
      const load = { ohm: 1e12, pf: 0.4, state: "leak" } as const;
      expect(signal(src, load).kr).toBe(r.kt);
      expect(signal(src, { ...load, state: "open" }).kr).toBeCloseTo(steady(r.kt, r.c, r.g, 0.4).after, 6);
      expect(signal({ ...src, hz: 10 }, { ...load, state: "closed" }).volts).toBe(0);
      expect(signal({ ...src, hz: 10 }, load, 0).force).toBe(0);
      const fast = signal({ ...src, hz: 1e6 }, load);
      expect(fast.kr).toBeCloseTo(steady(r.kt, r.c, r.g, 0.4).after, 6);
      expect(() => signal(src, { ...load, ohm: 0 })).toThrow();
      expect(() => steady(r.kt, 0, r.g, 0.4)).toThrow();
    }
  });
  it("balances power against electrical and mechanical dissipation on the sampled band", () => {
    for (const name of cases) {
      const rows = band(name, 1);
      expect(rows.length).toBeGreaterThan(50);
      for (const r of rows) {
        for (const ohm of [1e7, 1e11, 1e12]) {
          const z = signal(r, { ohm, pf: 0.4, state: "leak" }, 10);
          expect(z.loss).toBeGreaterThanOrEqual(0);
          expect(z.fluid).toBeGreaterThan(-1e-5);
          expect(z.phase).toBeGreaterThanOrEqual(-180);
        }
      }
    }
  });
  it("bounds the optical distance on both sides for every independent SciPy solution", () => {
    for (const row of witness) {
      const [name, stop, focus, scope, g, b, n, d] = row as [
        string,
        number,
        number,
        Scope,
        number,
        number,
        number,
        number,
      ];
      const src = profile(name, stop, focus);
      const lib = library(stop, focus, scope);
      expect(lib.length).toBe(n);
      const z = contrast(lib, src, g, b);
      expect(Math.abs(z.error - d)).toBeLessThan(3e-6);
      expect(Math.abs(z.error - z.score + z.maximum)).toBeLessThan(3e-6);
      expect(z.atoms.reduce((s, t) => s + t.weight, 0)).toBeCloseTo(1, 7);
      for (let i = 0; i < 6; i++) {
        expect(z.atoms.reduce((s, t) => s + t.weight * t.values[i] * z.power, z.offset)).toBeCloseTo(
          z.values[i],
          6,
        );
      }
      expect(dot(z.w, src)).toBeCloseTo(z.score, 7);
    }
  }, 25000);
  it("rejects malformed or missing readings", () => {
    const l = library(0.05, 0, "set");
    expect(() => contrast([], [], 0.02, 0.5)).toThrow();
    expect(() => contrast(l, [1, 2, 3, 4, 5, NaN], 0.02, 0.5)).toThrow();
    expect(() => contrast(l, [1, 2, 3, 4, 5], 0.02, 0.5)).toThrow();
    expect(() => profile("ignored", 0.05, 0)).toThrow();
  });
});

describe("support conditions and uncertain glass surfaces", () => {
  it("subtracts the old path curvature before adding the actual suspension", () => {
    for (const r of fixture.paths.filter((r) => r.order === 60 && r.length)) {
      const z = support(r.name as Case, 0, 2, r.length);
      const target = r.isolated ? z.linear.after : z.linear.before;
      expect(Math.abs(r.direct - target * 0.001)).toBeLessThan(0.0002);
    }
    const p = support("sheet", 0.4, 2, 100);
    expect(p.linear.flip).toBe(false);
    expect(p.deviation).toBeCloseTo(1.71188, 4);
    expect(p.limit.down).toBeCloseTo(1.643, 3);
    expect(p.lower).toBeCloseTo(130.414, 3);
    expect(support("sheet", 0.4, 2, 200).linear.flip).toBe(true);
    const soft = support("sheet", 0.4, 1, 200);
    expect(soft.scan.fold).toBe(true);
    expect(soft.deviation).toBeCloseTo(0.07209, 4);
    expect(soft.limit.room).toBeGreaterThan(20);
    expect(support("sheet", 0.4, 0.5, 200).deviation).toBe(0);
    expect(() => support("wide", 0.4, 1, 0)).toThrow();
  });
  it("counts false positives and false negatives independently", () => {
    const t = summary(),
      first = summary(baseline, false);
    expect(t.cells).toHaveLength(768);
    expect(t.valid).toHaveLength(655);
    expect(t.pass).toHaveLength(17);
    expect(t.best?.i).toBe(46);
    expect(first.pass.filter((r) => !t.cells[r.i].result?.pass).map((x) => x.i)).toEqual([45, 49]);
    expect(t.pass.filter((r) => !first.cells[r.i].result?.pass).map((x) => x.i)).toEqual([23, 54, 81]);
    expect([0, 10, 20, 30].map((extra) => summary({ ...baseline, extra }).pass.length)).toEqual([
      17, 8, 2, 0,
    ]);
    expect(
      csv(baseline, true)
        .split("\r\n")
        .every((r) => r.split(",").length === 21),
    ).toBe(true);
    expect(inspect(8, baseline).result).toBeNull();
    expect(() => inspect(-1, baseline)).toThrow();
  });
  it("finds every possible charge at a measured slope, including a control with no wall patch", () => {
    const found = infer(fixedReading);
    expect(candidates.length).toBe(965);
    expect(found).toHaveLength(13);
    expect(found.filter((t) => t.ratio === 0).map((t) => t.q)).toEqual([55]);
    expect(infer({ ...fixedReading, gap: null })).toHaveLength(50);
    expect(infer({ ...fixedReading, room: 39.632 })).toHaveLength(3);
    expect(infer({ ...fixedReading, flip: true }).map((t) => t.q)).toEqual([40, 40, 40, 40, 40]);
    expect(infer({ ...fixedReading, gamma: 15.12 })).toHaveLength(0);
    for (const t of Object.values(calibrations)) {
      const v = predict(reference, 10, 10, t.pf, t.ohm).volts;
      expect(fromAmplitude(v * 1000, 10, 10, reference.c, t.pf, t.ohm)).toBeCloseTo(-reference.g, 8);
    }
    expect(() => fromAmplitude(1, 0, 10, 1, 1, 1e7)).toThrow();
  });
  it("does not transfer the calibration check to unaudited nuisance ranges", () => {
    const v = profile("sheet100", 0.05, 0),
      r = evaluate(v, nominal);
    expect(r.result).toBe("apart");
    expect(r.z.error).toBeCloseTo(3.41494, 5);
    expect(evaluate(v, { ...nominal, scope: "loose" }).result).toBe("unclear");
    expect(evaluate(v, { ...nominal, black: 0.7 }).result).toBe("different");
    expect(evaluate(profile("sheet60", 0.05, 0), nominal).result).toBe("unclear");
    expect(numbers(v.join(" , "))).toEqual(v);
    for (const t of ["", "3,4,5,6,7,8,9", "1\t1 1 1 1 NaN", "1 2 3 4 5 =cmd", "1 2 3 4 5 1e900"])
      expect(() => numbers(t)).toThrow();
    expect(output(v, nominal, r.z)).not.toContain("NaN");
  });
});
const sharp = createRequire(new URL("../../web/package.json", import.meta.url))("sharp");
const asset = (path: string) => readFileSync(new URL("../../web/public/" + path, import.meta.url));
async function card(name: string) {
  const { data, info } = await sharp(asset("optics/shell-card-" + name + ".webp"))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return readCard({ width: info.width, height: info.height, data: new Uint8ClampedArray(data) });
}
describe("surface display and paper readout", () => {
  it("decodes every patch and uses each vertex in a closed oriented mesh", () => {
    const data = asset("lab/metal-shell-map.bin"),
      buf = Uint8Array.from(data),
      v = decode(buf.buffer);
    const t = triangles(),
      edge = new Map<number, number>();
    function insert(i: number, j: number) {
      const k = Math.min(i, j) * length + Math.max(i, j);
      edge.set(k, (edge.get(k) ?? 0) + (i < j ? 1 : -1));
    }
    for (let j = 0; j < t.length; j += 3) {
      insert(t[j], t[j + 1]);
      insert(t[j + 1], t[j + 2]);
      insert(t[j + 2], t[j]);
    }
    expect([...edge.values()].every((k) => !k)).toBe(true);
    expect(length - edge.size + t.length / 3).toBe(2);
    const xyz = new Float32Array(3 * length),
      p = new Float32Array(length),
      h = new Float32Array(length);
    for (const group of ["point", "sheet", "wide", "early"] as const)
      for (const a of states(group)) {
        paint(v, a, xyz, p, h);
        expect(Math.abs(Math.max(...p) - a.screen)).toBeLessThanOrEqual(1 / 128 + 1e-8);
        expect(a.maxPressure - a.screen).toBeLessThanOrEqual(Math.max(0.01, 0.005 * a.maxPressure));
        expect(xyz[1]).toBeCloseTo(-a.a - a.stretch * 0.001, 5);
      }
    buf[0] ^= 1;
    expect(() => decode(buf.buffer)).toThrow();
  });
  it("corrects the perspective on a fresh decoded image and rejects broken observations", async () => {
    for (const name of ["print", "tilt", "dusk"]) {
      const r = report(await card(name), 0.03);
      expect(r.map((t) => t.label)).toEqual(["기준", "큰 변형", "구형", "구형", "작은 변형"]);
      expect(exportRows(r).split("\n")).toHaveLength(31);
    }
    await expect(card("small")).rejects.toThrow();
    await expect(card("bow")).rejects.toThrow();
    expect(
      rank(
        silhouettes[0].map((t) => t + 7),
        0.05,
      ).answer,
    ).toBe("구형");
    expect(rank(silhouettes[0], 1).answer).toBeNull();
    expect(() => rank([1, 2, 3], 0.02)).toThrow();
  });
});
describe("manufacturing ranges and wall charge", () => {
  it("carries weak and failed cases in the denominator", () => {
    const subset = (h: number) => materialCases.stock.filter((t) => t.gap === h && t.q === 100);
    expect([0.042, 0.048, 0.056, 0.08].map((h) => testWindow(subset(h), 0.4, 0).pass)).toEqual([4, 10, 9, 2]);
    const changed = materialCases.spread.filter((t) => t.gap === 0.048 && t.q === 100);
    const q = testWindow(changed, 0.4, 0);
    expect(q.pass).toBe(16);
    expect(q.complete).toBe(false);
    const r = testWindow(retest, 0.4, 0);
    expect(r.valid).toBe(95);
    expect(r.pass).toBe(95);
    expect(r.possible).toBe(false);
    const a = select(90, 4.6, 1.25, 0.4, 0);
    expect(a.find((t) => t.raw.ratio === -0.45)!.state!.open).toBeCloseTo(-2.89454, 4);
    expect(a.find((t) => t.raw.ratio === -0.6)!.state!.open).toBeCloseTo(355.19, 2);
    expect(a.find((t) => t.raw.ratio === 0)!.cap).toBeCloseTo(0.17294, 5);
    expect(select(100, 6.7, 1.25, 0.1, 0)[0].state).toBeNull();
    expect(() => select(22, 4.6, 1.25, 0.1, 0)).toThrow();
    expect(() => check(subset(0.048)[0], -1, 0)).toThrow();
  });
  it("finds the common support interval and enforces strict boundaries", () => {
    const u = envelope(0, 0.4, 0, true);
    expect(u.pass).toBe(124);
    expect(u.possible).toBe(false);
    const v = envelope(0, 0.16, 173, true);
    expect(v.pass).toBe(216);
    expect(v.best).toBeCloseTo(172.68, 2);
    expect(envelope(0, 0.16, v.high!, true).pass).toBeLessThan(216);
    const c = threshold(0, 173)!;
    expect(c).toBeCloseTo(0.188255, 6);
    expect(envelope(0, c - 1e-6, 173, true).pass).toBe(216);
    expect(envelope(0, c + 1e-6, 173, true).pass).toBeLessThan(216);
    expect(threshold(0, 900)).toBeNull();
  });
  it("checks air line bounds against a second partition and preserves approximate scale invariance", () => {
    for (const v of bounds.rows) {
      const a = wires(v.length, v.pitch, v.radius);
      expect(a.low).toBeCloseTo(v.low, 8);
      expect(a.high).toBeGreaterThanOrEqual(v.trial);
      expect(a.axis.weights.every((x) => x >= 0)).toBe(true);
      expect(a.axis.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 11);
      expect(leadRange(v.length, v.pitch, v.radius * 2).high).toBeLessThanOrEqual(v.high);
    }
    const a = wires(2, 2.13, 0.05),
      b = wires(4, 4.26, 0.1);
    expect(a.high * 2).toBeCloseTo(b.high, 9);
    expect(a.low * 2).toBeCloseTo(b.low, 9);
    expect(() => wires(2, 0.1, 0.1)).toThrow();
  });
  it("retains the low-capacitance failure when charge leaks", () => {
    const t = leadRange(10, 2.13, 0.1);
    const at = (f: number) => budget(0, 173, t.low + 100, t.high + 100, f, 1);
    expect(at(10).pass).toBe(true);
    expect(at(10).upper).toBeCloseTo(187.355, 3);
    expect(at(2).guaranteed).toBe(207);
    expect(at(2).possible).toBe(210);
    expect(at(0.5).valid).toBe(false);
    expect(at(2).required).toBeCloseTo(1.714435, 6);
    const ref = profiles.filter((t) => t.order === 36 && t.q >= 80 && t.ratio >= -1 && t.ratio <= 0);
    for (const f of [0.5, 1, 5, 10])
      for (const cap of [0, 80, 100, 175, 190, 220, 300, 400]) {
        let count = 0;
        for (const r of ref) {
          const out = signal(
            { hz: f, short: r.k!, loss: 0, g: r.g!, gi: 0, c: r.c!, ci: 0 },
            { state: "leak", pf: cap * 0.001, ohm: 1e12 },
          );
          if (out.kr + 173 > 0 && r.k! + 173 < 0) count++;
        }
        expect(budget(0, 173, cap, cap, f, 1).guaranteed).toBe(count);
      }
  });
});
describe("symmetric image comparison", () => {
  it("cancels common gains and independent black levels but not a changed illumination cone", () => {
    const { ref, test } = sample(standard);
    expect(diff(test)).toBeCloseTo(80.90965324, 7);
    const r = readFrame(ref, test, 0.4, 2, "regular");
    expect(r.outcome).toBe("above");
    expect(r.ratio).toBeCloseTo(1.13720527, 7);
    expect(r.slack).toBeCloseTo(1.22591149, 7);
    expect(readFrame(ref, test, r.slack + 1e-5, 2, "regular").outcome).toBe("overlap");
    expect(readFrame(ref, test, 0.4, 2, "any").outcome).toBe("overlap");
    expect(readFrame(ref, test, 0.4, 2, "drift").outcome).toBe("overlap");
    const alt = readFrame(
      ref.map((n) => n * 3 + 50) as Triple,
      test.map((n) => n * 3 + 40) as Triple,
      1.2,
      2,
      "regular",
    );
    expect(alt.low).toBeCloseTo(r.low, 10);
    expect(alt.high).toBeCloseTo(r.high, 10);
    const fake = sample({ ...standard, name: "sphere21", cone: 0.003 });
    expect(readFrame(fake.ref, fake.test, 0.4, 2, "regular").outcome).toBe("above");
    expect(readFrame(fake.ref, fake.test, 0.4, 2, "tight").outcome).toBe("overlap");
    expect(asCsv(r)).toContain("above");
  });
  it("rejects invalid measurements and retains a signed interval when the centre is bright", () => {
    expect(() => parse("a b c")).toThrow();
    expect(() => parse("-1 2 3")).toThrow();
    expect(() => readFrame([10, 10, 10], [5, 4, 5], 0, 0, "any")).toThrow();
    expect(() => readFrame([1, 0, 1], [1, 0, 1], 0, 100, "any")).toThrow();
    let v = readFrame(parse("5 0 5"), parse("2,4,2"), 0.2, 10, "regular");
    expect(v.low).toBeCloseTo(-2.4 / 4.6 / 0.9, 10);
    expect(v.high).toBeCloseTo(-1.6 / 5.4 / 1.1, 10);
    expect(family("regular").sphere.rigid).toBe(1359);
    expect(family("any").sphere.rigid).toBe(2205);
    const s = jitter(standard);
    expect(s.one).toBeLessThan(-7.7);
    expect(s.other).toBeGreaterThan(7.7);
    expect(s.both).toBeCloseTo(0.00574023, 7);
  });
});
describe("raw data", () => {
  it("reads each table, checks selected rows and serialises all digits", () => {
    expect(catalogue).toHaveLength(44);
    expect(total).toBe(55973);
    for (const row of catalogue) {
      const raw = asset("lab/metal-shell-" + row.key + ".csv")
        .toString()
        .replaceAll("\r", "");
      const t = readTable(row, raw);
      const ids = filterTable(t, row.query);
      expect(ids.length).toBeGreaterThan(0);
      expect(take(t, filterTable(t, "")).trim()).toEqual(raw.trim());
      if (row.key === "guard") {
        expect(ids).toHaveLength(4);
        expect(filterTable(t, row.query + " order>=44")).toHaveLength(3);
        expect(() => filterTable(t, "no=0")).toThrow();
        expect(() => filterTable(t, "order=0=1")).toThrow();
        expect(() => readTable(row, raw.split("\n")[0])).toThrow();
      }
    }
  });
});
