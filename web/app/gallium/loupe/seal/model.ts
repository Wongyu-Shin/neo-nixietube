import data from "../../loupe-seal.json";
import routes from "../../loupe-routes.json";

export const book = data;
export const kinds = { pair: "FEP 4 mm · 두 장", wide: "FEP 8 mm", steel: "강판 12 mm", loop: "FEP 8 mm · 두 층 통로" };
export const cases = {
  air: "항상 바깥 공기",
  closed: "공기를 가두고 밀봉",
  dry: "산소 10 ppm · 탈기 오일",
  nitrogen: "산소 10 ppm · 질소 평형",
  outside: "바깥 → 뒷방 누설",
  bond: "바깥 → 앞방 누설",
  oil: "오일에 산소 10% 잔류",
  saturated: "공기 포화 오일",
};
export const radius: Record<string, number> = { pair: 4, wide: 8, loop: 8, steel: 12 };
export const perCase: Record<string, string> = {
  air: "막 뒤의 공기를 계속 교체합니다. 오일은 산소를 모두 뺐고 질소는 공기 속 분압과 평형입니다.",
  closed: "뒷방 3 mL에 공기를 가둡니다. 오일의 시작 조건은 바깥 공기와 같은 경우입니다.",
  dry: "산소와 질소를 모두 뺀 오일입니다. 뒷방에는 산소 10 ppm을 포함한 질소를 넣었습니다.",
  nitrogen: "산소를 뺀 오일에는 질소가 1기압과 평형인 만큼 녹아 있습니다. 뒷방의 산소는 10 ppm입니다.",
  outside: "질소 평형 오일과 산소 10 ppm의 뒷방입니다. 뒷방에 외부와 통하는 작은 틈을 둡니다.",
  bond: "질소 평형 오일과 산소 10 ppm의 뒷방입니다. 접합부가 앞방에서 바로 공기와 통한다고 가정합니다.",
  oil: "앞뒤 오일에 공기 포화량의 10%만큼 산소가 남고 질소는 0.9기압과 평형입니다. 뒷방의 산소는 10 ppm입니다.",
  saturated: "오일 전체를 공기와 평형으로 맞춰 넣습니다. 뒷방의 산소만 10 ppm으로 낮춥니다.",
};
export const sat = ((2520 - (4 * Math.PI * 8) / 3) * 0.28 * 0.2095) / 22.414;
export const guide = sat * 0.05;
export function plate(kind: string, T: number) {
  const i = book.plates.findIndex((d) => d.kind === kind && d.T === T);
  if (i < 0) throw Error("없는 막 조건");
  return { row: book.plates[i], profile: book.profile[i], radius: radius[kind] };
}
export function gas(kind: string, key: string, amp: number) {
  const d = book.wet.find((k) => k.kind === kind && k.key === key && k.T === amp);
  if (!d) throw Error("없는 산소 조건");
  return d;
}
export function coil(turns: number, r: number, amp: number) {
  const d = book.coils.find((k) => k.turns === turns && k.R === r && k.amp === amp);
  if (!d) throw Error("없는 통로");
  return d;
}
export function limits(head: string, sat: number) {
  const d = book.limits.find((k) => k.head === head && k.sat === sat);
  if (!d) throw Error("없는 접합 조건");
  return d;
}
export const sweep = routes;
export type Budget = {
  depth: number;
  pressure: number;
  speed: number;
  ambient: number;
  fill: number;
  year: boolean;
  tolerance: boolean;
  d: number;
};
export const defaults: Budget = {
  depth: 2,
  pressure: 1000,
  speed: 1,
  ambient: 5,
  fill: 0,
  year: false,
  tolerance: true,
  d: 0,
};
export function choose(u: Budget) {
  const { depth, pressure, speed, ambient, fill, year, tolerance, d } = u;
  const rows = routes.series.filter(
    (row) => row[0] === fill && row[1] <= depth && row[3] <= ambient && (d === 0 || row[4] === d),
  );
  const options = [];
  for (let t = 1; t <= depth; t++)
    for (const r of routes.radii.slice(1, -1)) {
      const range = rows.filter((row) => t === row[1] && Math.abs(row[2] - r) <= (tolerance ? 0.0250001 : 1e-9));
      if (!range.length) continue;
      const k = year ? 6 : 5,
        worst = range.reduce((a, b) => (a[k] >= b[k] ? a : b));
      const cost = Math.max(...range.map((row) => (row[7] + row[8]) * speed));
      const best = Math.min(...range.map((row) => row[k]));
      const total = worst[k];
      options.push({
        t,
        r,
        low: best,
        high: total,
        amp: worst[3],
        D: worst[4],
        R: worst[2],
        cost,
        size: range.length,
        ok: cost <= pressure && total <= routes.limit,
      });
    }
  options.sort((a, b) => a.high - b.high || a.cost - b.cost);
  const permitted = options.filter((d) => d.cost <= pressure);
  return { options, permitted, chosen: permitted.at(0), pass: permitted.filter((v) => v.ok).length };
}
