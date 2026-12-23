import { describe, it, expect } from "vitest";
import { geometry, requirements, native, classify, blankLimit } from "../../web/app/gallium/force/decision";
import { read, csv, template } from "../../web/app/gallium/force/gauge/records";
import { side, initial, order, show, offset } from "../../web/app/gallium/force/head/geometry";
import pack from "../../web/app/gallium/force/head-pack.json";
import grid from "../../web/app/gallium/force/head-grid.json";
import edge from "../../web/app/gallium/force/head-edge.json";

const lines = template.split("\n");
const change = (pos: number, s: string) => {
  const row = lines[1].split(",");
  row[pos] = s;
  return lines[0] + "\n" + row.join(",");
};
describe("외부 검출기", () => {
  it("기판의 위치, 움직이는 시료, 배기 공간을 구분한다", () => {
    for (const key of ["cell", "reference"] as const) {
      const parts = Object.entries(order(key));
      const home = { ...initial, split: 0, gap: 300 };
      expect(parts.filter(([, r]) => show(home, String(r[0]), Number(r[1])))).toHaveLength(pack[key].parts);
      for (const [name, [group, level]] of parts) {
        expect(offset(home, name, +level)).toBeCloseTo(+level < 0 ? -0.235 : 0, 10);
        expect(show({ ...home, stage: "air" }, String(group), +level)).toBe(
          ["vent", "air", "gas"].includes(String(group)),
        );
      }
    }
    expect(side("whole")).toBe(false);
    expect(side("detail")).toBe(true);
    expect(offset(initial, "land", 3)).toBe(offset(initial, "board", 4));
  });
  it("공차 상한과 1,440개 탐색에서 선택한 조합을 일치시킨다", () => {
    expect(geometry().ceiling).toBeCloseTo(7.8499163264, 8);
    expect(geometry(65, 300, 0).ceiling).toBeLessThan(geometry().ceiling);
    expect(geometry(65, 300, 100).ceiling).toBeGreaterThan(8);
    expect(() => geometry(55)).toThrow();
    for (const a of grid) {
      expect(a.accepted).toBe(443);
      expect(a.best).toHaveLength(29);
      for (const row of a.best) {
        expect(row.ok).toBe(1);
        expect(row.vmax).toBeLessThanOrEqual(3);
        expect(row.delay).toBeCloseTo(row.t_settle + 0.248, 9);
        for (const m of [0, 25, 50, 75, 100, 150, 200])
          expect(geometry(row.near, row.far, m).ceiling).toBeGreaterThan(1);
      }
    }
    const at = grid[1].best.find((r) => r.near === 65 && r.far === 300)!;
    for (const d of edge.examples) {
      const check = requirements(at.N, at.F, geometry().ceiling, at.delay, d.err, d.bg, d.spread);
      if (d.worst === null) expect(check.worst).toBeNull();
      else expect(check.worst).toBeCloseTo(d.worst, 8);
      expect(check.adverse).toBeCloseTo(d.need, 10);
      expect(check.central).toBeCloseTo(d.minimum, 10);
    }
  });
  it("힘에 공통인 감도 계수와 교차항, 부호가 바뀌는 구간을 처리한다", () => {
    for (const background of [0, 0.1, 1, 25])
      for (const force of [0, 0.1, 1, 12, 100])
        for (const phase of [-1, 0, 0.2, 1])
          for (const gain of [0.97, 1, 1.03])
            for (const e of [-0.004, 0, 0.004]) {
              const d = (force + phase * 2 * Math.sqrt(background * force)) * gain + e;
              const r = native({ d, err: 0.00400001, blank: background }, 0.03);
              expect(r.low).toBeLessThanOrEqual(force + 1e-7);
              expect(r.high).toBeGreaterThanOrEqual(force - 1e-7);
            }
    const { N, F, ratio } = read(template)[0];
    for (const k of [0.005, 1, 1000]) {
      const scale = (q: typeof N) => ({ d: q.d * k, err: q.err * k, blank: q.blank * k });
      expect(classify(scale(N), scale(F), 0.02, ratio).margin / k).toBeCloseTo(4582.969933, 4);
    }
    expect(() => native({ d: -2, err: 0.1, blank: 1 }, 0.01)).toThrow();
    expect(() => native(N, 1)).toThrow();
    expect(() => classify(N, F, 0.02, 0)).toThrow();
  });
  it("오차 한계를 양쪽에 적용해 달성 가능한 수명을 검증한다", () => {
    const e = 0.03,
      B = 0.0001,
      s = 0.02,
      K = geometry().ceiling;
    const N = 1.3744725882185294,
      F = 0.049574341290105337;
    const { worst } = requirements(N, F, K, 0.68, e, B, s);
    expect(worst).toBeCloseTo(6.65111, 4);
    const actual = (life: number) => {
      const y = N * Math.exp(-1.36 / life);
      const near = { d: (y - 2 * Math.sqrt(B * y)) * (1 - s) - e, err: e, blank: B };
      const far = { d: (F + 2 * Math.sqrt(B * F)) * (1 + s) + e, err: e, blank: B };
      return classify(near, far, s, K).exceeds;
    };
    expect(actual(worst! + 0.001)).toBe(true);
    expect(actual(worst! - 0.001)).toBe(false);
    expect(requirements(N, F, K, 0.68, e, 0.001, s).worst).toBeNull();
  });
  it("모르는 초기값, 부적절한 형상과 교정판으로 부호를 확정하지 않는다", () => {
    const [r, weak, unknown, plate] = read(template);
    expect(r.result?.exceeds).toBe(true);
    expect(weak.result?.exceeds).toBe(false);
    expect(unknown.result).toBeNull();
    expect(plate.result).toBeNull();
    expect(read(change(1, "dry"))[0].result).toBeNull();
    expect(r.target).toBeCloseTo(52.6097, 4);
    expect(blankLimit(r.N, r.F, 0.02, r.ratio)).toBe(r.target);
    const n = r.target!;
    expect(classify({ ...r.N, blank: n + 0.01 }, { ...r.F, blank: n + 0.01 }, 0.02, r.ratio).exceeds).toBe(false);
    for (const col of [17, 18, 19]) expect(read(change(col, "0"))[0].result).toBeNull();
    for (const col of [13, 14]) expect(read(change(col, ""))[0].result).toBeNull();
    expect(read(change(6, "433"))[0].result).toBeNull();
    expect(read(change(1, "contact"))[0].result?.exceeds).toBe(true);
    expect(csv(read(template))).toContain("금속 교정판");
  });
  it("파일 길이와 숫자, 포화, 중복, 부적절한 시간 범위를 검사한다", () => {
    for (const [col, value] of [
      [0, "=1+1"],
      [1, "raw"],
      [2, "200"],
      [3, "-1"],
      [4, "123"],
      [5, "555"],
      [6, "0"],
      [7, "1.1"],
      [8, "0"],
      [9, "16777215"],
      [10, "16777216"],
      [11, "0"],
      [12, ""],
      [13, "-1"],
      [14, "NaN"],
      [15, "99"],
      [16, "80"],
      [17, "2"],
      [19, "-"],
    ] as const)
      expect(() => read(change(col, value))).toThrow();
    for (const s of [
      template + "\n" + lines[1],
      template.replace(",", ";"),
      "x".repeat(65537),
      lines[0],
      "\n\n",
      template + ",",
    ])
      expect(() => read(s)).toThrow();
    expect(read("\uFEFF" + template.replaceAll("\n", "\r\n"))).toHaveLength(4);
  });
});
