import { describe, it, expect } from "vitest";
import {
  circuit,
  design,
  demo,
  estimate,
  make,
  fit,
  success,
  seconds,
} from "../../web/app/gallium/current/model";
import profile from "../../web/app/gallium/vane-window.json";
import check from "../../web/app/gallium/vane-amp-check.json";

describe("장시간 전압 적산", () => {
  it("전하 수지와 회로의 전압을 독립적으로 확인한다", () => {
    for (const sim of check.rows) {
      const trial = demo(sim.key === "coin" ? 2 : 0, sim.c, sim.r, 20);
      expect(trial.peak).toBeCloseTo(sim.peak, 4);
      for (const r of trial.rows)
        for (const [i, v] of r.v.entries()) expect(sim.c * v + r.leak[i]).toBeCloseTo(r.charge[i], 9);
      expect(sim.error).toBeLessThan(0.000011);
    }
    expect(circuit.grid.length).toBe(90);
    expect(circuit.lanes[0].sine * 0.1).toBeGreaterThan(0.8);
  });
  it("포화와 판독 오차를 함께 비교한다", () => {
    expect(design.grid.length).toBe(168);
    expect(seconds(22)).toBe("12분 46초");
    expect(success(fit(0, 22, 0.02, 21))).toBe(false);
    expect(success(fit(0, 22, 0.02, 22))).toBe(true);
    expect(success(fit(0, 10, 0.02, 24))).toBe(false);
    expect(profile.tests.length).toBe(12);
    const r = profile.tests.find((x) => x.n === 22 && x.uv === 10 && x.current === 0.02)!;
    expect(r.vertex).toBeCloseTo(0.421, 3);
    expect(r.vertexBad + r.insideBad).toBe(0);
    expect(
      profile.tests.find((x) => x.n === 22 && x.uv === 62.5 && x.current === 0.02)!.vertexBad,
    ).toBeGreaterThan(0);
  });
  it("전자회로 예시를 일정하지 않은 시간 간격으로 복원한다", () => {
    for (const p of profile.tests.filter((a) => a.uv === 10 && a.current === 0.02)) {
      const j = fit(0, 22, 0.02, p.n);
      for (const val of [-1, 0, 1]) {
        const probe = estimate(j, make(j, val, -10, 16, true, 10), p.k);
        expect(probe.error).toBeUndefined();
        expect(probe.peak).toBeLessThan(2);
        expect(probe.value).toBeCloseTo(val, 2);
        expect(probe.Q!.length).toBe(p.n);
      }
    }
    const j = fit(2, 22, 0.02, 24);
    const full = estimate(j, make(j, 1, 20, 20, false));
    expect(full.value).toBeCloseTo(1, 4);
  });
  it("공백, 시각 역전, 포화, 누락은 추정하지 않는다", () => {
    const j = fit(0, 22, 0.02, 22);
    const h = "seconds,R_V,Q_V\n0,0,0\n";
    for (const x of [
      "",
      h + "0.1,0,1",
      h + "0,0,0",
      h + "0.02,2,0",
      h + "0.02,NaN,0",
      h + "0.02,,0",
      h + "0.02,0,0",
    ]) {
      expect(estimate(j, x).error).toBeTruthy();
    }
  });
});
