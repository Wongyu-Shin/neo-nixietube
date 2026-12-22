import plate from "./p10.json";
import ion from "./gain.json";

export const percentage = (x: number, places = 1) => (100 * x).toFixed(places) + "%";
export const faceMin = (table: number[][]) => Math.min(...table.map((row) => Math.min(...row.slice(1))));
export const toleranceMin = Math.min(...plate.control.tolerances.map((r) => r.minimum));
export const reference = ion.runs[7];

export function viewAt(i: number, digit: number) {
  const row = plate.view[i],
    control = plate.baseline[i];
  if (!row || !Number.isInteger(digit) || digit < 0 || digit > 9) throw Error("각도와 숫자를 확인하세요.");
  const tangent = Math.tan((row[0] * Math.PI) / 180);
  return {
    yaw: row[0],
    front: -1.5 * tangent,
    back: -1.7 * tangent,
    slant: row[digit + 1],
    straight: control[digit + 1],
  };
}
export function required(exponent: number) {
  return exponent > 0 ? 1 / Math.expm1(exponent) : Infinity;
}
export function readGain(mixture: number, V: number, p: number, cost: number) {
  const i = ion.volts.indexOf(V),
    j = ion.pressures.indexOf(p),
    k = ion.costs.indexOf(cost);
  if (i < 0 || j < 0 || k < 0 || (mixture !== 0 && mixture !== 1)) throw Error("계산하지 않은 조건입니다.");
  const key = ((mixture * ion.volts.length + i) * ion.pressures.length + j) * ion.costs.length + k;
  return reference.results.map((rows) => {
    const [lo, center, hi, capped, cover, minCover] = rows[key];
    return {
      lo,
      center,
      hi,
      capped,
      cover,
      minCover,
      strict: required(center),
      optimistic: required(capped),
    };
  });
}
export function criterion(low: number, high: number, gamma: number) {
  const cutoff = Math.log1p(1 / gamma);
  return low >= cutoff
    ? "표 안의 구간만으로 식을 만족"
    : high < cutoff
      ? "빈 구간을 유리하게 채워도 부족"
      : "표 밖의 기여에 따라 달라짐";
}
export function estimateOrder(quote: number, delivery: number, tools: number, count: number) {
  if (
    [quote, delivery, tools].some((v) => !Number.isFinite(v) || v < 0) ||
    !Number.isInteger(count) ||
    count < 1
  )
    throw Error("수량과 금액을 확인하세요.");
  const all = Math.ceil(((quote + delivery + tools) * 115) / 100);
  return { all, one: Math.ceil(all / count) };
}
