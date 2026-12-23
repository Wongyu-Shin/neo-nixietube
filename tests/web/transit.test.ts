import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { centreTime, timing, transit, transitSurface } from "../../web/app/study/transitTime";
import { camera, pixel, project, detect, locate, crossings } from "../../web/app/gallium/transit/measure/pixels";
import { compare, readMotion, storeTable, models } from "../../web/app/gallium/transit/measure/measure";
import info from "../../web/app/gallium/transit.json";
import flow from "../../web/app/gallium/transit-flow.json";
import cases from "../../web/app/gallium/transit-pixels.json";
import paper from "../../web/app/gallium/transit-paper.json";

const b = new Uint8Array(readFileSync(resolve(process.cwd(), "public/optics/transit.bin"))).buffer;
const outline = transitSurface(b);
const c = camera(940, 752);
describe("용기 안에서 이동하는 방울", () => {
  it("두 표면과 880개 형상을 같은 시계로 읽는다", () => {
    expect(timing(true).frames + timing(false).frames).toBe(202);
    expect(timing(true).series.length + timing(false).series.length).toBe(880);
    expect(() => transitSurface(b.slice(8))).toThrow();
    expect(() => outline(0, 0)).toThrow();
    expect(() => transit(NaN, false)).toThrow();
    for (const f of [false, true]) {
      const d = timing(f);
      const m = transit(centreTime(f), f);
      expect(m.centre).toBeCloseTo(4.5, 6);
      expect(m.t / 1e3).toBeCloseTo(models[+f].ref.centre, 4);
      expect(transit(-1, f).t).toBe(0);
      expect(transit(d.end + 1, f).lower).toBeCloseTo(0.1, 4);
      let worst = 0,
        reversal = 0,
        last = -1;
      for (const row of d.series) {
        const a = outline(row[0], 1, f);
        const v = a.slice(1).reduce((s, [r, z], i) => {
          const [x, y] = a[i];
          return s + (Math.PI * (z - y) * (r * r + r * x + x * x)) / 3;
        }, 0);
        worst = Math.max(worst, Math.abs(v / ((32 * Math.PI) / 3) - 1));
        reversal += +(row[0] <= last);
        last = row[0];
        expect(row[4]).toBeCloseTo((row[2] + 9 - row[3]) / 2, 5);
        expect(a.length).toBe(241);
      }
      expect(reversal).toBe(0);
      expect(worst).toBeLessThan(0.00015);
    }
  });
  it("바닥이 가까워져도 전 단면의 유량이 맞는다", () => {
    expect(flow).toHaveLength(10);
    expect(flow.reduce((n, a) => n + a.field.length, 0)).toBe(3862);
    for (const a of flow) {
      expect(Math.abs(a.oil / a.metal + 1)).toBeLessThan(0.00002);
      expect(a.metal).toBeGreaterThan(0);
      expect(a.profile.at(-1)![1]).toBeCloseTo(0, 6);
      expect(Math.min(...a.profile.map((p) => p[1]))).toBeLessThan(0);
    }
    expect(models[1].high).toBeLessThan(models[0].low);
  });
  it("양쪽 실루엣과 공기 중인 것으로 가정한 값을 분리한다", () => {
    for (const depth of [50, 155, 1000, 5000]) {
      for (const z of [0, 0.1, 3, 4.5, 6, 7, 8.9, 9]) {
        const k = { ...c, depth };
        expect(project(pixel(z, k), k)).toBeCloseTo(z, 8);
      }
    }
    expect(() => pixel(-1, c)).toThrow();
    expect(() => project(-12, { ...c, pitch: 0 })).toThrow();
    expect(() => locate({ top: 3, bottom: 2 }, c)).toThrow();
    const x = pixel(7, c);
    expect(project(x, c, "bare")).toBeGreaterThan(7);
    expect(project(x, c, "front")).toBeLessThan(7);
    for (const r of info.projections.filter((d) => d.mode === "snell")) expect(r.peak).toBeLessThan(0.0063);
  });
  it("무늬가 없는 영상은 거부하고 균일한 윤곽을 복원한다", () => {
    const w = 480,
      h = 384,
      c = camera(w, h),
      gray = new Uint8Array(w * h).fill(210);
    expect(() => detect(w, h, gray, c)).toThrow();
    expect(() => detect(w, h, gray, { ...c, cx: 32 })).toThrow();
    for (let i = 0; i < h; i++)
      for (let j = 0; j < w; j++) {
        if (Math.hypot(i + 0.5 - pixel(5.8, c), j + 0.5 - w / 2) < pixel(6.5, c) - h / 2) gray[i * w + j] = 20;
      }
    const a = locate(detect(w, h, gray, c), c);
    expect(Math.abs(a.mid - 5.8)).toBeLessThan(0.02);
    expect(Math.abs(a.tall - 4)).toBeLessThan(0.03);
  });
  it("영상, 보정한 궤적, 비율 구간을 따로 확인한다", () => {
    for (const [i, e] of cases.entries()) {
      const g = crossings(e.points);
      expect(Math.abs(g.ratio - models[i].ref.ratio)).toBeLessThan(0.013);
      expect(e.checks[3].max).toBeLessThan(0.065);
      expect(e.checks[3].toSeven).toBeLessThan(0.032);
      expect(e.points.length).toBe(timing(!!i).frames);
      const one = compare(e.points, 30, 20);
      expect(one.candidates.map((m) => m.free)).toEqual(i ? [false, true] : [false]);
      const both = compare(e.points, 70, 40);
      expect(both.candidates.length).toBe(2);
      const rows = readMotion(storeTable(e.points, e.points), c).rows;
      expect(rows.at(5)!.mid).toBeCloseTo(e.points[5].mid, 6);
      expect(crossings(rows).ratio).toBeCloseTo(g.ratio, 4);
    }
    expect(cases[1].checks[1].gates!.ratio).toBeGreaterThan(models[0].low);
    expect(cases[1].checks[1].gates!.ratio).toBeLessThan(models[0].high);
    expect(paper).toHaveLength(4);
    for (const r of paper) expect(Math.abs(r.ratio - models[+(r.tag === "free")].ref.ratio)).toBeLessThan(0.02);
  });
  it("프레임 부족, 잘못된 열과 시간 역전, 지나친 오차는 보류한다", () => {
    for (const v of [
      "",
      "ms,mid\n0,2\n1,\n2,7",
      "ms,mid\n0,2\n1,NaN\n2,6",
      "ms,ms\n0,5\n1,7\n2,8",
      "ms,top,bottom\n0,56,55\n12,57,58\n14,57,59",
    ]) {
      expect(() => readMotion(v, c)).toThrow();
    }
    const a = cases[1].points;
    expect(compare(a.slice(6), 0, 0).g).toBeNull();
    expect(compare([...a].reverse(), 0, 0).g).toBeNull();
    expect(compare(a, 0, 600).g).toBeNull();
    expect(
      compare(
        a.filter((r) => r.ms < 110 || r.ms > 410),
        0,
        0,
      ).g,
    ).toBeNull();
    expect(
      compare(
        a.map((p, i) => (i === 17 ? { ...p, mid: 2 } : p)),
        0,
        0,
      ).g,
    ).toBeNull();
    const csv = storeTable(a);
    expect(readMotion(csv, c).rows.at(-1)?.mid).toBe(a.at(-1)?.mid);
  });
});
