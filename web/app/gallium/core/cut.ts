import fields from "./fields.json";
export type Key = keyof typeof fields;
export const layers = {
  uniform: "고른 전하",
  pair: "반대 두 띠",
  centre: "C 감도",
  right: "R 감도",
  combined: "두 감도의 조합",
};
export type Layer = keyof typeof layers;
export const substance = ["전극 또는 생략 영역", "관 안의 공기", "유리", "셀 기체", "방울"];
export function unpack(id: Key, buf: ArrayBuffer) {
  const m = fields[id],
    n = m.nx * m.nz;
  if (buf.byteLength !== n * (1 + 2 * m.layers.length)) throw Error("단면 데이터 길이 오류");
  const tag = new Uint8Array(buf, 0, n);
  if (tag.some((t) => t >= substance.length)) throw Error("재료 번호 오류");
  const v = new DataView(buf, n);
  const z = Float64Array.from(
    { length: n * m.layers.length },
    (_, i) => (v.getInt16(i * 2, true) / 32767) * m.scale[Math.floor(i / n)],
  );
  return { id, m, tag, z, n };
}
export type Raster = ReturnType<typeof unpack>;
export function field(r: Raster, key: Layer) {
  const i = r.m.layers.indexOf(key);
  if (i < 0) throw Error("표시할 단면이 없습니다.");
  return r.z.subarray(i * r.n, (i + 1) * r.n);
}
export function readPoint(r: Raster, key: Layer, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= r.n) throw Error("범위 밖");
  const t = r.tag[index],
    s = field(r, key),
    { nx: x, step } = r.m;
  // Do not form field differences across discontinuities in permittivity.
  const around =
    index >= x &&
    index + x < r.n &&
    index % x > 0 &&
    (index % x) + 1 < x &&
    [1, -1, x, -x].every((delta) => r.tag[index + delta] === t);
  return {
    x: r.m.x + (index % x) * step,
    z: r.m.top - Math.floor(index / x) * step,
    name: substance[t],
    value: t === 0 ? null : s[index],
    ex: !t || !around ? null : -(s[index + 1] - s[index - 1]) / (2 * step),
    ez: !t || !around ? null : (s[index + x] - s[index - x]) / (2 * step),
  };
}
