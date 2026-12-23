export const views = { whole: "조립", open: "분해", tube: "방울 접촉부", beam: "가림판", single: "방울만" };
export type Stage = keyof typeof views;
export type State = {
  stage: Stage;
  pos: number;
  gap: number;
  angle: number;
  blade: boolean;
  reset: number;
  wet: boolean;
  lift: number;
};
export const initial: State = {
  stage: "whole",
  pos: 0,
  gap: 22,
  angle: 1,
  blade: true,
  reset: 0,
  wet: true,
  lift: 2.2,
};
export const text = {
  whole: "어두운 유리 상자 안에 가운데 방울이 있습니다. 유리 밑의 둥근 두 발이 좌우로 기울일 때 받침점이 됩니다.",
  open: "유리 상자와 윗덮개를 떼어 뒤쪽 광원을 드러냅니다. 분해 거리를 0으로 줄이면 조립 위치로 돌아옵니다.",
  tube: "방울을 들어 올린 분해 모습입니다. 분리 높이를 0으로 내리면 관과 맞닿습니다. 옆에서 보면 두 관의 위치를, 아래에서는 닿는 두 면을 볼 수 있습니다.",
  beam: "푸른색·주황색·청록색 면 앞의 세로 칸막이가 이웃 색을 가립니다. 가로 경사판은 아래 지지선으로 가는 빛을 막습니다.",
  single: "접촉부까지 닫힌 방울 표면입니다. 아래에서 보면 폭과 길이가 다른 두 자국이 보입니다.",
};
export function visibility(state: State, id: string, group: string) {
  if (!state.blade && (group === "guard" || group === "blade")) return false;
  if (state.stage === "single") return group === "drop";
  if (state.stage === "tube") return ["drop", "tube", "core"].includes(group);
  if (state.stage === "beam")
    return ["black", "guard", "blade", "fin", "sky", "jade", "amber"].includes(group) && id !== "lensHood";
  return true;
}
export function shift(state: State, key: string, group: string) {
  const gap = state.stage === "open" ? state.gap : 0;
  const up = ["drop", "tube", "core", "window"].includes(group);
  const rear = ["lensHood", "lid"].includes(key);
  return [
    group === "drop" ? state.pos : 0,
    group === "drop" && state.stage === "tube" ? state.lift : up ? gap : rear ? gap * 1.75 : 0,
    up ? gap * 0.6 : rear ? -gap : 0,
  ];
}
