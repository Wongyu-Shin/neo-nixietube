import { describe, expect, it } from "vitest";
import { budget, lightBudget, capacitive, strike } from "../../web/app/lab/model";
import e from "../../web/app/lab/evidence.json";
describe("보간과 예산, 전하 보존", () => {
  for (const gas of ["Ne", "Ar", "He"] as const) {
    it(gas + " 표 밖을 거부하고 표 내부와 극솟값을 재현한다", () => {
      const spec = e.gases[gas];
      for (const [pd, v] of spec.raw) expect(strike(gas, pd)).toBeCloseTo(v, 7);
      expect(strike(gas, spec.pd)).toBeCloseTo(spec.minimum, 6);
      for (const pd of [NaN, Infinity, 0, 100.01]) expect(strike(gas, pd)).toBeNull();
    });
  }
  it("아르곤 외부 대조점의 단위와 잔차를 재현한다", () => {
    for (const r of e.external) {
      expect(strike("Ar", (r.mbar * 760) / 1013.25)).toBeCloseTo(r.predicted, 8);
      expect(100 * Math.abs(r.predicted / r.observed - 1)).toBeCloseTo(r.ape, 8);
    }
  });
  it("보유 부품에는 배송비를 더하지 않는다", () => {
    expect(budget(true, true, 8000, 2700, 15)).toBe(47093);
    expect(budget(false, true, 8000, 2700, 15)).toBe(15468);
    expect(budget(false, false, 8000, 2700, 15)).toBe(9200);
  });
  it("기생 용량을 포함하는 회로의 문턱 전하와 에너지를 검산한다", () => {
    const r = capacitive(300, 1.5, 8, 10, 2, 200);
    expect(r.gas).toBeCloseTo(179, 0);
    expect(r.energy).toBeCloseTo(0.194, 3);
    expect(capacitive(300, 1.5, 8, 10, r.needed, 200).gas).toBeCloseTo(200, 8);
    expect(capacitive(300, 1.5, 8, 20, 2, 200).gas).toBeLessThan(r.gas);
    expect(capacitive(300, 1.5, 8, 10, 4, 200).energy).toBeCloseTo(r.energy * 4);
  });
});

it("두 배 오래 방출하면 평균 광속 상한은 절반이 된다", () => {
  const r = lightBudget(2.8, 1, 0, 30, 0.5, 0.1);
  expect(r.required).toBeGreaterThan(100);
  expect(r.grams).toBeCloseTo(0.103, 3);
  expect(lightBudget(1.4, 8, 0, 30, 1, 0.1).maxLumens).toBeCloseTo(r.maxLumens / 2);
  expect(lightBudget(0, 0, 20, 60, 0.5, 0.1).required).toBeCloseTo(0.622, 2);
});
