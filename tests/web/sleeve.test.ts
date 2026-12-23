import { describe, it, expect } from "vitest";
import * as plate from "../../web/app/gallium/sleeve/model";
import * as gas from "../../web/app/gallium/lift/model";
import * as read from "../../web/app/gallium/annular/model";
import field from "../../web/app/gallium/meridian-maps.json";

describe("외부 전극의 영향", () => {
  it("전위와 유도 신호는 부호가 있고 저장 에너지는 양수다", () => {
    expect(plate.designs).toHaveLength(13);
    for (const v of plate.designs) {
      const a = plate.voltage(v, 20),
        b = plate.voltage(v, -40);
      expect(b.work).toBeGreaterThan(0);
      expect(b.work).toBeCloseTo(4 * a.work, 9);
      expect(b.U + 2 * a.U).toBeCloseTo(0, 9);
      expect(b.induced + 2 * a.induced).toBeCloseTo(0, 9);
    }
    expect(plate.nominal("all").axis).toBeLessThan(8);
    expect(plate.nominal("pair").axis / plate.nominal("bare").axis).toBeGreaterThan(0.994);
    expect(plate.nominal("bare").gain).toBeCloseTo(0, 12);
    expect(() => plate.voltage(plate.nominal("bare"), Infinity)).toThrow();
  });
  it("각 전극과 관찰 높이에서 두 번의 독립적인 오차를 포함한 경계를 재현한다", () => {
    expect(plate.readers.length).toBe(90);
    expect(plate.count).toBe(13050);
    for (const r of plate.readers) {
      const v = { ...plate.defaults, d: r.target, x: r.shift };
      const a = plate.threshold(r.name, v).answer!.step;
      expect(a).toBeCloseTo(r.threshold, 6);
      expect(plate.threshold(r.name, { ...v, noise: 20 }).answer!.step).toBeGreaterThan(a);
    }
    expect(() => plate.threshold("bare", plate.defaults)).toThrow();
  });
  it("계산하지 않은 입력이나 출력 범위 초과를 통과시키지 않는다", () => {
    expect(plate.scope).toHaveLength(360);
    for (const r of plate.scope) {
      const v = plate.estimate(r.name, r.channel, r.profile, r.q_pC, r.rf_Gohm, r.cf_pF);
      expect(v.valid).toEqual(r.peak_V <= 1.45);
      expect(v.rest).toBeGreaterThanOrEqual(0);
    }
    expect(() => plate.estimate("pair", "center", "disk", 40, 1, 10)).toThrow();
  });
});
describe("구형 방울과 평면 사이의 전자 충돌", () => {
  it("주어진 축의 조건만 바뀌고 모든 궤적이 종료된다", () => {
    expect(gas.rows.length).toBe(345);
    expect(gas.rows.reduce((s, v) => s + v.n, 0)).toBe(823056);
    for (const v of gas.rows) {
      expect(v.timeout + v.remaining + v.unresolved).toBe(0);
      expect(Math.abs(v.err)).toBeLessThan(5e-11);
      expect(v.returns + v.lost).toBeCloseTo(v.ions, 4);
    }
    for (const name of gas.conditions)
      for (const sign of [1, -1])
        for (const key of Object.keys(gas.axes) as gas.Axis[]) {
          const x = gas.axes[key];
          const a = gas.scan(name, sign, key);
          expect(a.map((t) => Math.abs(t[x.key]))).toEqual(x.values);
          expect(a[x.values.indexOf(x.standard)]).toEqual(gas.variant(name, sign, 1.56, 0));
        }
  });
  it("구간의 면적과 행렬의 세대별 합 및 생존율을 확인한다", () => {
    for (const m of gas.matrices) {
      const v = gas.rows[m.i];
      const t = gas.families(v, 3);
      expect(t.levels[0].expected).toBeCloseTo(0.03 * v.returns, 5);
      expect(t.levels[5].alive).toBeCloseTo(v.alive, 5);
      for (let i = 1; i < t.levels.length; i++)
        expect(t.levels[i].alive).toBeLessThanOrEqual(t.levels[i - 1].alive + 1e-7);
      const widths = m.a.map((_, i) => {
        const [a, b] = gas.band(v, i);
        return v.q > 0 ? b * b - a * a : b - a;
      });
      expect(Math.max(...widths)).toBeCloseTo(Math.min(...widths), 9);
    }
    expect(() => gas.families(gas.rows[0], 3, -2)).toThrow();
    expect(() => gas.band(gas.rows[0], 8)).toThrow();
    expect(field.maps.length).toBe(12);
  });
  it("고리 밖의 전자 방출을 바꾸면 경계가 뒤집힌다", () => {
    expect(gas.feedback("pair", true, "patch", 3).high).toBeLessThan(1);
    expect(gas.feedback("pair", true, "extra", 3).ratio).toBeGreaterThan(1);
    expect(gas.feedback("pair", false, "patch", 3).low).toBeGreaterThan(1);
  });
});

describe("중앙 원판과 동심원 고리", () => {
  it("동일 자세의 이득을 사용한 경계를 파이썬 반복 계산과 대조한다", () => {
    expect(read.count).toBe(972);
    expect(read.rows).toHaveLength(72);
    for (const refined of [false, true])
      for (const b of refined ? read.rows : read.coarse.rows) {
        const t = read.separate({ ...read.defaults, refined, board: b.board, wide: b.wide, dx: b.dx });
        expect(t.k).toBeCloseTo(b.scale, 6);
        expect(t.slope).toBeCloseTo(b.margin, 7);
        expect(t.err).toBeCloseTo(b.error, 7);
        if (b.minQ === null) expect(t.minQ).toBeNull();
        else expect(t.minQ! / b.minQ).toBeCloseTo(1, 3);
      }
    const precise = read.separate(read.defaults),
      old = read.separate({ ...read.defaults, refined: false });
    expect(precise.pass).toBe(true);
    expect(precise.k).toBeCloseTo(0.20165194, 7);
    expect(read.separate(read.defaults, old.k).gap).toBeLessThan(0.5 * precise.gap);
    expect(read.separate({ ...read.defaults, board: "all" }).minQ).toBeNull();
    expect(read.separate({ ...read.defaults, dx: 0.5 }).pass).toBe(false);
    expect(() => read.separate({ ...read.defaults, noise: -1 })).toThrow();
    expect(() => read.row({ ...read.defaults, dx: 0.12 })).toThrow();
  });
  it("열두 구역의 면적과 총전하를 보존하고 3개 관측을 모두 일치시킨다", () => {
    for (const c of read.cases) {
      expect(c.signal[0]).toEqual(c.signal[1]);
      for (const v of c.density) {
        expect(Math.min(...v)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...v)).toBeLessThanOrEqual(c.cap + 1e-6);
        expect(
          v.reduce((s, w, i) => s + (w * (read.radii[i + 1] ** 2 - read.radii[i] ** 2)) / 1.56 ** 2, 0),
        ).toBeCloseTo(1, 6);
      }
      expect(c.axis[0] - c.axis[1]).toBeCloseTo(c.diff, 4);
    }
    expect(read.base.diff).toBeGreaterThan(89);
    expect(read.cases.at(-1)!.diff).toBeGreaterThan(37);
    const center = read.comparison(
      read.fine.findIndex((v) => v.d === 2),
      10,
    );
    expect(center.largest).toBeLessThan(0.054);
    expect(center.pass).toBe(false);
    expect(read.comparison(0, 10).pass).toBe(true);
    expect(read.comparison(2, 10).pass).toBe(false);
  });
  it("격자와 구역을 바꾸어도 자국에서만 방출할 때 반례가 성립한다", () => {
    for (const g of [0, 1, 2]) {
      const [u, v] = read.loop(g, 1, false, 2);
      expect(u.low).toBeGreaterThan(1);
      expect(v.high).toBeLessThan(1);
      expect(read.loop(g, 1, true, 2)[1].ratio).toBeGreaterThan(1);
      expect(read.loop(g, -1, true, 2)).toEqual(read.loop(g, -1, false, 2));
    }
    expect(() => read.loop(0, 0, true, 0)).toThrow();
  });
});
