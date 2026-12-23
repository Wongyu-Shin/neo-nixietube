import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  analyse,
  limits,
  model,
  density,
  initial,
  parse,
  template,
  heading,
  type Kind,
  type Program,
} from "../../web/app/gallium/core/charge";
import { convert, timing, readCapture, rawHeader } from "../../web/app/gallium/core/capture";
import { unpack, field, readPoint, type Key, type Layer } from "../../web/app/gallium/core/cut";
import fields from "../../web/app/gallium/core/fields.json";
import { frames, measure, confirmFile } from "../../web/app/gallium/core/frames";
import { design, initial as base } from "../../web/app/gallium/core/object";
import { certify, work, sag, clamp } from "../../web/app/gallium/core/budget";
import travel from "../../web/app/gallium/core/travel.json";
import pulse from "../../web/app/gallium/core/pulses.json";
import voltage from "../../web/app/gallium/core/response.json";
import amp from "../../web/app/gallium/core/amplifier.json";
import stability from "../../web/app/gallium/core/stability.json";
import budget from "../../web/app/gallium/core/energy.json";
import proof from "../../web/app/gallium/core/certificate.json";

const read = (s: string) =>
  readFileSync(new URL("../../web/public/lab/metal-core-" + s + ".csv", import.meta.url), "utf8");
const opt = (id: string) => readFileSync(new URL("../../web/public/optics/core-" + id, import.meta.url));
const width = (k: Kind) => travel[k].window[0].width;

describe("두 시점에서 서로 다른 부호를 요구하는 조건", () => {
  it("두 표면, 두 격자, 여섯 분포, 수명 여덟 가지의 독립 계산과 일치", () => {
    const rows = read("examples").trim().split(/\r?\n/).slice(1);
    expect(rows).toHaveLength(192);
    for (const line of rows) {
      const [name, h, program, life, ...cols] = line.split(",");
      const k = name as Kind;
      const d = density({ ...initial, program: program as Program });
      const t = model(
        k,
        h === "0.225" ? "nominal" : "refined",
        d,
        0,
        life === "infinite" ? null : +life,
        width(k),
      );
      const r = analyse(t.reading);
      [t.mid.q, t.late.q, t.mid.c, t.mid.r, t.late.c, r.x.low, r.x.high, r.y.low, r.y.high].forEach((v, i) =>
        expect(v).toBeCloseTo(+cols[i], 8),
      );
      expect(r.mixed).toBe(cols[9] === "True");
    }
  });
  it("전하 보존, 궤적, 판독표의 양의 영점", () => {
    for (const k of ["soda", "af"] as const)
      for (const program of ["pair", "uniform"] as const) {
        const d = model(k, "nominal", density({ ...initial, program }), 0, null, width(k));
        const a = analyse(d.reading);
        expect(a.mixed).toBe(program === "pair");
        for (const [pos, v] of [
          [37, d.mid],
          [60, d.late],
        ] as const) {
          expect(v.sum + v.q).toBeCloseTo(0, 10);
          expect(v.c).toBeCloseTo(pulse[k][program][pos][0], 8);
          expect(v.r).toBeCloseTo(pulse[k][program][pos][2], 8);
        }
        const rec = parse(template(d.reading));
        expect(rec.end).toBeCloseTo(d.late.c, 8);
        expect(rec.lateR).toBeCloseTo(d.late.r, 8);
      }
    const src = heading + "\n-30,1,2\n7,0.311,-0.557\n30,-0.623,0\n";
    expect(analyse(parse("\uFEFF" + src.replaceAll("\n", "\r\n"))).mixed).toBe(true);
    expect(analyse(parse(src), { ...limits, noise: 2 }).mixed).toBe(false);
    expect(analyse(parse(src), { ...limits, wall: 1 }).outside).toBe(true);
    expect(analyse({ ...parse(src), lateR: 1e6 }).outside).toBe(true);
    for (const t of [
      src.repeat(321),
      src.replace("0.311", ""),
      src.replace("0.311", "1.0e9999"),
      src.replace("7,", "6,"),
      src.replace("-0.557", "=1+1"),
      src.replace("30,", "30,0,"),
      src + "3",
    ])
      expect(() => parse(t)).toThrow();
  });
  it("방울 전하 하나가 움직일 때 벽 전하의 증거를 만들지 않는다", () => {
    for (const k of ["soda", "af"] as const)
      for (const gr of ["nominal", "refined"] as const)
        for (const q of [-40, 0, 40]) {
          const a = model(k, gr, Array(60).fill(0), q, null, width(k));
          expect(analyse(a.reading, { ...limits, noise: 0 }).mixed).toBe(false);
          expect(a.mid.sum).toBe(0);
        }
    expect(() => density({ ...initial, cut: 30 })).toThrow();
    expect(() => model("soda", "nominal", [], 0, 0, 3)).toThrow();
    expect(() => analyse({ c: 1, r: 0, end: NaN, lateR: 0 })).toThrow();
    expect(() => analyse({ c: 1, r: 0, end: 0, lateR: 0 }, { ...limits, upper: 0.1 })).toThrow();
  });
});
describe("기록한 두 전압과 전하 단위", () => {
  it("출력 전압 부호, 시각 및 별도 기준 보정", () => {
    for (const name of ["pair", "uniform"] as const) {
      const series = voltage.filter((d) => d.pattern === name);
      const raw = read("raw-" + name);
      const res = convert(raw);
      for (const [p, i] of [
        ["mid", 37],
        ["end", 60],
      ] as const) {
        expect(res.a[p]).toBeCloseTo(series[i].C_read, 6);
        expect(res.b[p]).toBeCloseTo(series[i].R_read, 6);
        expect(series[i].C_raw).toBeCloseTo(-47 * series[i].C_out_V, 8);
      }
      const shifted = raw
        .trim()
        .split("\n")
        .map((line, i) => {
          if (!i) return line;
          const [t, ch, v] = line.split(",");
          return [t, ch, Number(v) + (ch === "C" ? 0.001 : -0.002)].join(",");
        })
        .join("\n");
      const other = convert(shifted, timing, { cf: 94, r: 0.5 });
      expect(other.a.mid).toBeCloseTo(res.a.mid, 9);
      expect(other.b.end).toBeCloseTo(2 * res.b.end, 9);
    }
  });
  it("오입력, 포화, 앞뒤 기록 누락, 시간 순서와 긴 공백", () => {
    const file = read("raw-pair");
    for (const s of [
      "",
      file.replace("C,0.0", "X,0.0"),
      file.replace("C,0.0", "C,1.251"),
      file.replace("C,0.0", "C,Inf"),
      rawHeader + "\n0,C,0\n0,C,1",
      rawHeader + "\n0,C,0\n-1,R,0",
      "0".repeat(1048577),
    ])
      expect(() => readCapture(s)).toThrow();
    for (const p of [{ end: 800 }, { mid: 620 }, { maxGap: 1 }, { r: 0 }, { cf: 0 }])
      expect(() => convert(file, { ...timing, ...p })).toThrow();
    expect(() => convert(file.replace(/^-.*$/gm, "").replace(/\n+/g, "\n"))).toThrow();
    expect(() => convert(file.replace(/^[^\n]*,R,[^\n]*\n/gm, ""))).toThrow();
  });
  it("표본화 한계와 교정의 영향", () => {
    expect(amp).toHaveLength(400);
    expect(stability).toHaveLength(600);
    for (const c of [...amp, ...stability]) {
      expect(c.clipped).toBe(c.vpeak > 1.25);
      expect(c.clipped).toBe(c.C7 === null && c.R7 === null && c.C30 === null);
    }
    const q = stability.filter(
      (r) => r.speed === 100 && r.pattern === "pair" && r.clock_ms === 0 && r.tol === 0.001,
    );
    expect(q.find((r) => r.pA === 2)!.C30).toBeCloseTo(1.20282, 5);
    expect(q.find((r) => r.pA === 0.002)!.R7).toBeCloseTo(0.02031, 5);
  });
});
describe("작은 방울의 형상과 에너지", () => {
  it("모든 거리에서 전기장 공급량과 가격을 직접 대조", () => {
    for (const k of ["soda", "af"] as const)
      for (const mode of ["nominal", "empty"] as const) {
        const a = budget[k][mode];
        for (const angle of [0, a.angle, 90])
          for (const step of [1, 2, 5, 10, 20, 60]) {
            const r = work(k, mode, 30, angle, step, 0);
            expect(r.total).toBeCloseTo(r.field[60], 5);
            expect(r.lower).toBeLessThan(r.total);
            expect(r.part).toBeCloseTo(Math.max(...r.field.slice(step).map((u, i) => u - r.field[i])), 5);
            expect(110 * r.speed ** 2).toBeCloseTo(Math.max(0, r.part - r.local), 5);
            expect(110 * r.initial ** 2).toBeCloseTo(Math.max(...r.field.map((v, i) => v - r.supply[i])), 5);
          }
      }
    const r = work("soda", "nominal", 30, budget.soda.nominal.angle, 5, 0);
    expect(r.initial).toBe(0);
    expect(r.speed).toBeCloseTo(36.7, 1);
    expect(() => work("af", "nominal", 1, 90, 3, 0)).toThrow();
  });
  it("정수 부등식과 초기속도 임계값", () => {
    const s = certify(133.24, 90, 0);
    expect(s.field).toBeCloseTo(proof.lower, 4);
    expect(s.deficit / 1e6).toBeCloseTo(2.564, 3);
    expect(certify(133.24, 90, 153).deficit).toBe(0);
    expect(certify(133.24, 90, 152).deficit).toBeGreaterThan(0);
    expect(certify(s.maxDensity, 90, 0).field).toBeCloseTo(proof.gravity, 5);
    expect(() => certify(0, 91, 0)).toThrow();
  });
  it("처짐, 열팽창과 장력", () => {
    expect(sag(0, 0, 0).sag).toBeCloseTo(0.294175, 6);
    expect(sag(1e-10, 0, 0).sag).toBeCloseTo(sag(0, 0, 0).untensioned, 8);
    const t = clamp(0.3, 5, 10, 1);
    expect(t.force).toBeCloseTo(0.29438, 4);
    expect(clamp(0.3, 5, 10, null).force).toBe(0);
    expect(sag(0.3, 0.02, 0.04).inside).toBeGreaterThan(0.069);
    expect(sag(0, 0.02, 0.04).inside).toBeLessThan(0);
    expect(sag(0.6, 0.01, 0.15).bore).toBeLessThan(0);
  });
  it("조립도와 양쪽 표면의 닫힌 모형", () => {
    for (const k of ["af", "soda"]) {
      const file = opt(k + ".glb");
      expect(file.toString("ascii", 0, 4)).toBe("glTF");
      const manifest = JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
      expect(manifest.meshes).toHaveLength(19);
    }
    expect(design.pack.pairs).toBe(153);
    expect(design.visibility(base, "cell", "window")).toBe(false);
    expect(design.visibility({ ...base, stage: "whole" }, "cell", "window")).toBe(true);
    expect(design.shift({ ...base, stage: "tube", lift: 4 }, "bead", "drop")).toEqual([7, 4, 0]);
  });
  it("시연 자료의 눈금과 좌표 오차", async () => {
    const a = measure(frames[0], 4),
      b = measure(frames[3], 4);
    expect(a.dx).toBe(71);
    expect(b.dy).toBe(104);
    expect(b.lo - a.hi).toBeCloseTo(1.16, 2);
    expect(b.hi - a.lo).toBeCloseTo(1.98, 2);
    expect(() => measure(frames[1], 50)).toThrow();
    await expect(confirmFile(new Blob(["bad"]))).rejects.toThrow();
  });
  it("9개 단면의 표면 번호와 전위 눈금", () => {
    const ids = Object.keys(fields) as Key[];
    expect(ids).toHaveLength(9);
    for (const key of ids) {
      const z = fields[key],
        bytes = Uint8Array.from(opt(z.file.slice(5)));
      const map = unpack(key, bytes.buffer);
      const metal = map.tag.indexOf(4);
      if (!key.endsWith("mid")) expect(metal).toBeGreaterThanOrEqual(0);
      for (const [i, k] of z.layers.entries()) {
        const part = field(map, k as Layer);
        if (metal >= 0)
          expect(Math.abs(part[metal] - (z.fields as Record<string, { drop: number }>)[k].drop)).toBeLessThan(
            z.scale[i] / 32000,
          );
        expect(readPoint(map, k as Layer, 0).ex).toBeNull();
      }
      expect(() => readPoint(map, "pair", map.n)).toThrow();
      if (!key.startsWith("window")) expect(() => field(map, "combined")).toThrow();
      bytes[9] = 13;
      expect(() => unpack(key, bytes.buffer)).toThrow();
    }
    expect(() => unpack("window7", new ArrayBuffer(3))).toThrow();
  });
});
