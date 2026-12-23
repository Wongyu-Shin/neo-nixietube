import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import info from "../../web/app/gallium/orbit-turn.json";
import { turning } from "../../web/app/study/turn";
import { bracket, end, frameTime, reading, slices } from "../../web/app/study/turnTime";
import {
  decay,
  field,
  gravity,
  initial,
  info as force,
  stressField,
  summary,
  uniform,
  widths,
} from "../../web/app/gallium/attraction/model";

const raw = readFileSync(resolve(process.cwd(), "public/optics/turn.bin"));
const data = new Uint8Array(raw).buffer;
const at = slices(data);

describe("유리 천장에서 물러나는 방울", () => {
  it("영상의 마지막 1초와 실제 단면 시계를 구분한다", () => {
    expect(frameTime(0)).toBe(0);
    expect(frameTime(140)).toBe(5600);
    expect(frameTime(165)).toBeCloseTo(end, 6);
    expect(frameTime(164) - frameTime(163)).toBeLessThan(2);
    expect(bracket(-10).u).toBe(0);
    expect(reading(6000).t).toBeCloseTo(end / 1000, 7);
    expect(reading(info.reference.when * 1000).move).toBeCloseTo(info.reference.lowMove, 3);
    expect(reading(info.reference.when * 1000).gap).toBeCloseTo(info.reference.minimum, 5);
    expect(() => slices(new ArrayBuffer(0))).toThrow();
  });
  it("모든 단면에서 부피와 최저 틈을 재확인한다", () => {
    let volumeError = 0,
      worst = 0;
    for (const [t, gap, , , , apex] of info.series) {
      const p = at(t * 1000);
      let vol = 0,
        near = 10;
      for (let i = 1; i < p.length; i++) {
        const [r, h] = p[i - 1],
          [rr, hh] = p[i];
        vol += (hh - h) * (r * r + rr * r + rr * rr);
        near = Math.min(h, near);
      }
      volumeError = Math.max(volumeError, Math.abs(vol / 32 - 1));
      expect(p[p.length - 1][1]).toBeCloseTo(apex, 5);
      worst = Math.max(worst, Math.abs(1000 * near - gap));
    }
    expect(volumeError).toBeLessThan(3e-5);
    expect(worst).toBeLessThan(0.055);
  });
  it("하나의 폐곡면이 모든 시각과 두 극점에서 유효하다", () => {
    const { shape, set } = turning(data);
    const ids = shape.getIndex()!;
    const pos = shape.getAttribute("position");
    const n = shape.getAttribute("normal");
    const edges = new Map<number, number>();
    for (let i = 0; i < ids.count; i += 3) {
      const face = [ids.getX(i), ids.getX(i + 1), ids.getX(i + 2)];
      for (let j = 0; j < 3; j++) {
        const a = face[j],
          b = face[(j + 1) % 3];
        const id = Math.min(a, b) * pos.count + Math.max(a, b);
        edges.set(id, (edges.get(id) || 0) + (a < b ? 1 : -1));
      }
    }
    expect([...edges.values()].every((v) => v === 0)).toBe(true);
    expect(pos.count - edges.size + ids.count / 3).toBe(2);
    for (const ms of [0, 314, 1713, 4110, 5594, 5634]) {
      set(ms);
      expect(pos.getY(pos.count - 1)).toBeCloseTo(reading(ms).apex, 4);
      for (let j = 0; j < n.count; j += 137) expect(Math.hypot(n.getX(j), n.getY(j), n.getZ(j))).toBeCloseTo(1, 5);
    }
    shape.dispose();
  });
});

describe("전하 분포와 방울의 인력", () => {
  it("띠 적분과 원형 고리의 독립 해를 비교한다", () => {
    for (const row of force.planes) {
      const q = uniform(40, widths[row.ring], row.um);
      expect(q.force / row.stripe).toBeCloseTo(1, 6);
      expect(q.bound / row.line).toBeCloseTo(1, 6);
      expect(q.force).toBeLessThan(q.sheet);
      expect(q.force).toBeLessThan(q.bound);
      if (row.um < 1) expect(q.force / row.annulus).toBeCloseTo(1, 4);
    }
    expect(() => uniform(1, 0, 0.3)).toThrow();
    expect(field(0, 0.56, 3.65)).toBeGreaterThan(0.7);
    expect(field(8, 0.56, 3.65)).toBeCloseTo(field(-8, 0.56, 3.65), 9);
  });
  it("고정 총량과 고정 밀도의 순서가 반대다", () => {
    const flat = uniform(40, widths[0], 0.56059);
    const small = uniform(40, widths[2], 0.56059);
    const same = uniform(40, widths[2], 0.56059, true);
    expect(small.force).toBeGreaterThan(flat.force * 10);
    expect(same.force).toBeLessThan(flat.force / 25);
    expect(same.density).toBeCloseTo(flat.density, 6);
    expect(small.force / uniform(20, widths[2], 0.56059).force).toBeCloseTo(4);
    expect(stressField(small.density)).toBeCloseTo(77.28, 1);
    expect(gravity).toBeCloseTo(1743.35, 2);
    expect(decay(40, force.tau)).toBeCloseTo(40 / Math.E);
  });
  it("24가지 조건을 섞지 않고 정지 기준을 통과 시간과 분리한다", () => {
    expect(initial).toHaveLength(9);
    expect(() => summary(2, 5, false)).toThrow();
    for (const q of [1, 20, 30, 40])
      for (const ring of [0, 1, 2])
        for (const leak of [true, false]) {
          const { row, trace } = summary(ring, q, leak);
          expect(trace[0][4]).toBeCloseTo(row.initial, 6);
          expect(trace[0][5]).toBeCloseTo(row.field0, 6);
          expect(row.q).toBe(q);
          expect(row.lifetime > 0).toBe(leak);
          expect(row.error).toBeLessThan(1e-10);
          expect((row.stop === null) !== (row.h100 === null)).toBe(true);
          if (q === 40 && ring === 2) expect(row.stop).toBeLessThan(0.7);
          else expect(row.h100).toBeGreaterThan(5.5);
        }
  });
});
