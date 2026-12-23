import pack from "../head-pack.json";
export type Key = keyof typeof pack;
export const fronts = { cell: "유리와 기체실", reference: "금속 교정판" };
export const stages = {
  whole: "분해",
  section: "절반 단면",
  detail: "통기구 단면",
  electrodes: "기판",
  air: "공기 통로",
};
export type Stage = keyof typeof stages;
export type View = { stage: Stage; reset: number; split: number; angle: number; gap: number };
export const initial: View = { stage: "whole", reset: 0, split: 10, angle: 0, gap: 65 };
export const side = (stage: Stage) => stage === "section" || stage === "detail";
export const order = (key: Key) => pack[key].order as Record<string, (string | number)[]>;
export function show(v: View, group: string, level: number) {
  if (v.stage === "electrodes") return level === 3 || level === 4;
  if (v.stage === "air") return ["air", "vent", "gas"].includes(group);
  return !["air", "vent", "gas"].includes(group);
}
export function offset(v: View, name: string, level: number) {
  const split = v.stage === "section" || v.stage === "whole" ? v.split : 0;
  const layer = name === "window" ? -1.35 : name === "land" || name === "drive" || name === "detect" ? 4 : level;
  const travel = level < 0 ? (v.gap - 65) / 1000 : 0;
  return layer * split - travel;
}
export const details: Record<Stage, string> = {
  whole:
    "왼쪽은 바꿔 끼우는 시료입니다. 가운데 연속막과 보강판이 함께 움직이고, 오른쪽 기판은 고정합니다. 분해할 때는 부품 사이를 벌려 보여 줍니다.",
  section: "중심축을 지나는 평면에서 잘랐습니다. 왼쪽의 기체실과 오른쪽 배기구는 서로 통하지 않습니다.",
  electrodes:
    "중앙의 둥근 전극은 신호를 읽고 바로 바깥 고리는 시험용 힘을 가합니다. 작은 구멍 12개와 큰 구멍 8개가 공기를 내보냅니다. 외곽 구멍 4개는 장착용입니다.",
  detail:
    "중심에서 5 mm 떨어진 위치입니다. 금색 두 줄 사이로 지름 0.55 mm의 구멍이 관통합니다. 앞쪽 시료만 옮기면 보강판과 전극 사이의 설계 간격은 유지됩니다.",
  air: "주황색은 유리 뒤 밀폐 기체, 청록색은 막 뒤의 공기와 배기구, 파란색은 앞쪽 틈입니다. 금속 교정판에는 밀폐 기체가 없습니다.",
};
