import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  sphere,
  guarded,
  limit,
  bound,
  evaluate,
  endSignal,
  shape,
  gain,
} from "../../web/app/gallium/stagger/math";
import { cases, example, start, design, type Example } from "../../web/app/gallium/stagger/scene";
import { decode, sampling, budget, errorBound } from "../../web/app/gallium/stagger/sample";
import { sag } from "../../web/app/gallium/core/budget";
import layouts from "../../web/app/gallium/stagger/selection.json";
import traces from "../../web/app/gallium/stagger/traces.json";
import readings from "../../web/app/gallium/stagger/readout.json";
import collar from "../../web/app/gallium/stagger/collar.json";
import audit from "../../web/app/gallium/stagger/audit.json";

const read = (s: string) =>
  readFileSync(new URL("../../web/public/lab/metal-stagger-" + s + ".csv", import.meta.url), "utf8");
const positive = traces.soda.signals.pair[60];
const kinds = ["soda", "af"] as const,
  modes = Object.keys(cases) as Example[];
describe("두 전극과 한 시각의 부호", () => {
  it("모든 배치에서 다섯 경계의 최악값과 두 최적점", () => {
    expect(layouts).toHaveLength(117);
    for (const g of layouts) {
      const z = evaluate(g);
      expect(z.margin).toBeCloseTo(g.mid, 11);
      expect(z.worst).toBeCloseTo(g.worst, 11);
      expect(z.zero).toBeCloseTo(g.zero, 9);
      expect(z.sweep).toHaveLength(5);
      expect(g.mount).toBe(50 + g.c - g.d / 2);
      expect(z.m).toBeGreaterThan(0);
      expect(evaluate(g, -6, 6, 10, 0).sweep).toHaveLength(13);
    }
    expect([...layouts].sort((a, b) => b.worst - a.worst)[0]).toMatchObject({ c: 6, d: 12 });
    expect([...layouts].sort((a, b) => a.zero - b.zero)[0]).toMatchObject({ c: 0, d: 14 });
    expect(sag(0.3, 0.02, 0.04, 0.3, 50).cantilever / sag(0.3, 0.02, 0.04, 0.3, 40).cantilever).toBeCloseTo(
      (50 / 40) ** 4,
      10,
    );
    expect(() => sag(0.3, 0.02, 0.04, 0.3, 0)).toThrow();
    expect(() => shape(-11, 20)).toThrow();
    expect(() => evaluate(layouts[0], 0, 13)).toThrow();
  });
  it("두 관의 전하와 방울에 남는 양을 독립적으로 더한다", () => {
    for (const k of kinds) {
      const t = traces[k];
      for (const key of modes) {
        const p = example(k, key),
          v = endSignal(t.bands, t.end.body, t.begin.body, t.width, p);
        for (let j = 0; j < 2; j++) {
          expect(v.y[j]).toBeCloseTo(t.signals[key][60][j], 10);
          expect(gain(t.end.cap, t.end.body[j]) + gain(t.begin.cap, t.begin.body[j])).toBeCloseTo(
            t.gain[j],
            11,
          );
        }
        const after = endSignal(t.bands, t.end.body, t.begin.body, t.width, p, 11, 12);
        expect(after.amount).toBeLessThan(v.amount);
        expect(after.q - v.q).toBeCloseTo(11, 11);
        if (key === "miss") {
          expect(Math.abs(v.y[0]) + Math.abs(v.y[1])).toBeLessThan(1e-10);
          expect(v.amount).toBeCloseTo(t.blind[0].amount, 10);
          expect(Math.max(...t.signals[key].flat().map(Math.abs))).toBeGreaterThan(0.45);
        }
        expect(bound(v.y, t.gain).opposite).toBe(key === "pair" || key === "rails");
      }
      expect(() => endSignal(t.bands, t.end.body, t.begin.body, t.width, [[1], [2]])).toThrow();
      expect(() => endSignal(t.bands, t.end.body, t.begin.body, t.width, example(k, "flat"), 0, 0)).toThrow();
    }
  });
  it("방울이 처음에 가진 전하를 빼고 도착의 기여만 남긴다", () => {
    const t = traces.soda;
    for (const before of [-10, 300]) {
      const empty = [shape(1, 10, 1, 0), shape(1, 10, 1, 0)];
      const e = endSignal(t.bands, t.end.body, t.begin.body, t.width, empty, before);
      e.y.forEach((y, i) => expect(y).toBeCloseTo((t.end.body[i] - t.begin.body[i]) * before, 13));
    }
    expect(bound(positive, t.gain).least).toBeCloseTo(85572.92694, 4);
    expect(bound(positive, t.gain).upper).toBeNull();
    expect(bound(positive, audit.soda.test.gain, 130, 0.1, 6).opposite).toBe(false);
    expect(bound([1, -1], [0, 0]).least).toBe(Infinity);
    expect(bound([1, -1], [2, 1], 0.25, 0).opposite).toBe(false);
    expect(bound([0, 0], t.gain, 130, 0.1, 0, 0.01).upper).toBeGreaterThan(65);
    expect(bound([0, 0], [0, 0], 0, 0, 0, 1).upper).toBe(0);
    expect(() => bound([NaN, 1], [1, 1])).toThrow();
    expect(() => bound([0, 0], [1, 1], 1, 0.1, 0, 0)).toThrow();
  });
  it("반구 하한과 교정 모형에서 pF, fF, µJ 단위를 구별한다", () => {
    expect(sphere(1.4)).toBeCloseTo(0.077885504, 9);
    const g = guarded(1.4, 0.05);
    expect(bound(positive, [g, g]).cost[0]).toBeCloseTo(2.98887, 4);
    expect(collar.rows).toHaveLength(28);
    const threshold = limit(positive, 0.1, 0, 130, 1.4);
    expect(threshold).toBeCloseTo(0.10148077, 6);
    expect(limit([1, 2], 0, 0, 130, 1.4)).toBe(0);
    for (const scale of [0.99, 1.01]) {
      const k = guarded(1.4, threshold * scale);
      expect(bound(positive, [k, k]).opposite).toBe(scale < 1);
    }
    expect(() => limit(positive, 0.1, 0, 0, 1.4)).toThrow();
    expect(() => guarded(0, 0.1)).toThrow();
  });
});
describe("두 채널 전압 기록", () => {
  it("역부호 출력 8개와 회로 계산의 도착 값 일치", () => {
    for (const k of kinds)
      for (const mode of modes) {
        const raw = read(k + "-" + mode),
          z = decode(raw);
        const sim = readings[(k + mode) as keyof typeof readings];
        for (const [i, r] of [z.a, z.b].entries()) {
          expect(r.y).toBeCloseTo(sim.q[60][i], 6);
          expect(Math.abs(r.y - traces[k].signals[mode][60][i])).toBeLessThan(0.004);
          const e = errorBound(r);
          expect(e.consistent).toBe(true);
          expect(e.total).toBeGreaterThan(e.measurement);
          expect(e.needed).toBeGreaterThan(0);
        }
      }
    const r = decode(read("soda-pair")).a;
    expect(errorBound(r, { ...budget, curvature: 100 }).consistent).toBe(false);
    expect(errorBound(r).needed).toBeCloseTo(343.545307, 4);
    expect(errorBound(r).total).toBeCloseTo(1.803348, 5);
  });
  it("시간 간격이 다른 기록에서 마지막 구간 일부만 정확히 적분한다", () => {
    const lines = ["t_s,channel,out_V"];
    for (const ms of [-19, -17, -12, -10, -5, 0, 3, 5, 9]) {
      const v = Math.max(0, ms) * 1e-3;
      lines.push(ms / 1000 + ",A," + -v, ms / 1000 + ",B," + (v + 0.2));
    }
    const z = decode(lines.join("\n"), { ...sampling, end: 5.5, ca: 22, cb: 11, ra: 1, rb: 2 });
    expect(z.y[0]).toBeCloseTo(22 * 0.0055 + (1000 * 0.0055 ** 2) / 2, 11);
    expect(z.y[1]).toBeCloseTo(-z.y[0] / 2, 11);
    expect(z.b.mean).toBeCloseTo(0.2);
    expect(z.b.curve.at(-1)?.[0]).toBe(0.0055);
  });
  it("잘못된 CSV와 대역폭에 맞지 않는 설정", () => {
    const s = read("soda-pair");
    for (const x of [
      s.replace(",A,", ",C,"),
      s.replace(",B,", ",A,").replaceAll(",B,", ",A,"),
      s.replace(",A,0.0", ",A,1.7"),
      s.slice(0, 80),
      "t_s,channel,out_V\n0,A,0\n0,A,0",
      s + "-1,B,0\n",
      s.replace(",A,0.0", ",A,NaN"),
      " ".repeat(1024 * 1024 + 1),
    ])
      expect(() => decode(x)).toThrow();
    for (const p of [{ ra: -1 }, { ca: 1001 }, { end: 2000 }, { gap: 2 }]) {
      expect(() => decode(s, { ...sampling, ...p })).toThrow();
    }
    const r = decode(s).a;
    expect(() => errorBound(r, { ...budget, aperture: 11 })).toThrow();
    expect(() => errorBound({ ...r, spread: 0.2 })).toThrow();
    expect(() => errorBound(r, { ...budget, curvature: NaN })).toThrow();
  });
});
describe("조립도와 감지선의 위치", () => {
  it("두 표면의 방울과 18개 고체", () => {
    for (const k of kinds) {
      const raw = readFileSync(new URL("../../web/public/optics/stagger-" + k + ".glb", import.meta.url));
      expect(raw.toString("ascii", 0, 4)).toBe("glTF");
      const g = JSON.parse(raw.toString("utf8", 20, 20 + raw.readUInt32LE(12)));
      expect(g.meshes).toHaveLength(19);
      for (const [x, y, z] of traces[k].stencil) {
        expect(x).toBeLessThan(0);
        expect(y * y + z * z).toBeCloseTo(1, 5);
      }
    }
    const parts = read("parts")
      .trim()
      .split("\n")
      .slice(1)
      .map((s) => s.split(","));
    expect(parts).toHaveLength(18);
    const windows = parts.filter((p) => p[1] === "shield").map((p) => p.slice(2, 4).map(Number));
    expect(windows).toEqual(
      expect.arrayContaining([
        [-55, -10],
        [-55, 0],
        [0, 55],
        [10, 55],
      ]),
    );
    expect(design.pack.pairs).toBe(153);
    expect(design.pack.parts["wire-1"]).toBe("channelB");
    expect(design.shift({ ...start, stage: "tube", lift: 5 }, "bead", "drop")).toEqual([7, 5, 0]);
    expect(design.visibility({ ...start, stage: "pair" }, "tube1", "tube")).toBe(false);
    expect(design.visibility({ ...start, stage: "whole" }, "tube1", "tube")).toBe(true);
  });
});
