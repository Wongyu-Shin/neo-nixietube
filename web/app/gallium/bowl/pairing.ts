import camera from "./camera.json";

export const fields = "relative_ms,reference_px,loaded_px";
export const modes = ["last", "drift", "phase", "curve", "both", "mix"] as const;
export type Mode = (typeof modes)[number];
export const names: Record<Mode, string> = {
  last: "마지막 한 장",
  drift: "위치·기울기 제거",
  phase: "시각까지 제거",
  curve: "곡률까지 제거",
  both: "네 가지 제거",
  mix: "오차 분산 최소",
};
export const examples = {
  ref: "10% · 같은 조건",
  null: "0% · 같은 조건",
  one: "1% · 같은 조건",
  phase: "0% · 0.25 ms 늦게 촬영",
  slow: "10% · 0.25 ms 늦게 촬영",
  trigger: "10% · 1 ms 늦게 연결",
  launch: "0% · 출발각 +0.5°",
  pre: "0% · 초기 변형 +0.01",
  contact: "0% · 강성 +2%",
  lag: "0% · 이완율 +2%",
};
const num = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
export function cameraAt(t: number) {
  const row = camera.results.find((x) => x.at === t);
  if (!row) throw Error("계산한 연결 시각을 선택하세요.");
  return row;
}
export type Series = { a: number[]; b: number[] };
export function parse(text: string): Series {
  if (text.length > 16000) throw Error("13쌍의 위치만 남겨 주세요. 16,000자까지 읽습니다.");
  const parts = text.trim().split(/\r\n?|\n/);
  if (parts[0].replace(/\s/g, "") !== fields) throw Error("맨 위 열 이름을 예제와 똑같이 적으세요.");
  if (parts.length !== 14) throw Error("머리글 다음에 위치 13쌍을 시간 순서로 넣어 주세요.");
  const a: number[] = [],
    b: number[] = [];
  for (let i = 0; i < 13; i++) {
    const tokens = parts[i + 1].split(",").map((x) => x.trim());
    if (tokens.length !== 3 || tokens.some((v) => !num.test(v) || !Number.isFinite(Number(v))))
      throw Error(i + 2 + "행에 숫자 세 개를 쉼표로 나누어 적으세요.");
    const [t, x, y] = tokens.map(Number);
    if (t !== camera.offsets[i])
      throw Error(i + 2 + "행은 연결 시점에서 " + camera.offsets[i] + " ms입니다.");
    if (Math.max(Math.abs(x), Math.abs(y)) > 1e6)
      throw Error(i + 2 + "행에서 호 길이의 값과 단위를 확인하세요.");
    a.push(x);
    b.push(y);
  }
  return { a, b };
}
export function print(q: Series) {
  return (
    [fields, ...camera.offsets.map((t, i) => [t, q.a[i].toFixed(9), q.b[i].toFixed(9)].join(","))].join(
      "\n",
    ) + "\n"
  );
}
export function example(at: number, change: keyof typeof examples) {
  const row = cameraAt(at);
  const rec = camera.cases.find((r) => r.change === change && r.at === at);
  if (!rec) throw Error("예제의 시각을 확인하세요.");
  return print({ a: row.open, b: rec.diff.map((v, i) => v + row.open[i]) });
}
export function inspect(at: number, paired: Series) {
  const row = cameraAt(at);
  const { a, b } = paired;
  if (a.length !== 13 || b.length !== 13 || [...a, ...b].some((v) => !Number.isFinite(v)))
    throw Error("위치 13쌍이 필요합니다.");
  const diff = a.map((x, i) => b[i] - x);
  const dot = (v: number[], w: number[]) => v.reduce((sum, x, i) => sum + x * w[i], 0);
  const first = diff.slice(0, 7);
  const baseline = Math.sqrt(dot(first, first) / 7);
  const results = row.filters.map((c) => {
    const eta = dot(c.wt, diff);
    const fit = row.sensitivity.map((p) => p * eta);
    const resid = diff.map((d, i) => d - fit[i]);
    return {
      eta,
      mode: c.mode as Mode,
      fit,
      contrib: c.wt.map((w, i) => w * diff[i]),
      rms: Math.sqrt(dot(resid, resid) / 13),
      weight: c.wt,
      budget: c.budget,
    };
  });
  return { diff, baseline, results };
}
