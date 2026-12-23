import { describe, it, expect } from "vitest";
import { base, reading, memory, stress, ringArea } from "../../web/app/gallium/memory/model";
import {
  gate,
  selection,
  sample,
  example,
  chord,
  design,
  dynamic,
  parse,
} from "../../web/app/gallium/pass/model";
describe("유리 밖 유도 전하와 통과 신호", () => {
  it("전극을 모두 더하면 방울이 미리 가진 전하와 합이 0이다", () => {
    for (const [k, set] of [base.series, base.balls, base.floors].entries()) {
      for (const [i] of set.entries())
        for (const patch of [false, true]) {
          const u = reading(k, i, 1.56, 40, patch);
          expect(u.net.reduce((a, b) => a + b)).toBeCloseTo(-1560, 2);
        }
    }
    expect(reading(0, 12, 0, 40, true).net[1]).toBeCloseTo(9.806, 2);
    expect(reading(1, 9, 0, 40, true).net[1]).toBeGreaterThan(9900);
    expect(reading(2, 0, 0, 40, true).net[1]).toBeLessThan(-20);
    expect(stress(40, ringArea)).toBeCloseTo(165, 0);
  });
  it("같은 완화 시간에서 정지 신호는 0이고 움직이는 금속은 신호를 낸다", () => {
    for (const fixed of [true, false])
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < 3; k++) {
            for (const p of memory(fixed, i, j, k, -1.2)) {
              expect(p.wall + p.m).toBeCloseTo(p.total, 10);
              expect(p.charge + p.passed).toBeCloseTo(p.net, 4);
              if (fixed && i === j) expect(Math.abs(p.net)).toBeLessThan(1e-5);
            }
          }
    expect(memory(false, 3, 3, 1, 1)[12].net).toBeCloseTo(-18.3059, 3);
  });
  it("기울기가 다른 기준선과 도착 시각을 반영하고 윗면 대전에는 구별 한계가 있다", () => {
    expect(chord(0)).toBeNull();
    expect(chord(1)).toBeNull();
    for (let a = 25; a <= 75; a++) {
      const r = sample(a / 100, 40, -1.3, 0);
      expect(r.found).toBeCloseTo(-1.3, 7);
    }
    expect(sample(0.5, -40, 2, 2).found).toBeCloseTo(0, 7);
    expect(sample(0.51, 40, 1, 0).classic).toBeCloseTo(8.961, 2);
    expect(sample(0.5, 0, 1, 0, true).found).toBeCloseTo(1.155, 3);
  });
  it("오차가 작은 구조와 민감한 구조가 다르다", () => {
    expect(gate.screen.length).toBe(165);
    expect(gate.screen.reduce((a, b) => (a.score < b.score ? a : b))).toEqual(design(9, 2));
    expect(gate.screen.reduce((a, b) => (a.k < b.k ? a : b))).toEqual(design(3.5, 1));
    expect(gate.outer.at(-1)!.score).toBeLessThan(design(9, 2).score);
  });
  it("33점 시각과 두 신호를 읽어 파이썬과 독립적으로 가중치를 산출한다", () => {
    for (const [i, x] of gate.examples.entries()) {
      const r = parse(example(i)).result!;
      expect(r).toBeDefined();
      for (const [k, v] of r.summary.entries()) {
        expect(v.amount).toBeCloseTo(x.output[k], 3);
        expect(v.ring).toBeCloseTo(1, 4);
        expect(v.metal).toBeCloseTo(0, 4);
        x.weights[k].flat().forEach((w, j) => expect(r.weights[k][j]).toBeCloseTo(w, 3));
      }
      const reparse = r.a.map(([t, b, c]) => [t + 9, b + 2, c - 3].join("\t")).join("\n");
      expect(parse(reparse).result!.summary[2].amount).toBeCloseTo(r.summary[2].amount, 6);
    }
    expect(parse("1,2,3").error).toBeTruthy();
    expect(parse(example(0).replace(/,.*\n/g, ",,\n")).error).toBeTruthy();
    expect(() => dynamic([0, 1])).toThrow();
    const a = Array.from({ length: 33 }, (_, i) => [i === 9 ? 7 : i, 1, 2].join(",")).join("\n");
    expect(parse(a).error).toBeTruthy();
  });
  it("누설과 속도, 측정 오차를 동시에 바꾼 독립 자료를 비교한다", () => {
    const test = selection(1, 2, 0.5, 10, 2);
    expect(test.map((r) => Math.round(r.wrong * r.n))).toEqual([512, 512, 2]);
    expect(test[2].p95).toBeCloseTo(0.6845, 3);
    expect(gate.joint.length).toBe(810);
    expect(gate.trial.length).toBe(640);
    expect(
      gate.trial.find((x) => x.duration === 2 && x.oil === 0 && x.glass === 0 && x.method === 3)?.found,
    ).toBeCloseTo(0.94, 2);
  });
});
