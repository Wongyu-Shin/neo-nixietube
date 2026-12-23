import stress from "../../comb-gas-stress.json";
import imbalance from "../../comb-gas-balance.json";
import { measured, type Beam } from "../model";

export const conditions: Record<string, string> = {
  base: "기준 설계",
  tight: "열선을 판 쪽으로 0.1 mm",
  high: "열선을 창 쪽으로 0.1 mm",
  left: "열선만 왼쪽으로 0.1 mm",
  right: "열선만 오른쪽으로 0.1 mm",
  side: "가림판 칸막이만 오른쪽으로 0.1 mm",
  "read-low": "표시 전압 23.84 V",
  "read-high": "표시 전압 23.98 V",
  b11: "창과 금속의 차이 0.1 eV",
  b15: "창과 금속의 차이 0.5 eV",
  b19: "창과 금속의 차이 0.9 eV",
  cpd27: "금속과 열선의 차이 2.7 eV",
  cpd30: "금속과 열선의 차이 3.0 eV",
  cpd34: "금속과 열선의 차이 3.4 eV",
  cpd37: "금속과 열선의 차이 3.7 eV",
  adj27: "2.7 eV에 맞춰 G와 쉬는 행을 3.3 V로",
  adj37: "3.7 eV에 맞춰 G와 쉬는 행을 4.3 V로",
  "guard-low": "G와 쉬는 행 3.6 V",
  "guard-high": "G와 쉬는 행 4.0 V",
  nomix: "G와 쉬는 행 0 V",
  stop: "전자 추적 시간 두 배",
  angular: "충돌 후 방향을 등방성으로",
  lower: "표시 전압 22.92 V",
  upper: "24.92 V에 510 µA",
  ...Object.fromEntries([8, 10, 14, 16].map((n) => ["p" + n, n + " Torr의 입자 밀도"])),
  ...Object.fromEntries([300, 600, 800, 1200, 1400].map((n) => ["i" + n, "열선에서 " + n + " µA 방출"])),
};
export function altered(d: number, key: string) {
  const r = stress.index.find((v) => v.key === "stress-" + key + "-" + d);
  if (!r) throw Error("unknown alternative " + key + " / " + d);
  return r;
}
export function paired(d: number, mev: number) {
  const r = imbalance.index.find((v) => v.meV === mev && v.d === d);
  if (!r) throw Error("no emission profiles");
  return r;
}
export function passes(r: Beam) {
  return measured({ ...r, covered: r.coverage });
}
export function gap(drive: number, loss: number) {
  const potential = drive - loss;
  // NIST atomic levels relative to the ground state.
  return { potential, visible: potential - 18.3816, ion: potential - 21.56454 };
}
