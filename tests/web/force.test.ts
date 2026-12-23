import { it, expect, describe } from "vitest";
import {
  bounds,
  exact,
  integral,
  interval,
  layers,
  judge,
  w,
  zero,
  scale,
  drag,
  wave,
  inferredQ,
  gravity,
  jumpEquivalent,
} from "../../web/app/gallium/force/model";
import { make, solve, stroke, formatMap, inside, pixels, type Pattern } from "../../web/app/gallium/force/map";
import coeff from "../../web/app/gallium/force/coeff.json";
import ref from "../../web/app/gallium/force/maps.json";
const obs = (mg: number, error = 0, background = 0) => ({ mg, error, background });
const N = bounds(exact(0.05, layers[2])),
  F = bounds(exact(0.15, layers[2]));
describe("두 거리에서의 전기력", () => {
  it("평균, 전하량 단위와 점전하 응답을 SciPy 적분과 대조", () => {
    for (const c of coeff) {
      const l = layers[c.cell],
        h = c.gap / 1000;
      expect(w(0, h, l)).toBeCloseTo(c.w, 12);
      expect(w(1e-9, h, l)).toBeCloseTo(zero(h, l), 11);
      const b = bounds(exact(h, l));
      expect(c.j).toBeGreaterThan(b.jl);
      expect(c.j).toBeLessThan(b.ju);
      expect(b.ju / b.jl - 1).toBeLessThan(5e-5);
      expect(b.eta).toBeGreaterThanOrEqual(c.eta - 1e-10);
      expect(b.correction).toBeGreaterThanOrEqual(c.factor - 1e-10);
    }
  });
  it("치수와 유전율이 엇갈린 모서리까지 감싼다", () => {
    for (const l of layers) {
      const box = { ...exact(0.07, l), dt: 0.009, dh: 0.004, dd: l.d ? 0.1 : 0, de: 0.7 };
      const b = bounds(box);
      for (const s of [-1, 1])
        for (const u of [-1, 1])
          for (const v of [-1, 1])
            for (const z of [-1, 1]) {
              const m = { ...l, t: l.t + box.dt * s, d: l.d + box.dd * u, er: l.er + box.de * v };
              const h = 0.07 + box.dh * z;
              const check = integral(h, m, 8192);
              expect(check.lo).toBeGreaterThan(b.jl);
              expect(check.hi).toBeLessThan(b.ju);
              expect(zero(h, m)).toBeGreaterThanOrEqual(b.wlo);
            }
    }
  });
  it("별도 2차원 실수 변환과 대조한 네 단면의 아홉 무늬", () => {
    let cases = 0;
    for (const cell of [0, 1, 2, 3])
      for (const mode of new Set(ref.map((r) => r.mode))) {
        const rows = ref.filter((z) => z.cell === cell && z.mode === mode);
        const m = solve(
          make(mode as Pattern),
          layers[cell],
          rows.map((z) => z.gap / 1000),
        );
        expect(m.total * 10).toBeCloseTo(rows[0].total, 8);
        expect(m.signed * 10).toBeCloseTo(rows[0].signed, 9);
        m.points.forEach((a, i) => {
          expect(a.mg * 100).toBeCloseTo(rows[i].mg, 10);
          expect(a.q * 10).toBeCloseTo(rows[i].q, 9);
          expect(a.field * 10).toBeCloseTo(rows[i].max_field, 11);
          cases++;
        });
        const check = judge(
          obs(rows[0].mg),
          obs(rows[2].mg),
          bounds(exact(0.05, layers[cell])),
          bounds(exact(0.15, layers[cell])),
          Math.abs(rows[0].q),
        );
        if (["ring", "single", "speck"].includes(mode)) expect(check.mixed).toBe(false);
        if (mode === "halves") expect([check.byForce, check.byCharge]).toEqual([false, true]);
        expect(check.floor).toBeLessThan(rows[0].total);
        expect(check.signed!).toBeLessThanOrEqual((rows[0].total - Math.abs(rows[0].signed)) / 2 + 1e-9);
      }
    expect(cases).toBe(180);
  }, 25000);
  it("그린 자국 지지 영역, 부호 반전과 출력 순서", () => {
    const p = make("empty");
    stroke(p, 141, 78, -60, 63, 16, 1);
    expect(p.every((z, i) => !z || inside(i % pixels, Math.floor(i / pixels)))).toBe(true);
    const a = solve(p, layers[2], [0.05, 0.15]),
      b = solve(
        p.map((x) => -x),
        layers[2],
        [0.05, 0.15],
      );
    expect(a.points[0].mg).toEqual(b.points[0].mg);
    expect(b.points[0].q).toEqual(-a.points[0].q);
    const csv = formatMap(p, a, layers[2], 10).trim().split("\n");
    expect(csv.length).toBe(pixels * pixels + 1);
    expect(csv[1].split(",").slice(-5)).toEqual(["0.05", "0.15", "0.1", "6", "6"]);
    expect(judge(obs(a.points[0].mg), obs(a.points[1].mg), N, F, a.points[0].q).mixed).toBe(false);
    stroke(p, 141, 78, -60, 63, 16, 0);
    expect(p.some((z) => z !== 0)).toBe(false);
  });
  it("배경장도 제곱되므로 먼저 뺀 힘을 그대로 믿지 않는다", () => {
    for (const bg of [1, 2, -3])
      for (const x of [-5, -1, 0, 1, 4]) {
        const got = interval(obs((bg + x) ** 2 - bg ** 2, 0.00001, bg ** 2));
        expect(got.low).toBeLessThanOrEqual(x * x);
        expect(got.high).toBeGreaterThanOrEqual(x * x);
      }
    expect(() => interval(obs(-1, 0.1, 0.2))).toThrow();
    expect(() => bounds(exact(0, layers[0]))).toThrow();
    expect(() => bounds(exact(0.1, layers[0]), 3)).toThrow();
  });
  it("먼 곳을 먼저 측정해야 하는 이유와 현미경보다 작은 무늬의 한계", () => {
    const sample = (gap: number) => ref.find((r) => r.cell === 2 && r.mode === "speck" && r.gap === gap)!.mg;
    expect(judge(obs(sample(50) * 0.49), obs(sample(150)), N, F).mixed).toBe(false);
    expect(judge(obs(sample(50)), obs(sample(150) * 0.49), N, F).mixed).toBe(true);
    const a = judge(obs(1.91953, 0.03), obs(0.3264, 0.03), N, F);
    expect(a.byForce).toBe(true);
    expect(a.difference).toBeGreaterThan(13);
    expect(judge(obs(1.91953, 0.4), obs(0.3264, 0.4), N, F).mixed).toBe(false);
    expect(wave(0.05, 0.1, 10, layers[0])).toBeCloseTo(0.0028, 4);
    expect(wave(0.05, 1, 10, layers[0])).toBeCloseTo(2.0847, 3);
    expect(drag(0.05, 0.1)).toBeCloseTo(28.6577, 3);
    expect(jumpEquivalent(1, layers[0])).toBeCloseTo(0.335, 2);
    expect(
      inferredQ(7 + (5 * 20) / (gravity * 1000 * 0.13), 7 - (5 * 20) / (gravity * 1000 * 0.13), 5, 0.13),
    ).toBeCloseTo(20, 9);
    expect(scale).toBeCloseTo(173.66, 1);
  });
});
import { records, sampleRows, report, budget } from "../../web/app/gallium/force/meter";
describe("측정 자료 판정", () => {
  it("계기 오차를 포함하고 서로 다른 가설을 구별한다", () => {
    const results = records("\ufeff" + sampleRows.replaceAll("\n", "\r\n") + "\r\n");
    expect(results.map((r) => [r.byForce, r.byCharge])).toEqual([
      [true, true],
      [false, true],
      [false, false],
    ]);
    const r = results[0];
    expect(r.ratio).toBeCloseTo(3.8333, 5);
    expect(r.difference).toBeCloseTo(10.20692, 4);
    expect(r.signed).toBeCloseTo(6.25141, 4);
    expect(report(results).trim().split("\n")).toHaveLength(4);
    expect(report(results).trim().endsWith(",0,")).toBe(true);
    expect(records(sampleRows.replace("111.91953,0.03", "111.91953,1.00"))[0].byForce).toBe(false);
  });
  it("순서, 중복 시행, 음수 오차, 치수 충돌, 수식 입력과 불완전한 쌍을 거부한다", () => {
    for (const [a, b] of [
      ["0.30", "1.10"],
      ["150,2", "54,2"],
      ["100,3", "101,3"],
      ["0.0001,,", "0.0001,0,2"],
      ["0.0001,0,2", "0.0001,,2"],
      ["0.0001,0,2", "0.0001,0,-1"],
      ["100.32640", ""],
      ["0.03", "-1"],
      ["0.03", "1e999"],
      ["stripe", "=A1"],
      ["0.0001", "-0.01"],
      ["6,0.05", "0,0.04"],
    ]) {
      expect(() => records(sampleRows.replace(a, b)), a + " to " + b).toThrow();
    }
    expect(() => records(sampleRows.replaceAll("positive", "stripe"))).toThrow();
    expect(() => records(sampleRows.split("\n").slice(0, -1).join("\n"))).toThrow();
  });
  it("처음의 판독값으로부터 예상하는 가능한 지연", () => {
    const r = budget(2, 50, 150, 2, 3, 0.15, 0.3264, 0.03, 0.0001, 0.8);
    expect(r.life(1.91953)).toBeCloseTo(5.94032, 4);
    expect(r.life(1)).toBe(Infinity);
    expect(1.91953 * Math.exp(-1.6 / r.life(1.91953))).toBeCloseTo(r.required, 10);
  });
});
