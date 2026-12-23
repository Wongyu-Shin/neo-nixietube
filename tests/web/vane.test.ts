import { describe, it, expect } from "vitest";
import { designs, shutter, patch, sag, dry, fine, study, fab } from "../../web/app/gallium/vane/model";
import {
  run,
  first,
  variants,
  order,
  reading,
  template,
  analyze,
  rates,
} from "../../web/app/gallium/relax/model";
import seat from "../../web/app/gallium/vane-seated.json";

describe("유리 바깥 전하와 도착 시각", () => {
  it("금속 전하와 선형 영점을 상쇄해도 표면 전위는 남는다", () => {
    expect(designs.length).toBe(3);
    for (let i = 0; i < 3; i++)
      for (const q of [-1, 0, 1]) {
        const a = shutter(i, -40, q, 0, 0, 11);
        expect(a.error).toBeCloseTo(0, 5);
        expect(Math.abs(a.biased - q)).toBeGreaterThan(0.001);
      }
    expect(Math.abs(shutter(2, 40, 1, 100, 0).error)).toBeLessThan(0.005);
    expect(Math.abs(shutter(2, 40, 1, 0, 10).error)).toBeGreaterThan(0.1);
    const p = patch(2, 10, 100);
    expect(Math.abs(p.partition)).toBeLessThanOrEqual(p.limit + 1e-7);
    expect(p.limit).toBeGreaterThan(0.1);
    expect(fine.pattern).toBeGreaterThan(Math.abs(fine.offset));
    expect(sag(0.1, 0, 0).gap).toBeGreaterThan(330);
    expect(sag(0.1, 352, 0).gap).toBeLessThan(0);
    expect(fab.holes).toBe(4);
    expect(study.grid.count).toBe(396);
  });
  it("같은 신호를 밖에만 놓인 분포가 만든다", () => {
    expect(dry.total).toBeCloseTo(0.92176, 4);
    expect(dry.readings.length).toBe(7);
    expect(dry.radial.reduce((s, v) => s + v.q, 0)).toBeCloseTo(dry.total, 6);
    for (const row of dry.readings) expect(row.residual).toBeLessThan(1e-10);
    for (let i = 0; i < 3; i++) {
      const s = rates(i).find((x) => x.ratio === 1)!;
      expect(s.alias).toBeLessThan(1e-9);
      expect(s.miss).toBeNull();
      expect(s.worst).toBeGreaterThan(1);
    }
  });
  it("계수에 반영한 도착 시점과 별도 검증을 구별한다", () => {
    for (const [i, v] of variants.entries()) {
      expect(v.summary[1].n).toBe(150);
      const d = first.choices[i];
      expect(d.n).toBe(210);
      for (const early of [true, false])
        for (const q of [-1, 0, 1]) {
          const r = reading(i, order(i), 40, q, 0, 0, early);
          expect(r.y).toBeCloseTo(q, 4);
          const a = reading(i, order(i), 0, 1, 4, 0, early);
          expect(a.y).toBeCloseTo(a.dry, 5);
          if (i === 2) expect(a.k.filter((_, i) => i % 2).every((x) => Math.abs(x) < 1e-7)).toBe(true);
        }
    }
    expect(first.choices[0].check.map((x) => x.failed)).toEqual([64, 0, 0]);
    expect(first.choices[1].check[1].failed).toBe(5);
    expect(run.coin.length).toBe(65);
    expect(seat.length).toBe(24);
  });
  it("24개 시각, 단위, 영점, 오류를 검사한다", () => {
    for (let i = 0; i < 3; i++)
      for (const early of [true, false])
        for (const q of [-1, 0, 1]) {
          const data = template(i, q, -40, run.tau, false, early);
          const shifted = data
            .split("\n")
            .map((r, j) => {
              if (!j) return r;
              const v = r.split(",").map(Number);
              return [v[0], ...v.slice(1).map((x, c) => x + 8 + c + 0.01 * v[0])].join(",");
            })
            .join("\n");
          const r = analyze(i, shifted, run.tau, early);
          expect(r.ok).toBe(true);
          expect(r.which).toEqual([q]);
          expect(r.y).toBeCloseTo(q, 4);
          expect(analyze(i, template(i, q, -40, run.tau, true, early), run.tau, early).ok).toBe(false);
        }
    const raw = template(0);
    for (const t of ["", raw.replace("R_pC", "R"), raw.replace("0.0000000,", "NaN,"), raw + "\n1,2,3"]) {
      expect(analyze(0, t, run.tau).error).toBeTruthy();
    }
    expect(analyze(0, raw, run.tau + 0.1, true).error).toBeTruthy();
  });
});
