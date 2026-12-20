import { describe, expect, it } from "vitest";
import {
  efficiency,
  inferSurface,
  geometries,
  limits,
  lines,
  optimum,
  optimize,
  path,
} from "../../web/app/discharge/model";

describe("순수 네온의 증폭과 필요한 음극 방출", () => {
  it("표 2의 네 항과 적용 경계를 지킨다", () => {
    for (const x of [10, 255, 4200, 9000]) {
      const reference =
        (0.6 * Math.exp(-45 / x) +
          4 * Math.exp(-150 / x) +
          10 * Math.exp(-560 / x) -
          36 * Math.exp(-23000 / x)) /
        x;
      expect(efficiency(x)).toBeCloseTo(reference, 14);
    }
    for (const x of [-1, 0, 9.999, 9000.01, Infinity, NaN]) expect(efficiency(x)).toBeNull();
  });
  it("격자 사이를 포함한 효율 상한을 독립적인 조밀한 표와 대조한다", () => {
    let peak = 0;
    for (let i = 0; i <= 100000; i++) peak = Math.max(peak, efficiency(10 + (8990 * i) / 100000)!);
    expect(optimum.upper).toBeGreaterThanOrEqual(peak);
    expect(optimum.upper - peak).toBeLessThan(0.0000005);
    expect(optimum.best).toBeCloseTo(255.28, 1);
    expect(limits(120, 0.1).minGamma).toBeCloseTo(0.19674, 5);
    expect(limits(24, 0.1).minGamma).toBeCloseTo(2.29937, 5);
    expect(limits(120, 0.1).factor).toBeCloseTo(1.328155, 5);
  });
  it("잔류 전하가 없으면 균일장 닫힌식과 일치하고 γ만 바꾸면 G만 바뀐다", () => {
    const a = path(120, 9.5, 1.5, 0.1, 0);
    if (a.status !== "ok") throw new Error(a.status);
    expect(a.start).toBeCloseTo(255.64455246, 7);
    expect(a.gain).toBeCloseTo(Math.exp(120 * efficiency(a.start)!), 11);
    expect(a.feedback).toBeCloseTo(0.508260227, 8);
    const b = path(120, 9.5, 1.5, a.required, 0);
    if (b.status !== "ok") throw new Error(b.status);
    expect(b.feedback).toBeCloseTo(1, 12);
    expect(b.gain).toBe(a.gain);
  });
  it("압력과 간격의 곱이 같을 때 같은 이득을 준다", () => {
    const a = path(120, 6, 2, 0.1, 0),
      b = path(120, 12, 1, 0.1, 0);
    if (a.status !== "ok" || b.status !== "ok") throw new Error("범위 이탈");
    expect(a.gain).toBeCloseTo(b.gain, 12);
  });
  it("공간전하가 있는 경우에도 양단 전압을 보존하고 세분화 시 수렴한다", () => {
    const a = path(120, 9.5, 1.5, 0.1, 8e15),
      b = path(120, 9.5, 1.5, 0.1, 8e15, 960);
    if (a.status !== "ok" || b.status !== "ok") throw new Error("범위 이탈");
    expect(a.start).toBeGreaterThan(a.end);
    expect(a.samples[96].potential).toBeCloseTo(120, 10);
    expect(Math.abs(a.integral - b.integral)).toBeLessThan(0.00001);
    expect(a.integral).toBeLessThan(120 * optimum.upper);
    expect(a.feedback).toBeLessThan(0.508);
  });
  it("국소장 근사가 성립하지 않는 전기장과 잘못된 입력에서 수치를 내지 않는다", () => {
    expect(path(24, 1, 15, 0.1, 20e15).status).toBe("reversal");
    expect(path(24, 20, 15, 0.1, 0).status).toBe("domain");
    expect(path(220, 1, 0.5, 0.1, 0).status).toBe("domain");
    expect(() => path(120, 0, 1, 0.1, 0)).toThrow(RangeError);
    expect(() => path(120, 10, 1, 0.1, 0, 6)).toThrow(RangeError);
  });
});
describe("배선과 시동 경로", () => {
  it("두 선 사이 용량을 없애면 단일 RC 충전만 남는다", () => {
    const rc = lines(120, 100, 10, 0);
    expect(rc.common).toBe(1);
    expect(rc.at(1).selected).toBeCloseTo(120 * (1 - 1 / Math.E), 12);
    expect(rc.at(1).other).toBe(0);
    expect(rc.peak).toBe(0);
  });
  it("두 선의 합·차와 최고 시점, 저항에 따른 시간 변화가 맞는다", () => {
    const a = lines(120, 100, 10, 4),
      b = lines(120, 200, 10, 4),
      t = a.peakTime;
    expect(a.at(0)).toEqual({ selected: 0, other: 0 });
    expect(a.at(1).selected + a.at(1).other).toBeCloseTo(120 * (1 - Math.exp(-1)), 11);
    expect(a.at(1).selected - a.at(1).other).toBeCloseTo(120 * (1 - Math.exp(-1 / 1.8)), 11);
    expect(a.peak).toBeCloseTo(12.79022, 5);
    for (const offset of [-0.01, 0.01]) expect(a.at(t + offset).other).toBeLessThan(a.peak);
    expect(b.peakTime).toBeCloseTo(2 * t, 10);
    expect(b.peak).toBeCloseTo(a.peak, 10);
    expect(a.at(100).selected).toBeCloseTo(120, 10);
    expect(() => lines(5, 100, 0, 2)).toThrow(RangeError);
  });
  it("분할 망 거리와 공차를 포함한 최악 경로의 압력 탐색을 재현한다", () => {
    const actual = Array.from({ length: 12 }, (_, i) => i)
      .filter((i) => i !== 2 && i !== 10)
      .map((i) => 1.5 * Math.min(Math.abs(i - 2), Math.abs(i - 10)));
    expect(geometries[1].gaps).toEqual(actual);
    const results = geometries.map((g) => optimize(g.gaps, 120));
    expect(results.map((r) => r?.pressure)).toEqual([4, 5.4, 9.7]);
    for (const [i, value] of [0.46778807, 0.26346402, 0.20022422].entries()) {
      const result = results[i]!;
      expect(result.gamma).toBeCloseTo(value, 7);
      const a = path(120, result.actualPressure, result.gap, result.gamma, 0);
      if (a.status !== "ok") throw new Error(a.status);
      expect(a.feedback).toBeCloseTo(1, 9);
    }
    expect(optimize([1e9], 120)).toBeNull();
  });
});

describe("평판 점화 데이터에서 역산한 유효 γ", () => {
  const exact = { volts: 0, pressurePct: 0, gap: 0, alphaPct: 0 };
  it("균일장 전방 계산을 뒤집고 목표 경로에선 요구치 비가 1이다", () => {
    const fit = inferSurface("120,9.7,1.5", "Ne", exact, 120);
    if ("error" in fit) throw new Error(fit.error);
    expect(fit.deviation).toBeNull();
    expect(fit.mean).toBeCloseTo(fit.required, 12);
    expect(fit.ratioMin).toBeCloseTo(1, 12);
    expect(fit.ratioMax).toBeCloseTo(1, 12);
    const back = path(120, 9.7, 1.5, fit.mean, 0);
    if (back.status !== "ok") throw new Error(back.status);
    expect(back.feedback).toBeCloseTo(1, 10);
  });
  it("α 공통 오차는 절대 γ를 바꾸지만 동일한 경로의 비교에서는 상쇄된다", () => {
    const fit = inferSurface("120,9.7,1.5", "Ar", { ...exact, alphaPct: 20 }, 120);
    if ("error" in fit) throw new Error(fit.error);
    const m = fit.measurements[0];
    expect(m.lo).toBeLessThan(m.gamma);
    expect(m.hi).toBeGreaterThan(m.gamma);
    expect(m.ratioMin).toBe(1);
    expect(m.ratioMax).toBe(1);
    const x = fit.targetTd;
    expect(m.k).toBeCloseTo(
      (120 *
        (0.11 * Math.exp(-72 / x) +
          5.5 * Math.exp(-187 / x) +
          32 * Math.exp(-700 / x) -
          15 * Math.exp(-10000 / x))) /
        x,
      12,
    );
  });
  it("측정 오차에 따라 양쪽 판정이 가능한지 드러내고 표본 표준편차를 계산한다", () => {
    const fit = inferSurface(
      "119\t9.7\t1.5\r\n\n121,9.7,1.5",
      "He",
      { volts: 2, pressurePct: 3, gap: 0.05, alphaPct: 10 },
      120,
    );
    if ("error" in fit) throw new Error(fit.error);
    const [a, b] = fit.measurements;
    expect(b.line).toBe(3);
    expect(fit.ratioMin).toBeLessThan(1);
    expect(fit.ratioMax).toBeGreaterThan(1);
    expect(fit.deviation).toBeCloseTo(Math.abs(a.gamma - b.gamma) / Math.sqrt(2), 12);
    const x = fit.targetTd;
    expect(1 / Math.expm1((120 * (1.7 * Math.exp(-75 / x) + 8 * Math.exp(-350 / x))) / x)).toBeCloseTo(
      fit.required,
      12,
    );
  });
  it("혼합 단위·미점화·빈 입력·오차로 인한 범위 이탈을 조용히 버리지 않는다", () => {
    for (const text of [
      "",
      "V,p,d",
      "120,9.5,1.5\n미점화,9.5,1.5",
      "1,2,3,4",
      "120,9.5,0",
      "120,9.5,1 mm",
      "120,9.5,1\n".repeat(121),
    ]) {
      expect(inferSurface(text, "Ne", exact, 120)).toHaveProperty("error");
    }
    expect(inferSurface("120,9.7,1.5", "Ne", { ...exact, gap: 1.5 }, 120)).toHaveProperty("error");
    expect(inferSurface("120,3,1.5", "He", { ...exact, pressurePct: 15 }, 120)).toHaveProperty("error");
  });
});

import { survival, latency } from "../../web/app/discharge/model";
describe("손실과 대기시간", () => {
  it("손실이 없으면 G=γ(M−1)이며 이온화와 손실이 같아져도 이온은 생긴다", () => {
    const a = survival(2, 0.1, 0);
    expect(a.feedback).toBeCloseTo(0.1 * (a.electrons - 1), 10);
    expect(survival(2, 0.1, 1)).toEqual({ electrons: 1, ions: 2, feedback: 0.2 });
    expect(survival(2, 0.1, 1.5).electrons).toBeLessThan(1);
  });
  it("형성 이전의 점화와 누적확률 95%의 시간 경계를 검산한다", () => {
    const r = latency(10, 8, 5);
    expect(r.chance).toBe(0);
    expect(latency(10, 8, r.p95).chance).toBeCloseTo(0.95, 10);
  });
});
