import type { Kind } from "../core/charge";
import pack from "./pack.json";
import trace from "./traces.json";
export const cases = {
  pair: "앞쪽 + 뒤쪽 −",
  flat: "한 부호만",
  rails: "두 관이 반대",
  miss: "숨은 네 구간",
};
export type Example = keyof typeof cases;
export const stages = {
  map: "남은 전하",
  pair: "두 전극",
  all: "전체 궤적",
  tube: "접촉면",
  whole: "조립",
  open: "분해",
};
export type Stage = keyof typeof stages;
export type State = {
  mode: Example;
  kind: Kind;
  angle: number;
  pos: number;
  stage: Stage;
  wet: boolean;
  lift: number;
  reset: number;
};
export const start: State = {
  mode: "pair",
  kind: "soda",
  angle: 2,
  pos: 7,
  stage: "map",
  wet: true,
  lift: 0,
  reset: 0,
};

export function example(kind: Kind, mode: Example) {
  const signs = trace[kind].blind[0].levels;
  return [1, -1].map((sign) =>
    Array.from({ length: 60 }, (_, n) => {
      if (mode === "rails") return sign;
      if (mode === "flat") return 1;
      if (n < 21 || n >= 41) return 0;
      return mode === "pair" ? (n < 31 ? 1 : -1) : signs[Math.floor((n - 21) / 5)];
    }),
  );
}
export const design = {
  pack,
  label: "움직이는 은빛 방울과 두 전극, 관 바깥에 남은 가상 전하의 3D 모형",
  visibility: (s: State, _key: string, g: string) => {
    if (s.stage === "open" || s.stage === "whole") return true;
    if (s.stage === "pair") return ["channelA", "channelB", "shield"].includes(g);
    return ["channelA", "channelB", "shield", "drop", "tube"].includes(g);
  },
  shift: (s: State, _key: string, g: string) => {
    const top = ["window", "tube", "drop"].includes(g);
    const z = s.stage === "open" ? (top ? 29 : ["base", "foot"].includes(g) ? 0 : 7) : 0;
    return [g === "drop" ? s.pos : 0, z + (g === "drop" && s.stage === "tube" ? s.lift : 0), 0];
  },
};
