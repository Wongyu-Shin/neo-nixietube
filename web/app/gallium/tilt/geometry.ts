import bench from "./bench.json";
export const stages = { whole: "전체 광로", cell: "프리즘", stack: "액정 분해", ips: "아래 빗살", cal: "위 교정판" };
export type Stage = keyof typeof stages;
export type View = {
  stage: Stage;
  angle: number;
  reset: number;
  split: number;
  gap: number;
  bank: number;
  beam: "A" | "B" | "AB" | "none";
};
export const initial: View = { stage: "whole", angle: 0, reset: 0, split: 1.6, gap: 100, bank: 0, beam: "AB" };
export const bank = (key: string) => (Number(key.slice(3)) + 9) % 18;
export const details = {
  whole:
    "왼쪽의 두 광원에서 출발해 프리즘 윗면에서 반사된 빛이 오른쪽 두 카메라로 갑니다. 주황색이 A, 노란색이 B입니다. 선은 중심 광로를 알아보기 위해 굵게 그렸습니다.",
  cell: "프리즘 윗면에 광학 결합층, 아래 유리, 액정, 시료 유리와 교정판이 차례로 놓입니다. 축은 교정판을 움직이는 연결부입니다.",
  stack:
    "아래쪽 투명 도체 두 빗과 위쪽 교정 전극 사이에 액정과 시료 유리가 들어갑니다. 분해 간격을 0으로 놓아야 설계한 틈을 볼 수 있습니다.",
  ips: "가로로 전기장을 만드는 이웃 빗살입니다. 주황과 청록은 각각 +2.5 V와 −2.5 V를 뜻합니다. 같은 색끼리의 간격은 0.20 mm입니다.",
  cal: "실제 유리에서 전하를 만들기 전에 올려둘 교정판입니다. 빛나는 다섯 줄은 같은 전압을 받도록 한 조로 묶습니다. 배선은 모형 밖에 있습니다.",
};
export const show = (v: View, level: number) => {
  if (v.stage === "cell") return level <= 9 || level === 15;
  if (v.stage === "stack") return level >= -2 && level <= 8;
  if (v.stage === "ips") return level === 1;
  if (v.stage === "cal") return level === 6;
  return v.beam === "AB" || v.beam === "none" || level < 10 || level >= 14 || level % 2 === (v.beam === "A" ? 0 : 1);
};
export const offset = (v: View, level: number) =>
  (v.stage === "stack" ? level * v.split : 0) + (level >= 6 && level <= 9 ? (v.gap - 100) / 1000 : 0);
export const beams = bench.map((b) => {
  const a = (b.outer * Math.PI) / 180;
  const origin = [b.entry[0] - 137 * Math.sin(a), b.entry[1] - 137 * Math.cos(a)];
  return [origin, b.entry, [0, 0.1651], b.exit, b.lens, b.sensor];
});
