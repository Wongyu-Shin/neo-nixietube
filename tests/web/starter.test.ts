import { describe, expect, it } from "vitest";
import { spacing } from "../../web/app/nixie/spacing";
import s0 from "../../web/app/lab/s0.json";
import s1 from "../../web/app/lab/s1.json";
describe("시동 시편", () => {
  for (const s of [s0, s1])
    it("STEP의 네 전극과 탭 단면 거리 " + s.rise, () => {
      expect(s.groups.map((g) => g.name)).toEqual(["A1", "8", "K", "A2"]);
      expect(s.gaps[3]).toBeCloseTo(spacing(s.rise, 0).neighbor, 5);
      expect(s.gaps.slice(4)).toEqual([1.5, 1.5]);
      expect(s.gaps.slice(0, 3)).toEqual([2.8, 4.3, 2.8]);
      expect(s.wall).toBeGreaterThan(2);
    });
  it("경계 양쪽에서 가장 짧은 간격이 달라진다", () => {
    for (const e of [0, 0.05, 0.15, 0.3]) {
      const { crossover } = spacing(0, e);
      expect(spacing(crossover - 0.0001, e).margin).toBeLessThan(0);
      expect(spacing(crossover + 0.0001, e).margin).toBeGreaterThan(0);
    }
    expect(spacing(2.5, 0.4).margin).toBeLessThan(0);
    expect(() => spacing(NaN, 0)).toThrow();
  });
});
