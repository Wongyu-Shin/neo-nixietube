import { describe, expect, it } from "vitest";
import { atTime, flight, liquid, presets } from "../../web/app/gallium/orbit/model";
import { film, results, select } from "../../web/app/gallium/center/model";
import {
  gradeAt,
  centerSpeed,
  audit,
  angles,
  curves,
  heat,
  summary,
  counts,
  result,
  plan,
  type Grade,
} from "../../web/app/gallium/season/model";
import { measure, velocity, statistics, csv, parse } from "../../web/app/gallium/track/model";
import { detect, plane } from "../../web/app/gallium/track/pixel";
import fromVideo from "../../web/app/gallium/orbit-pixels.json";
import { trajectory } from "../../web/app/study/wheel";
import oil from "../../web/app/gallium/orbit-oil-view.json";

describe("회전하는 셀과 막", () => {
  it("파이썬 기준 위치와 첫 중단 시각을 재현한다", () => {
    for (const t of presets) {
      const sim = flight(t);
      expect(sim.complete, t.name).toBe(t.ok);
      expect(sim.last.time, t.name).toBeCloseTo(Math.min(60, t.limit), 4);
      expect(sim.m.u).toBeCloseTo(t.u, 5);
      t.trace.forEach(([x, y, z], second) => {
        const p = atTime(sim.points, second);
        expect(Math.hypot(p.x - x, p.y - y, p.z - z), t.name).toBeLessThan(0.00001);
      });
      expect(atTime(sim.points, 65).time).toBeCloseTo(sim.last.time);
    }
  });
  it("설계 범위 밖을 조용히 계산하지 않는다", () => {
    expect(() => flight({ ...presets[0], delay: 1.5 })).toThrow();
    expect(() => flight({ ...presets[0], scale: Number.NaN })).toThrow();
    expect(liquid("air", 4, 20, 0).u).toBeLessThan(0);
    expect(() => select(0, 2, 0)).toThrow();
    expect(() => film(25, 19, 0, true, 0)).toThrow();
  });
  it("열팽창, 변위 적분과 앞뒤 대칭을 확인한다", () => {
    const m = film(25, 19, 15, true, 0);
    expect(m.liquid).toBeCloseTo(122.03, 1);
    expect(m.net).toBeCloseTo(Math.PI * 19 ** 2 * (m.A / 2 + (m.C * 2) / 3), 10);
    expect(m.cross[0]).toBe(0);
    expect(m.cross.at(-1)).toBe(0);
    const rear = select(1, 0, 4).z!,
      front = select(2, 0, -4).z!,
      pair = select(3, 0, 4).z!;
    expect(rear).toBeCloseTo(-front, 4);
    expect(rear).toBeGreaterThan(8);
    expect(pair).toBeCloseTo(0.07088, 4);
    expect(results.reduce((a, b) => a + b.n, 0)).toBe(3960);
    expect(results.every((q) => q.ok + q.axial + q.radial === q.n)).toBe(true);
  });
  it("웹 3D의 시간 좌표가 실제 렌더 시각과 맞는다", () => {
    expect(trajectory(147)).toEqual(trajectory(0));
    expect(trajectory(0, true).z).toBe(4);
    expect(trajectory(3001, true)).toEqual(trajectory(3000, true));
    oil.poses.forEach(([x, y, z], i) => {
      if (i % 2 === 0) expect(trajectory((oil.first + i) / 2, true, true)).toEqual({ x, y, z });
    });
  });
});
describe("온도와 지름", () => {
  it("두 경계에서 지름을 보간해도 속도 범위가 같다", () => {
    expect(summary).toHaveLength(158);
    expect(gradeAt(1, 25).mu).toBeCloseTo(0.97);
    expect(gradeAt(10, 25).mu).toBeCloseTo(9.75);
    expect(() => gradeAt(1, 15)).toThrow();
    for (const q of summary) {
      const arr = counts(q);
      expect(Math.min(...arr)).toBe(q.worst);
      expect(arr.reduce((a, b) => a + b, 0)).toBe(q.passes);
      expect(centerSpeed(q.oil as Grade, q.d, 18, false)).toBeCloseTo(q.slow, 4);
      expect(centerSpeed(q.oil as Grade, q.d, 30, true)).toBeCloseTo(q.fast, 4);
    }
  });
  it("모든 시험 수가 맞고 기울기 한계에 첫 누락이 반영된다", () => {
    expect(audit).toHaveLength(12);
    expect(audit.find((q) => q.oil === 10 && q.d === 4 && q.adaptive)?.ok).toBe(2048);
    expect(heat).toHaveLength(36);
    expect(Math.min(...heat.map((v) => v.gap))).toBeCloseTo(3.672, 3);
    for (const [style, n] of [
      ["fixed", 1728],
      ["variable", 2016],
    ]) {
      expect(result.filter((q) => q.style === style).reduce((a, b) => a + b.ok, 0)).toBe(n);
    }
    expect(angles.length * curves.length * 8).toBe(3840);
    for (const c of curves) {
      const first = c.counts.findIndex((n) => n < 8);
      expect(c.allPass).toEqual(first === 0 ? null : first < 0 ? angles.at(-1) : angles[first - 1]);
    }
  });
  it("가변 중심은 원하는 범위에서 축 오른쪽에 있다", () => {
    for (const u of [2, 3.6, 5.43, 8, 11.3, 15]) {
      const p = plan(u, true);
      expect(p.x - p.radius).toBeGreaterThanOrEqual(1);
      expect(p.x + p.radius).toBeLessThanOrEqual(17);
    }
    expect(() => plan(0, false)).toThrow();
  });
});
describe("영상 픽셀과 속도", () => {
  it("회전한 눈금과 CSV 시각, 음수 속도를 보존한다", () => {
    const a = { x: 100, y: 70 },
      b = { x: 100, y: 30 };
    const p = measure({ x: 105, y: 60 }, { a, b, mm: 40, vertical: true });
    expect(p).toEqual({ x: 5, y: 10 });
    expect(() => measure(a, { a, b: a, mm: 40, vertical: true })).toThrow();
    const line = [0, 0.12, 1.41, 2.9].map((t) => ({ t, x: 4, y: 8 * t - 3 }));
    expect(velocity(parse("\ufeff" + csv(line)), "drop").u).toBeCloseTo(-8, 6);
    for (const bad of [
      "time_s,x_mm,y_mm\n0,,7",
      "time_s,x_mm,y_mm\n0,NaN,3",
      "time_s,x_mm,y_mm\n0,3,5\n0,2,4",
      "time_s,x_mm,y_mm\n=1,3,5",
      "0,1,2",
    ])
      expect(() => parse(bad)).toThrow();
    expect(() =>
      velocity(
        line.map((p) => ({ ...p, y: 0 })),
        "orbit",
      ),
    ).toThrow();
  });
  it("등속 회전의 반경 항이 지워지고 각속도 없이 낙하를 복원한다", () => {
    const r = Array.from({ length: 701 }, (_, i) => ({
      t: i / 100,
      x: 8 + 5 * Math.cos(i * 0.009),
      y: 5 * Math.sin(i * 0.009),
    }));
    const v = velocity(r, "orbit");
    expect(v.u).toBeCloseTo(7.2, 4);
    expect(v.misfit).toBeLessThan(1e-9);
    expect(
      velocity(
        r.map((p) => ({ ...p, x: p.x - 0.5 })),
        "orbit",
      ).u,
    ).toBeCloseTo(6.75, 4);
  });
  it("반사 호 두 개의 중심을 찾아 빈 프레임은 거절한다", () => {
    const w = 168,
      h = 160,
      gray = new Uint8Array(w * h);
    expect(() => detect(w, h, gray, 26)).toThrow();
    for (let x = 0; x < w; x++)
      for (let y = 0; y < h; y++) {
        const d = Math.hypot(x - 88, y - 76);
        if (d < 26 && d > 19) gray[w * y + x] = x < 88 ? 130 : 225;
      }
    const q = detect(w, h, gray, 26);
    expect(Math.hypot(q.x - 88.5, q.y - 76.5)).toBeLessThan(0.65);
  });
  it("355개의 중심에서 평행한 창과 휜 막을 거꾸로 통과한다", () => {
    expect(fromVideo.reduce((a, q) => a + q.values.length, 0)).toBe(355);
    for (const q of fromVideo) {
      const ref = q.values.map((c) => ({ t: c[1], x: c[10], y: c[11] }));
      for (const [i, m] of q.checks.entries()) {
        const r = q.values.map((c) => ({
          t: c[1],
          ...plane({ x: c[2], y: c[3] }, q.cam, i === 2 ? c[12] : 0, i > 0),
        }));
        expect(statistics(r, ref).rms).toBeCloseTo(m.metrics.rms, 5);
        expect(velocity(r, "orbit").u).toBeCloseTo(m.fit.u, 5);
      }
      expect(q.checks[1].metrics.rms).toBeLessThan(0.09);
      expect(q.checks[2].metrics.max).toBeLessThan(0.051);
    }
  });
});
