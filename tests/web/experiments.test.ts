import { describe, it, expect } from "vitest";
import {
  total,
  initial,
  importRows,
  exportRows,
  overview,
  type Observation,
} from "../../web/app/action-plan/kits";
import { assess, template } from "../../web/app/action-plan/trials";
import { grids, tasks, score } from "../../web/app/planar/bench/trial";
import { required, viewAt, readGain, faceMin } from "../../web/app/planar/model";
import plate from "../../web/app/planar/p10.json";
import { curvature, sagitta, budget } from "../../web/app/planar/fixture/estimate";
import { rise } from "../../web/app/prism/bubble/lighting";
import { critical, fresnel, trace as refract, solid } from "../../web/app/prism/model";
import { readLinear } from "../../web/app/gallium/optics/meter";
import { transfer, scenario, parse, trace, bounds, split } from "../../web/app/gallium/sign/model";
import {
  estimate,
  predict,
  parse as measurements,
  exportTrace,
  sensitivities,
  type Trace,
} from "../../web/app/gallium/measure/estimate";
import { separate, defaultMode, fit, synthetic } from "../../web/app/gallium/decay/model";
import { fluxMicroLumens, mechanicalChecks, planKey, reservoir } from "../../web/app/gallium/pressure/model";
import designs from "../../web/app/gallium/pressure/plans.json";
import membrane from "../../web/app/gallium/pressure/analysis.json";
import ports from "../../web/app/gallium/pressure/port.json";

describe("발주와 무작위 대조 시험", () => {
  it("공용 부품과 배송을 한 번만 합산하고 15%를 올림한다", () => {
    expect(total(initial).sum).toBe(15433);
    expect(total({ ...initial, chosen: ["one"] }).sum).toBe(17020);
    const both = { ...initial, chosen: ["one", "two"] as typeof initial.chosen };
    expect(total(both).sum).toBe(49795);
    expect(total({ ...both, separate: true }).sum).toBe(54855);
    expect(total({ ...initial, costs: { ...initial.costs, bottle: "-200" } }).valid).toBe(false);
  });
  it("누설과 벽에 붙은 기포는 운동 시간에서 제외한다", () => {
    const base: Observation = { card: "A", status: "yes", distance: 30, mm: "3.2", time: "5" };
    const rows: Observation[] = [
      base,
      { ...base, time: "10" },
      { ...base, time: "2", status: "stuck" },
      { ...base, status: "stop" },
    ];
    const sheet = exportRows(rows);
    expect(importRows("\uFEFF" + sheet)).toEqual(rows);
    expect(overview(rows, "A", 30)).toEqual({ count: 4, hit: 2, median: 7.5, stuck: 1 });
    for (const bad of [
      sheet.replace("3.2", "=3"),
      sheet.replace("yes", "constructor"),
      sheet.replace("1,A", "2,B"),
    ]) {
      expect(() => importRows(bad)).toThrow();
    }
  });
  it("망마다 같은 횟수로 각 숫자를 내고 숨은 탭의 시간을 제외한다", () => {
    const deck = tasks(2);
    expect(deck).toHaveLength(60);
    for (const pattern of grids)
      for (let digit = 0; digit < 10; digit++)
        expect(deck.filter((x) => x.pattern === pattern && x.digit === digit)).toHaveLength(2);
    const results = deck.map((row, i) => ({
      ...row,
      hidden: i === 1,
      read: i === 0 ? -1 : row.digit,
      ms: 100,
    }));
    expect(grids.map((p) => score(results, p).correct).reduce((x, y) => x + y)).toBe(58);
    expect(() => tasks(0)).toThrow();
  });
  it("고정 대조 하나가 과다 검출되면 이동군 기준을 통과하지 못한다", () => {
    const table = template("alloy").split("\r\n");
    expect(table).toHaveLength(241);
    const fill = (fixed: boolean) =>
      table
        .map((s, i) => (i ? s + Number(s.startsWith("Mobile") || (fixed && s.startsWith("Fixed-1"))) : s))
        .join("\n");
    const ok = assess("alloy", fill(false)),
      bad = assess("alloy", fill(true));
    if (typeof ok === "string" || typeof bad === "string") throw Error("잘못된 시험표");
    expect(ok.summary).toContain("충족");
    expect(bad.summary).toContain("분리하지 못");
    expect(assess("flash", fill(false))).toContain("시편");
    expect(template("planar").split("\r\n")).toHaveLength(1201);
  });
});

describe("평면 전극과 프리즘", () => {
  it("가림은 모든 숫자와 시야각을 비교한다", () => {
    expect(faceMin(plate.view)).toBeGreaterThan(0.8);
    expect(faceMin(plate.baseline)).toBeLessThan(0.7);
    for (let i = 0; i < plate.view.length; i++) expect(viewAt(i, 8).slant).toBe(plate.view[i][9]);
    expect(() => viewAt(0, 10)).toThrow();
  });
  it("기체 증폭의 분모가 0이면 발산하고 없는 자료는 거절한다", () => {
    expect(required(0)).toBe(Infinity);
    expect(required(Math.log(11))).toBeCloseTo(0.1, 12);
    expect(() => readGain(0, 1.234, 2, 0)).toThrow();
  });
  it("곡률과 들뜸의 역변환이 일치하고 안착 오차가 그대로 여유를 줄인다", () => {
    for (const d of [0.01, 0.2, 0.4]) expect(sagitta(curvature(d))).toBeCloseTo(d, 11);
    expect(budget(0, 1, 1, 0, 0).margin - budget(180, 1, 1, 0.04, 0).margin).toBeCloseTo(0.04);
  });
  it("정면의 빈 틈은 전반사하고 물과 글리세린은 투과한다", () => {
    const R = ((1 - solid) / (1 + solid)) ** 2;
    expect(fresnel(1, solid, 0).s).toBeCloseTo(R, 13);
    expect(critical(1)).toBeLessThan(45);
    expect(refract(0, "air").tir).toBe(true);
    expect(refract(0, "water").tir).toBe(false);
    expect(refract(0, "glycerol").tir).toBe(false);
  });
  it("스토크스 상승 속도와 지름 제곱의 비례를 유지한다", () => {
    const a = rise(1.65, 1.41, false);
    expect(a.seconds).toBeCloseTo(7.54, 1);
    expect(rise(0.825, 1.41, false).seconds).toBeCloseTo(a.seconds * 4);
    expect(rise(1.65, 1.41, true).speed).toBeCloseTo(1.5 * a.speed);
    expect(() => rise(1.65, -1, false)).toThrow();
  });
});

describe("대전과 유도 신호", () => {
  it("금속이 들고 들어온 전하와 새 전하를 상수 오프셋과 분리한다", () => {
    const tr = predict(-81, 17).map((v, i) => v.map((n) => n + 10 + 21 * i)) as Trace;
    const r = estimate(measurements(exportTrace(tr)));
    expect(r.pre).toBeCloseTo(-81, 3);
    expect(r.estimates[0]).toBeCloseTo(17, 3);
    expect(r.rms).toBeLessThan(1e-4);
    const held = sensitivities("held");
    expect(Math.min(...held.map((v) => v.leak))).toBeLessThan(0.06);
    expect(() => measurements(exportTrace(tr).replace("-9.5,", "-10,"))).toThrow();
    expect(() => measurements(exportTrace())).toThrow();
  });
  it("거울 대칭에서 두 전극 합은 동위치 전위 변화에 둔감하다", () => {
    for (const p of [1, 3, 8, 123]) {
      const r = transfer(1, 1, 0, 4.6, p);
      expect(r.jump).toBeCloseTo(0, 12);
      expect(r.charge).toBeCloseTo(1 / Math.cosh((2 * Math.PI) / p), 11);
      expect(transfer(1, 1, 0.025, 4.6, p).jump).toBeGreaterThan(0);
    }
    expect(split(1, 0, 0, 10).portion).toBe(0);
    expect(split(1, 2, 0, 10).portion).toBeCloseTo(0.73903623, 7);
  });
  it("합 0과 부호 미검출이 같지 않다", () => {
    const data = trace(scenario("both"));
    expect(bounds(parse(data)).absolute).toBeGreaterThan(14);
    expect(bounds(parse(data)).net).toBeCloseTo(0);
    for (const type of ["weak", "jump"] as const) expect(bounds(scenario(type)).absolute).toBe(0);
    expect(() => parse(data.replace("R,", "L,"))).toThrow();
    expect(() => parse(data.replace(",0.025", ",0"))).toThrow();
  });
  it("선형 PGM의 첫 화소가 줄바꿈 바이트여도 보존한다", () => {
    function bytes(peak: number, v: number[]) {
      return Uint8Array.from([...new TextEncoder().encode("P5\r\n# x\r\n2 1\r\n" + peak + "\r\n"), ...v])
        .buffer;
    }
    expect([...readLinear(bytes(255, [10, 32])).array]).toEqual([10, 32]);
    expect([...readLinear(bytes(65535, [1, 255, 255, 1])).array]).toEqual([511, 65281]);
    expect(() => readLinear(bytes(255, [2]))).toThrow();
    expect(() => readLinear(bytes(250, [251, 2]))).toThrow();
  });
  it("이탈 중 최대 전기장 조건과 두 전도 경로의 역산을 확인한다", () => {
    for (const backed of [true, false]) {
      const p = separate({ ...defaultMode, backed });
      expect(p.at(0).field).toBe(0);
      for (const f of [0.95, 1.05]) expect(p.peak.field).toBeGreaterThan(p.at(p.peakMs * f).field);
      expect(Math.sinh((2 * Math.PI * p.gap) / defaultMode.period) ** 2).toBeCloseTo(p.d, 11);
    }
    const v = fit(synthetic());
    expect(v.rs! / 1e13).toBeCloseTo(1, 5);
    expect(v.bulk! * 1e10).toBeCloseTo(1, 5);
    expect(fit(synthetic("curve")).data.some((r) => Math.abs(r.bend) > 0.2)).toBe(true);
  });
});

describe("막을 누르고 떼는 문제", () => {
  it("인터페이스의 모든 조합을 원래 960개 행과 대조한다", () => {
    expect(designs.rows).toHaveLength(960);
    for (const [i, row] of designs.rows.entries()) {
      expect(planKey(row)).toBe(i);
      expect(row.key).toBe(i);
      if (reservoir(row) === 1) expect(row.gap / 1000).toBeCloseTo(row.air);
    }
    const valid = designs.rows.filter((s) => s.air === 0 && mechanicalChecks(s).every(([pass]) => pass));
    expect(valid.map((r) => r.key)).toEqual(designs.finite.map((d) => d.key));
    expect(designs.finite.filter((r) => r.status === "pass")).toHaveLength(membrane.picks.length);
  });
  it("에너지와 접착 한도가 같은 단위이고 들뜸이 무한히 증가하지 않는다", () => {
    const chosen = membrane.cases.find((c) => c.row.key === 220)!;
    for (const v of chosen.release)
      expect(v.elastic + v.energy_nj + v.budget * chosen.row.contact).toBeCloseTo(chosen.row.energy, 7);
    const e = (sigma: number) => chosen.release.find((v) => v.sigma === sigma)!.energy_nj;
    expect(e(75)).toBeGreaterThan(e(95));
    expect(fluxMicroLumens(e(50), 1, 100)).toBeCloseTo(13.36, 2);
    expect(membrane.cases.find((c) => c.row.key === "sealed")!.row.contact).toBe(0);
  });
  it("중앙 통로에서 가장 빨리 가까워지는 위치가 바뀌는지 세 해상도로 확인한다", () => {
    for (const n of [48, 88, 128]) {
      const x = (dia: number) => ports.rows.find((r) => r.n === n && r.port_um * 2 === dia)!;
      expect(x(135).rim).toBeGreaterThan(1);
      expect(x(140).rim).toBeCloseTo(0.07, 5);
      expect(x(0).cross).toBeGreaterThan(x(150).cross);
      expect(x(100).land12).toBeGreaterThan(x(200).land12);
    }
  });
});
import { readFileSync } from "node:fs";
import {
  bounds as limits,
  parse as gates,
  example as gatesExample,
  signal as averageGate,
  plan as windowPlan,
} from "../../web/app/gallium/timing/inverse";

describe("first reading after contact", () => {
  it("opposite initial scales produce identical finite-time averages", () => {
    const data = gates(gatesExample());
    const m = limits(data, 0.25);
    expect(m.lower.initial).toBeCloseTo(18.07959428, 7);
    expect(m.upper?.initial).toBeCloseTo(209.470765108, 7);
    for (const q of [m.lower, m.upper!]) {
      for (const row of data) expect(averageGate(q.parts, row.start, row.width)).toBeCloseTo(row.low, 10);
    }
    expect(m.low3).toBeCloseTo(100 / 12, 10);
    expect(m.high3).toBeCloseTo(10 - 2 * Math.exp(-2), 10);
    expect(limits(data, null).upper).toBeNull();
    expect(limits(gates(gatesExample("reverse")), 0.25, -1).conflicts).toBe(false);
    expect(limits(gates(gatesExample("jump")), 0.25).conflicts).toBe(true);
  });
  it("uses the signed bounds and treats exact zeros differently from nondetections", () => {
    const m = limits(gates(gatesExample("null")), 0.25),
      e = limits(gates(gatesExample("early")), 0.25);
    expect(m.lower.initial).toEqual(0);
    expect(m.upper!.initial).toBeCloseTo(4715.8061, 3);
    expect(e.upper!.initial).toBeCloseTo(1.19522, 4);
    const zero = gates(gatesExample("null").replaceAll("-1,1", "0,0"));
    expect(limits(zero, null).upper!.initial).toEqual(0);
    const same = gates(gatesExample().replace("10,10", "12,12"));
    expect(limits(same, null).upper!.initial).toEqual(12);
    const z = limits(gates(gatesExample("reverse")), 0.25, -1);
    expect(z.lower.initial).toBe(limits(gates(gatesExample("tolerant")), 0.25).lower.initial);
    expect(windowPlan(100, 1, 0.25, 0.25).maximum).toBeCloseTo(1.036624, 5);
    expect(windowPlan(5, 10, 1, 1).maximum).toBeLessThan(0);
  });
  it("rejects wrong times, signs, units and impossible pairs", () => {
    const text = gatesExample("tolerant");
    const g = () => gates(text);
    expect(() => limits(gates(text.replace("1.5,", "1.1,")), 0.25)).toThrow();
    expect(() => limits(gates(text.replace("2,0.25,8.2", "2.1,0.25,8.2")), 0.25)).toThrow();
    expect(() => limits(gates(text.replace("0.25,11.8", "0.2,11.8")), 0.25)).toThrow();
    expect(() => limits(gates(text.replace("11.8", "12.5")), 0.25)).toThrow();
    expect(() => limits(gates(text.replace("9.8,10.2", "14,15")), 0.25)).toThrow();
    expect(() => limits(gates(text.replace("9.8,10.2", "0,0")), null)).toThrow();
    expect(() => limits(g(), 0.25, -1)).toThrow();
    expect(() => limits(g(), 0)).toThrow();
    expect(() => limits(g(), 0.001)).toThrow();
    expect(() => limits(gates(text.replace("11.8", "1e-348")), 0.25)).toThrow();
    for (const v of ["", "12a", "0x2", "NaN", "12x11", "1e312"])
      expect(() => gates(text.replace("11.8", v))).toThrow();
  });
  it("agrees with 136 independent rate-grid linear programs", () => {
    const rows = readFileSync(new URL("../../web/public/lab/metal-timing.csv", import.meta.url), "utf-8")
      .trim()
      .split("\n")
      .slice(1);
    expect(rows.length).toBe(136);
    for (const row of rows) {
      const [i, n, t, w, d, tau, a, b, c, f, known, lo, hi, l3, h3] = row.split(",").map(Number);
      const m = limits(
        [
          { start: t, width: w, low: a, high: b },
          { start: t + d, width: w, low: c, high: f },
        ],
        tau,
      );
      for (const [u, v, tol] of [
        [m.lower.initial, lo, n === 129 ? 2.878e-4 : 1.29e-6],
        [m.upper!.initial, hi, 1e-12],
        [m.low3, l3, n === 129 ? 1.338e-4 : 5.3e-7],
        [m.high3, h3, 1e-12],
      ]) {
        expect(Math.abs(u - v)).toBeLessThanOrEqual(tol * Math.abs(u));
      }
      if (i >= 4) {
        expect(m.lower.initial).toBeLessThanOrEqual(known);
        expect(m.upper!.initial).toBeGreaterThanOrEqual(known);
      }
      for (const v of [m.lower, m.upper!]) {
        expect(averageGate(v.parts, t, w)).toBeCloseTo(v.first, 7);
        expect(averageGate(v.parts, t + d, w)).toBeCloseTo(v.second, 7);
      }
    }
  });
});

import * as patch from "../../web/app/gallium/patch/model";
import ion from "../../web/app/gallium/patch-gas.json";
import {
  infer,
  cases as readings,
  nominal,
  type Mode as ReaderMode,
  vertices,
  ratio as chargeRatio,
  joinIntervals,
  exportFit,
} from "../../web/app/gallium/reader/model";

describe("moving away from a finite glass patch", () => {
  it("checks work and mechanical units at fixed charge and the two equal comparisons", () => {
    expect(patch.positions).toEqual([0, 0.4, 1, 2, 3, 4, 6, 8]);
    const r = patch.work(10, 100, 30);
    expect(r.x).toBe(2);
    expect(r.energy).toBeCloseTo(19.7211262, 5);
    expect(r.delta).toBeCloseTo(5.3968437, 5);
    expect(r.gravity).toBeCloseTo(4903.325, 4);
    expect(patch.work(10, r.matchV, 0).volts).toBeCloseTo(patch.work(0, 100, 0).volts, 6);
    expect(patch.work(10, r.matchEnergy, 0).energy).toBeCloseTo(patch.work(0, 100, 0).energy, 6);
    expect(patch.work(10, 50, 30).drag * 4).toBeCloseTo(r.drag, 6);
    expect(() => patch.work(-1, 1, 1)).toThrow();
  });
  it("preserves all of the extra generated area in the lossless limit", () => {
    for (const t of patch.fractions)
      for (let x = 0; x < 5; x++) {
        const a = patch.moving(x, 0, 1, t, 100);
        expect(a.left).toBeCloseTo(100 * (1 + (t * (x * 4 + 1.12)) / 16), 5);
        expect(a.local).toBeCloseTo(100, 5);
      }
    expect(patch.moving(2, 5, 1, 0, 100).local).toBeCloseTo(62.26267, 4);
    expect(patch.ohms(0.5, 20)).toBe(1e14);
    expect(patch.ohms(0, 20)).toBe(Infinity);
    expect(() => patch.ohms(0, 0)).toThrow();
    expect(() => patch.moving(0, 1, 0, 0.37, 90)).toThrow();
  });
  it("keeps equal-gamma and equal-charge tests separate from measured yields", () => {
    expect(ion.length).toBe(189);
    expect(ion.reduce((n, r) => n + r.n, 0)).toBe(1666840);
    const spec = ion.find((r) => r.group === "pace" && r.id === 30)!;
    const inv = ion.find((r) => r.group === "pace" && r.id === 34)!;
    expect(spec.rho * 0.03).toBeCloseTo(1.211, 3);
    expect(patch.band(spec.low, spec.high, 0.03)).toContain("1 위");
    expect(patch.band(inv.low, inv.high, 0.03)).toContain("1 포함");
  });
});
describe("charge contrast from the voltages integrated by the three pads", () => {
  it("reproduces the independent SciPy ratio LP including unbounded or disconnected results", () => {
    for (const sample of readings)
      for (const mode of ["one", "fit", "three", "all"] as ReaderMode[]) {
        const result = infer(sample.observed, sample.e, { ...nominal, mode });
        const test = sample.tests[mode];
        expect(result.fits.length, sample.name + " " + mode).toBe(test.admitted);
        expect(result.ranges.length, sample.name + " " + mode).toBe(test.ranges.length);
        result.ranges.forEach((pair, j) =>
          pair.forEach((end, k) => {
            const expected = test.ranges[j][k];
            if (expected === null) expect(end).toBe(k === 0 ? -Infinity : Infinity);
            else expect(end, sample.name + " " + mode).toBeCloseTo(expected, 6);
          }),
        );
      }
  }, 15000);
  it("rejects a displaced instrument and recovers the true input after independent alignment", () => {
    const test = readings.find((r) => r.name === "right")!;
    expect(infer(test.observed, test.e).fits).toHaveLength(0);
    const fit = infer(test.observed, test.e, { ...nominal, shift: 0.2 });
    expect(fit.ranges.some(([a, b]) => a <= 0.1 && b >= 0.1)).toBe(true);
    const neg = test.observed.map((row) => row.map((n) => -n));
    expect(infer(neg, test.e, { ...nominal, shift: 0.2, sign: -1 }).ranges).toEqual(fit.ranges);
    expect(() => infer(neg, -0.1)).toThrow();
    expect(() => infer([], 0)).toThrow();
    expect(() => vertices([{ n: [1, 0, 0], v: 1, e: 0 }])).toThrow();
    expect(
      chargeRatio([
        [0, 1, 0],
        [1, 0.1, 0],
      ]),
    ).toEqual([0.1, Infinity]);
    expect(
      chargeRatio([
        [0, -1, 0],
        [0, 1, 0],
      ]),
    ).toBeNull();
    expect(
      joinIntervals([
        [1, 2],
        [4, 5],
        [1.5, 3],
      ]),
    ).toEqual([
      [1, 3],
      [4, 5],
    ]);
  });
  it("never reads a held-out measurement when predicting the final position", () => {
    const { observed, e } = readings[0];
    const o = { ...nominal, mode: "fit" as const };
    const before = infer(observed, e, o);
    const attack = observed.map((v, x) => (x === 4 ? v.map((j) => j + 33) : v.slice()));
    expect(infer(attack, e, o)).toEqual(before);
    expect(infer(attack, e).fits).toHaveLength(0);
    const body = exportFit(before, observed, e, o).trimEnd().split("\r\n");
    expect(body.length).toBe(19);
    for (const row of body) expect(row.split(",").length).toBe(body[0].split(",").length);
    expect(body[0]).not.toContain("A_4mm_pC");
  });
});

import { delayed, depths, type Depth } from "../../web/app/gallium/reader/model";
import offsets from "../../web/app/gallium/reader-audit.json";
import spacing from "../../web/app/gallium/reader-distance.json";
describe("pickup geometry and synchronization", () => {
  it("detects every hidden geometry and time error found by the LP", () => {
    const rejected: string[] = [];
    for (const trial of offsets) {
      const depth = (Object.keys(depths) as Depth[]).find((k) => depths[k] === trial.depth_mm)!;
      const v = delayed(depth, trial.case);
      const fit = infer(v, 0.1, { ...nominal, depth });
      expect(fit.fits).toHaveLength(trial.count);
      expect(fit.ranges).toHaveLength(trial.intervals);
      expect(fit.ranges.some(([a, b]) => a <= 0.1 && b >= 0.1)).toBe(trial.has_truth);
      expect(infer(v, 0.1, { ...nominal, depth, mode: "all" }).fits.length > 0).toBe(trial.with13_pC <= 0.1);
      if (trial.count && !trial.has_truth) rejected.push(depth + " " + trial.case);
    }
    expect(rejected.sort()).toEqual(["medium span1.6", "moving at0.2", "thin span0.8"]);
    const delay = delayed("moving", "at0.2");
    const r = infer(delay, 0.1).ranges[0];
    expect(r[0]).toBeCloseTo(0.315302, 5);
    expect(r[1]).toBeCloseTo(0.317252, 5);
    expect(infer(delay, 0.1, { ...nominal, mode: "all" }).fits.length).toBe(0);
    expect(() => delayed("near", "missing")).toThrow();
  });
  it("bounds the dose at four depths and three different absolute error levels", () => {
    for (const test of spacing.records) {
      const fit = infer(test.observed, test.e, { ...nominal, depth: test.group as Depth });
      expect(fit.fits).toHaveLength(test.count);
      expect(fit.ranges).toHaveLength(test.ranges.length);
      fit.ranges.forEach((pair, j) => pair.forEach((v, k) => expect(v).toBeCloseTo(test.ranges[j][k]!, 6)));
    }
  });
});
