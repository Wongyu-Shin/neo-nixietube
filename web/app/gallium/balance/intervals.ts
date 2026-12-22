export type Port = { alpha: number; prior: number; pattern: number; other: number; signal: number };
export const H = (x: Port, v: number) => x.prior * 30 + x.other * 6 + x.pattern * 0.001 * v;
export function bounds(a: Port[], gate: number, mv: number, feed = 0) {
  if (!a.length || ![gate, mv, feed].every((x) => x >= 0 && Number.isFinite(x))) throw RangeError("gate");
  let e = Infinity,
    z = 0,
    o = 0;
  const cap = a.map((x) => H(x, mv));
  a.forEach((x, i) =>
    a.forEach((y, j) => {
      const u =
        (y.signal - cap[i] - cap[j] - Math.abs(x.alpha - y.alpha) * gate) /
          (2 + Math.abs(x.alpha) + Math.abs(y.alpha)) -
        feed;
      if (u < e) {
        e = u;
        z = i;
        o = j;
      }
    }),
  );
  return { e, z, o };
}
export function envelope(a: Port[], ref: number, mv: number, err: number, feed = 0) {
  if (!a.length || ![mv, err, feed].every((x) => x >= 0 && Number.isFinite(x)) || !Number.isFinite(ref))
    throw RangeError("charge");
  const band = a.map((x) => H(x, mv) + (1 + Math.abs(x.alpha)) * (err + feed));
  const lo = a.map((x, i) => x.alpha * ref - band[i]),
    hi = a.map((x, i) => x.alpha * ref + band[i]);
  return {
    zero: [Math.min(...lo), Math.max(...hi)],
    one: [Math.min(...lo.map((q, i) => q + a[i].signal)), Math.max(...hi.map((q, i) => q + a[i].signal))],
  };
}
