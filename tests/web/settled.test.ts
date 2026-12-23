import { describe, expect, it } from "vitest";
import {
  cases,
  conditions,
  duration,
  filmArea,
  levels,
  outline,
  stiffAt,
  times,
} from "../../web/app/gallium/park/model";

describe("정지한 방울 단면", () => {
  it("측정 위치와 고리 면적을 같은 단면에서 찾는다", () => {
    const p = cases[0].profiles[times.indexOf(28800)];
    const one = levels.indexOf(1);
    const [[a, b]] = p.bands[one];
    expect(a).toBeCloseTo(0.886174, 5);
    expect(b).toBeCloseTo(0.962815, 5);
    expect(p.r).toBeGreaterThan(a);
    expect(p.r).toBeLessThan(b);
    expect(filmArea(p, one)).toBeCloseTo(0.44519, 4);
    expect(filmArea(p, levels.indexOf(0.5))).toBe(0);
  });
  it("표시용 윤곽에서도 체적이 유지된다", () => {
    expect(conditions).toHaveLength(cases.length);
    for (const c of cases)
      for (const p of c.profiles) {
        const poly = outline(p);
        expect(poly[0]).toEqual([0, p.center / 1000]);
        const half = poly.slice(0, poly.length / 2);
        let volume = 0;
        for (let i = 1; i < half.length; i++) {
          const [x, y] = half[i - 1],
            [u, w] = half[i];
          volume += ((w - y) * (x * x + x * u + u * u)) / 3;
        }
        expect(volume / (c.d / 2) ** 3).toBeCloseTo(4 / 3, 2);
        expect(p.bands).toHaveLength(levels.length);
        for (let j = 1; j < levels.length; j++)
          expect(filmArea(p, j)).toBeLessThanOrEqual(filmArea(p, j - 1));
      }
  });
  it("구의 기준선과 파이썬 해가 조건별로 일치한다", () => {
    for (const q of cases)
      for (const k of q.threshold) {
        expect(stiffAt(k.fixed, q)).toBeCloseTo(k.level, 5);
        if (k.time !== null) expect(k.time).toBeGreaterThan(k.fixed);
      }
  });
  it("관측 범위를 벗어난 값을 구분한다", () => {
    expect(duration(null)).toContain("미도달");
    expect(duration(0)).toBe("0초");
    expect(duration(8973.487)).toBe("2시간 29분 33초");
    expect(duration(86400)).toBe("24시간");
  });
});
