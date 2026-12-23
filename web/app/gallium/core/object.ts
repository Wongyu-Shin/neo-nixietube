import pack from "./pack.json";
export const views = {
  pickup: "속 전극",
  tube: "유리 바깥",
  whole: "조립",
  open: "분해",
  exit: "선 고정",
  single: "닿은 자국",
};
export type Stage = keyof typeof views;
export type Pose = {
  stage: Stage;
  pos: number;
  angle: number;
  reset: number;
  lift: number;
  gap: number;
  wet: boolean;
};
export const initial: Pose = { stage: "pickup", pos: 7, angle: 1, reset: 0, lift: 0, gap: 26, wet: true };
const details = {
  pickup:
    "유리를 숨겼습니다. 주황색 오른쪽 관이 시작되는 곳에서 가는 금색 선이 안으로 이어집니다. 방울과 선 사이에는 실제로 유리관이 있습니다.",
  tube: "방울은 유리관 겉면에 걸치고 전극은 속을 지납니다. 방울을 들어 올리고 아래쪽에서 보면 구릿빛 접촉면이 두 군데 보입니다.",
  whole:
    "누설과 외부 간섭을 줄이기 위한 계측 셀입니다. 양 끝에서 유리관 속으로 선과 관이 들어갑니다. 외부 접지 막은 투명하게 가정했습니다.",
  open: "밀폐된 유리 상자와 두 레일, 전극과 절연 지지대, 아래쪽 받침이 보입니다. 분해도를 위해 세 층을 위로 벌렸습니다.",
  exit: "청록색 지지대가 바깥 황동관을 잡고, 상아색 지지대가 가는 선을 잡습니다. 가운데 빈 곳에서 두 금속이 닿으면 판독할 수 없습니다.",
  single:
    "아래 양쪽의 구릿빛 부분이 유리 표면과 닿는 곳입니다. 액체 안쪽까지 막힌 3차원 모양으로 내보냈습니다.",
};
export const design = {
  pack,
  label: "방울, 유리 레일과 세 전극이 있는 3D 계측 모형",
  visibility: ({ stage }: Pose, _key: string, g: string) => {
    if (stage === "single") return g === "drop";
    if (stage === "pickup" || stage === "tube")
      return ["left", "right", "wire", "drop"].includes(g) || (g === "tube" && stage === "tube");
    if (stage === "exit") return !["drop", "window", "base", "foot"].includes(g);
    return true;
  },
  shift: ({ stage, pos, gap, lift }: Pose, _key: string, g: string) => {
    const enclosure = ["window", "tube", "drop"].includes(g);
    const offset = stage === "open" ? gap : 0;
    const z = ["foot", "base"].includes(g) ? 0 : offset * (enclosure ? 1 : 0.25);
    return [
      g === "drop" ? pos : 0,
      z + (g === "drop" && stage === "tube" ? lift : 0),
      enclosure ? offset * 0.1 : 0,
    ];
  },
};
export { details };
