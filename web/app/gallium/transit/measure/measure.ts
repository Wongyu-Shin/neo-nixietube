import { crossings, locate, type Pose, type Calibration, type Technique } from "./pixels";
import trial from "../../transit.json";

export type Raw = { ms: number; top: number; bottom: number };
export type Data = { rows: Pose[]; edges?: Raw[] };
export type Marks = ReturnType<typeof crossings>;
export const techniques = { snell: "유리와 오일의 굴절", front: "앞면 자의 눈금", bare: "전부 공기로 계산" };
export const models = [
  { label: "표면 고정", free: false },
  { label: "표면 자유", free: true },
].map((o) => {
  const values = trial.trials.filter((r) => r.slip === o.free && /^(inner|outer|standard|ref)-/.test(r.key));
  return {
    ...o,
    low: Math.min(...values.map((r) => r.ratio)),
    high: Math.max(...values.map((r) => r.ratio)),
    ref: values.find((r) => r.key.startsWith("ref"))!,
  };
});
export const cause = (e: unknown) => (e instanceof Error ? e.message : "입력을 확인하세요.");
export function compare(rows: Pose[], um: number, ms: number) {
  try {
    if (!Number.isFinite(um) || !Number.isFinite(ms) || um < 0 || ms < 0) throw Error("오차는 0 이상의 수여야 합니다.");
    let peak = 0;
    for (let i = 0; i < rows.length; i++) {
      const p = rows[i];
      if (p.mid < 0 || p.mid > 9 || !Number.isFinite(p.mid))
        throw Error("중간 높이는 용기 내부 0~9 mm 안에 있어야 합니다.");
      if (p.mid < peak - 0.09)
        throw Error("중간 높이가 0.09 mm 넘게 되돌아갑니다. 반사상 또는 역방향 움직임을 확인하세요.");
      peak = Math.max(peak, p.mid);
    }
    const g = crossings(rows, um / 1e3, ms);
    const candidates = models.filter((m) => g.min <= m.high && g.max >= m.low);
    return { g, candidates, error: "" };
  } catch (e) {
    return { g: null, candidates: [], error: cause(e) };
  }
}

export function extract(edges: Raw[], c: Calibration, m: Technique = "snell") {
  const rows = edges.map((e, i) => {
    const a = locate(e, c, m);
    if (
      !Number.isFinite(a.mid) ||
      !Number.isFinite(e.ms) ||
      e.ms < 0 ||
      e.top < 0 ||
      a.tall < 2.9 ||
      a.tall > 5.1 ||
      a.upper < -0.3 ||
      a.lower > 9.3
    )
      throw Error(i + 1 + "번째 위치가 용기나 방울의 치수와 맞지 않습니다. 보정값을 확인하세요.");
    return { ms: e.ms, mid: a.mid };
  });
  return { rows, edges };
}

const number = (s: string) => {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) || !Number.isFinite(Number(s)))
    throw Error("빈칸 없이 숫자를 입력하세요.");
  return Number(s);
};
export function readMotion(csv: string, c: Calibration): Data {
  if (csv.length > 2000000) throw Error("CSV는 200만 자 이내로 선택하세요.");
  const records = csv
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (records.length < 4 || records.length > 8001) throw Error("헤더를 포함해 4~8,001줄을 선택하세요.");
  const head = records[0]
    .toLowerCase()
    .split(/[,\t]/)
    .map((v) => v.trim());
  if (new Set(head).size !== head.length || !head.includes("ms")) throw Error("ms 열과 중복 없는 헤더가 필요합니다.");
  const raw = head.includes("top") && head.includes("bottom");
  if (!raw && !head.includes("mid")) throw Error("헤더는 ms,mid 또는 ms,top,bottom입니다.");
  const samples = records.slice(1).map((r, i) => {
    const cols = r.split(/[,\t]/).map((v) => v.trim());
    if (cols.length !== head.length) throw Error(i + 2 + "행의 열 수가 맞지 않습니다.");
    const get = (k: string) => number(cols[head.indexOf(k)]);
    return { ms: get("ms"), mid: raw ? 0 : get("mid"), top: raw ? get("top") : 0, bottom: raw ? get("bottom") : 0 };
  });
  return raw ? extract(samples, c) : { rows: samples.map(({ ms, mid }) => ({ ms, mid })) };
}

export const storeTable = (rows: Pose[], raw?: Raw[]) =>
  [
    raw ? "ms,mid,top,bottom" : "ms,mid",
    ...rows.map((p, i) =>
      [p.ms, p.mid, ...(raw ? [raw[i].top, raw[i].bottom] : [])].map((n) => +n.toFixed(7)).join(","),
    ),
  ].join("\n") + "\n";
export function saveLocal(name: string, text: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
