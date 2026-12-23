import { describe, it, expect } from "vitest";
import { measure, invert, sag, spacing, homeBill } from "../../web/app/gallium/rail/caliper";
import water from "../../web/app/gallium/rail/water.json";
import trial from "../../web/app/gallium/rail/interpolate.json";
describe("두 지지선 촬영", () => {
  it("계산표의 162개 꼭짓점을 오차 0에서 회수한다", () => {
    expect(water.data).toHaveLength(162);
    for (const d of water.data) {
      const out = invert(d.w, d.h, d.p, d.p, 0)!;
      expect(out).toBeTruthy();
      for (const v of [out.low, out.high]) {
        expect(v[0]).toBeCloseTo(d.v, 5);
        expect(v[1]).toBeCloseTo(d.a, 5);
        expect(v[2]).toBeCloseTo(d.p, 5);
      }
    }
  });
  it("보간으로 만든 중간점과 별도로 푼 81개 방울", () => {
    expect(trial).toHaveLength(81);
    for (const r of trial) {
      const q = invert(r.estimatedLength, r.estimatedAbove, r.pitch, r.pitch, 1e-9)!;
      expect(q.low[1]).toBeCloseTo(r.angle, 4);
      expect(q.high[0]).toBeCloseTo(r.ul, 4);
      const fit = invert(r.length, r.above, r.pitch, r.pitch, 0.012)!;
      expect(fit.low[0]).toBeLessThanOrEqual(r.ul);
      expect(fit.high[0]).toBeGreaterThanOrEqual(r.ul);
      expect(fit.low[1]).toBeLessThanOrEqual(r.angle);
      expect(fit.high[1]).toBeGreaterThanOrEqual(r.angle);
    }
    expect(invert(4.79, 2.27, 2.7, 2.7, 0.08)?.low[1]).toBeLessThan(108);
    expect(invert(5, 500)).toBeUndefined();
    expect(invert(NaN, 2)).toBeUndefined();
    expect(invert(4.79, 2.27, 2.81, 2.88)).toBeUndefined();
  });
  it("화면에서 기울이고 이동해도 같은 길이를 얻는다", () => {
    for (const a of [-0.18, 0, 0.19]) {
      const x0 = [
        [1, 0],
        [6, 0],
        [1, 2],
        [3, -2.27],
        [1, -0.1],
        [5.79, -0.1],
      ];
      const pts = x0.map(([x, y]) => ({
        x: 62 * (x * Math.cos(a) - y * Math.sin(a)) + 40,
        y: 62 * (x * Math.sin(a) + y * Math.cos(a)) + 35,
      }));
      const d = measure(pts)!;
      expect(d.w).toBeCloseTo(4.79, 9);
      expect(d.h).toBeCloseTo(2.27, 9);
      expect(measure(pts.slice(0, 5))).toBeUndefined();
      expect(measure(pts.reverse())).toBeUndefined();
    }
    expect(spacing(470, 70)).toBeCloseTo(2.7, 9);
    expect(spacing(1, 5)).toBeUndefined();
  });
  it("외경 2 mm 자중과 중앙 하중, 과세 가격 계산", () => {
    const d = sag();
    expect(1000 * (d.self + d.water)).toBeCloseTo(1.68, 2);
    expect(sag(60).water).toBeCloseTo(d.water * 8, 7);
    expect(sag(60).self).toBeCloseTo(d.self * 16, 7);
    expect(homeBill([1400, 3000, 3000, 0, 1000])).toEqual({ net: 4840, start: 8840, total: 10166, left: 39834 });
    expect(homeBill([0, 3000, 0, 0, 0])?.total).toBe(0);
    expect(homeBill([-1, 3000, 0, 0, 0])).toBeUndefined();
  });
});

import { pitchBand, perspective } from "../../web/app/gallium/rail/caliper";
import { row, budget, integrate } from "../../web/app/gallium/rail/budget";
import { choices, positions, rank } from "../../web/app/gallium/rail/channels";
import { initial, visibility, shift } from "../../web/app/gallium/rail/view";
import pack from "../../web/app/gallium/rail/pack.json";
import stroke from "../../web/app/gallium/rail/stroke.json";
import strip from "../../web/app/gallium/rail/strip.json";
describe("두 지지선의 모양과 광학", () => {
  it("위에서 잰 간격과 원근 오차의 방향", () => {
    expect(pitchBand("known", 470, 70, 0.02)).toEqual({ p: 2.7, low: 2.68, high: 2.72, edge: false });
    expect(pitchBand("known", 470, 70, 0.1)?.high).toBeCloseTo(2.8, 10);
    expect(pitchBand("known", 1, 3, 0.1)).toBeUndefined();
    expect(pitchBand("known", 450, 50, 0.001)).toBeUndefined();
    expect(pitchBand("known", 460, 60, 0.03)?.edge).toBe(true);
    expect(perspective(Infinity)).toBe(0);
    expect(perspective(80)).toBeGreaterThan(perspective(300));
    for (const D of [60, 120, 180, 300]) {
      const d = D - 1.35;
      for (const y of [-2.2, -1.3, 0, 1.3, 2.2]) {
        const observed = (d - 1 / d) / (D + y);
        expect(Math.abs(1 / observed - 1)).toBeLessThan(perspective(D));
      }
    }
  });
  it("테두리의 160곳을 따라 힘을 더하고 중력 성분과 비교한다", () => {
    for (const r of stroke.states) {
      expect(r.border).toHaveLength(160);
      const q = integrate(r.border);
      expect(Math.abs(q - r.lineY)).toBeLessThan(0.00045);
      expect(Math.abs(q + 0.22 * 9.80665 * Math.sin((r.tilt * Math.PI) / 180))).toBeLessThan(0.00045);
      expect(integrate([...r.border].reverse())).toBeCloseTo(-q, 10);
    }
  });
  it("면적과 일의 비율에서 폭과 거리가 소거된다", () => {
    for (const wall of ["af", "soda"] as const)
      for (const mode of ["round", "linear"] as const) {
        const r = row(wall, mode),
          q = budget(wall, mode, r.tilt, 60, 0, 1, 20);
        expect(q.minTilt).toBeCloseTo(r.tilt, 4);
        expect(q.force).toBeCloseTo(-r.lineY, 8);
        const a = budget(wall, mode, 6, 5, 3, 0.7, 20);
        const b = budget(wall, mode, 6, 60, 3, 0.7, 20);
        expect(b.workRatio).toBeCloseTo(a.workRatio, 9);
        expect(b.cost).toBeCloseTo(a.cost * 144, 9);
        expect(b.charge).toBeCloseTo(60 * r.swept * 3 * 0.7, 9);
        expect(b.rest + b.work + b.cost).toBeCloseTo(b.gravity, 9);
      }
    const a = budget("af", "round", 5, 60, 2.5, 0.7, 20);
    const b = budget("soda", "round", 5, 60, 5, 0.7, 20);
    expect(a.workRatio).toBeGreaterThan(b.workRatio);
    expect(a.charge).toBeLessThan(b.charge);
    expect(a.rest).toBeGreaterThan(0);
    expect(b.rest).toBeLessThan(0);
    expect(a.per / b.per).toBeCloseTo(0.421, 3);
  });
  it("세 구역의 합과 칸막이 없는 기준, 경계 위치를 보존한다", () => {
    expect(rank(90, 95)[0].pitch).toBe(6);
    expect(rank(95, 99)[0].pitch).toBe(2.5);
    expect(rank(100, 100)).toEqual([]);
    expect(rank(50, 50)[0].pitch).toBe(0);
    expect(positions[0][30].index).toBe(1);
    expect(positions[0][90].index).toBe(2);
    choices.forEach((row, j) => {
      const ref = strip.metrics.find((v) => v.step === row.pitch && v.elevation === 20 && v.yaw === 0)!;
      const scan = positions[j];
      expect(scan).toHaveLength(121);
      expect(scan.reduce((acc, v) => acc + v.match, 0) / 121).toBeCloseTo(ref.match, 10);
      expect(Math.min(...scan.map((v) => v.area))).toBeCloseTo(ref.minimum, 10);
      for (const v of scan) expect(v.fractions.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    });
  });
  it("닫힌 방울과 고체 101개의 선택, 분해, 경사판 탈착", () => {
    const names = Object.entries(pack.parts);
    const items = (stage: typeof initial.stage, blade = true) =>
      names.filter(([n, k]) => visibility({ ...initial, stage, blade }, n, k));
    expect(items("whole")).toHaveLength(102);
    expect(items("single")).toEqual([["bead", "drop"]]);
    expect(items("beam").length - items("beam", false).length).toBe(2);
    expect(items("tube")).toHaveLength(5);
    expect(shift({ ...initial, stage: "open", gap: 0 }, "cell", "window")).toEqual([0, 0, 0]);
    expect(shift({ ...initial, stage: "tube", pos: -17, lift: 0 }, "bead", "drop")).toEqual([-17, 0, 0]);
    expect(shift({ ...initial, stage: "tube", lift: 3 }, "bead", "drop")).toEqual([0, 3, 0]);
    expect(pack.pairs).toBe((101 * 100) / 2);
  });
});
