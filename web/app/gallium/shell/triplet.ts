import data from "./three.json";
import fan from "./fan.json";
import bank from "./round.json";
import blind from "./blind.json";

export type Mode = "tight" | "regular" | "broad" | "any" | "drift";
export type Triple = [number, number, number];
export type Row = (typeof data.cases)[number];
const unit = (v: number[]) => ({ low: Math.min(...v), high: Math.max(...v) });
export const contrast = (a: Triple) => (a[0] + a[2]) / 2 - a[1];
export const three = (r: Row): Triple => [r.left, r.mid, r.right];
export function parse(text: string): Triple {
  const tok = text.trim().split(/[\s,]+/);
  if (
    tok.length !== 3 ||
    tok.some(
      (t) =>
        !t ||
        !/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(t) ||
        !(Number(t) >= 0 && Number(t) < 1e100),
    )
  )
    throw Error("왼쪽, 가운데, 오른쪽 순서로 0 이상의 숫자 세 개를 입력하세요.");
  return tok.map(Number) as Triple;
}
const selected = blind.filter((t) => t.mode === "set" && t.scale === 1);
const rounds = bank.cube.flatMap((foci) =>
  foci.flatMap((rows) =>
    bank.scales.flatMap((scale) => {
      const x = bank.x.indexOf(Math.round(370000 * scale) / 1000);
      const base = rows[bank.h.indexOf(42)];
      if (x < 0 || !base || !(base[x] > base[0])) throw Error("기준 구의 위치를 확인하세요.");
      return rows.map((r) => ({
        name: "sphere",
        ratio: (r[x] - r[0]) / (base[x] - base[0]),
        base: base[x] - base[0],
        difference: r[x] - r[0],
      }));
    }),
  ),
);
const fine = selected.map((t) => {
  const b = selected.find((r) => r.focus === t.focus && r.stop === t.stop && r.name === "sheet0");
  if (!b || b.I5 <= b.I0) throw Error("검산할 기준 형상이 없습니다.");
  const nominal = bank.cube[bank.stops.indexOf(t.stop)][bank.focus.indexOf(t.focus)][bank.h.indexOf(42)];
  const base = t.name === "sphere" ? nominal[bank.x.indexOf(370)] - nominal[0] : b.I5 - b.I0;
  return { name: t.name, base, difference: t.I5 - t.I0, ratio: (t.I5 - t.I0) / base };
});
export const cone = { tight: 0.003, regular: 0.009, broad: 0.018 };
export function family(mode: Mode) {
  const all = mode === "any" || mode === "drift";
  const small = data.cases.filter((t) => all || t.cone === cone[mode]);
  const angles = fan.cases.filter((t) => all || t.cone === cone[mode]);
  const cases = [...small, ...angles, ...(all || mode === "regular" ? [...fine, ...rounds] : [])];
  function span(name: string) {
    const rows = cases.filter((t) => t.name.startsWith(name));
    const rigid = rows.length;
    if (mode === "drift") {
      const den = unit(cases.map((t) => t.base)),
        num = unit(rows.map((t) => t.difference));
      return { rigid, low: num.low / den.high, high: num.high / den.low };
    }
    return { rigid, ...unit(rows.map((t) => t.ratio)) };
  }
  return { sphere: span("sphere"), mild: span("sheet60"), peak: span("sheet100") };
}
export function readFrame(ref: Triple, test: Triple, u: number, gain: number, mode: Mode) {
  if (![...ref, ...test, u, gain].every((t) => Number.isFinite(t) && t >= 0 && t < 1e100) || gain >= 100)
    throw Error("판독 오차와 이득 범위를 확인하세요.");
  const rigid = family(mode).sphere;
  const base = contrast(ref),
    signal = contrast(test),
    g = gain / 100;
  if (!(base > 2 * u)) throw Error("기준의 밝기 차가 오차에 묻힙니다. 기준 사진을 다시 확인하세요.");
  const limits = [base - 2 * u, base + 2 * u].flatMap((b) =>
    [1 - g, 1 + g].flatMap((m) => [signal - 2 * u, signal + 2 * u].map((d) => d / (b * m))),
  );
  if (limits.some((x) => !Number.isFinite(x))) throw Error("두 사진의 밝기 단위를 확인하세요.");
  const { low, high } = unit(limits);
  const cut = rigid.high * (1 + g);
  const slack = (signal - cut * base) / (2 * (1 + cut));
  const outcome = low > rigid.high ? "above" : high < rigid.low ? "below" : "overlap";
  return {
    signal,
    base,
    ratio: signal / base,
    low,
    high,
    slack: Math.min(base / 2, slack),
    outcome,
    rigid,
    ref,
    test,
    gain,
    u,
    mode,
  };
}
export function asCsv(r: ReturnType<typeof readFrame>) {
  return (
    [
      "mode,baseLeft,baseMiddle,baseRight,testLeft,testMiddle,testRight,absError,gainPercent,Dbase,Dtest,R,low,high,rigidMin,rigidMax,outcome",
      [
        r.mode,
        ...r.ref,
        ...r.test,
        r.u,
        r.gain,
        r.base,
        r.signal,
        r.ratio,
        r.low,
        r.high,
        r.rigid.low,
        r.rigid.high,
        r.outcome,
      ].join(","),
    ].join("\n") + "\n"
  );
}
export type Pick = {
  name: string;
  cone: number;
  stop: number;
  focus: number;
  offset: number;
  glass: number;
  scale: number;
};
export const standard: Pick = {
  name: "sheet100",
  cone: 0.009,
  stop: 0.05,
  focus: 0,
  offset: 0,
  glass: 1.497,
  scale: 1,
};
export function sample(p: Pick) {
  function match(name: string) {
    const t = data.cases.find(
      (t) =>
        t.name === name &&
        t.cone === p.cone &&
        t.focus === p.focus &&
        t.stop === p.stop &&
        t.glass === p.glass &&
        t.offset === p.offset &&
        t.scale === p.scale,
    );
    if (!t) throw Error("이 조합을 계산한 자료가 없습니다.");
    return three(t);
  }
  return { ref: match("sphere42"), test: match(p.name) };
}
export const names = data.names;
export function jitter(p: Pick) {
  const a = sample({ ...p, offset: 0 }).test,
    b = sample({ ...p, offset: 18.5 }).test;
  return {
    one: b[0] - b[1] - (a[0] - a[1]),
    other: b[2] - b[1] - (a[2] - a[1]),
    both: contrast(b) - contrast(a),
  };
}
