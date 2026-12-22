// Distances in mm. The signed raw readings are changes on the plates.
export const columns = "channel,top_pC,bottom_pC,bound_pC";
export type Sample = { id: string; top: number; bottom: number; error: number };

export function pairWeight(x: number, d: number) {
  return (2 / Math.PI) * Math.atan(Math.exp((0.5 * Math.PI * x) / d));
}
export function split(d: number, separation: number, offset: number, q: number) {
  const right = pairWeight(offset + separation / 2, d) - pairWeight(offset - separation / 2, d);
  return { right: q * right, left: -q * right, portion: right };
}

// Smoothly approaches the DC expressions when lambda tends to infinity.
export function transfer(d: number, a: number, b: number, eps: number, lambda: number) {
  const k = (2 * Math.PI) / lambda;
  const c = Math.cosh,
    s = Math.sinh;
  const u = c(k * a),
    v = s(k * a);
  const x = c(k * d) * c(k * b) + eps * s(k * d) * s(k * b);
  const y = (s(k * d) * c(k * b)) / eps + c(k * d) * s(k * b);
  const z = u * y + x * v;
  const scale = 0.0088541878188 * k;
  return {
    upper: y / z,
    lower: v / z,
    topJump: (scale * x) / z,
    lowerJump: (-scale * u) / z,
    charge: (y + v) / z,
    jump: (scale * (x - u)) / z,
    match: Math.acosh(x) / k,
    long: Math.sqrt(d * d + 2 * eps * d * b + b * b),
  };
}

export function trace(rows: Sample[]) {
  return [columns, ...rows.map((v) => [v.id, v.top, v.bottom, v.error].join(","))].join("\n") + "\n";
}
const quantize = (x: number) => Math.round(x * 1e7) / 1e7;
export function scenario(source: "both" | "same" | "jump" | "weak", spatial = 0.73861352829): Sample[] {
  return [-1, 1].map((sign, i) => {
    // A symmetric test pair. Leakage and mismatched plates go into the
    // finite upper bound, never into random noise cancellation.
    const opposite = source === "both" ? 10 : source === "weak" ? 0.025 : 0;
    const net = source === "same" ? 5 : 0;
    const v = net + sign * opposite * spatial;
    const offset = sign * 0.076;
    return {
      id: i === 0 ? "L" : "R",
      top: quantize(-v / 5.6 - offset),
      bottom: quantize((-v * 4.6) / 5.6 + offset),
      error: 0.025,
    };
  });
}
export function parse(s: string) {
  if (s.length > 16000) throw Error("한 번에 한 시점의 짧은 CSV만 넣어 주세요.");
  const [header, ...lines] = s
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (header !== columns) throw Error("첫 줄에 " + columns + "가 필요합니다.");
  if (lines.length < 2 || lines.length > 32) throw Error("서로 겹치지 않는 전극 쌍을 2~32개 입력하세요.");
  const used = new Set<string>();
  return lines.map((line, i) => {
    const [id, ...t] = line.split(",").map((x) => x.trim());
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,19}$/.test(id) || used.has(id))
      throw Error(i + 2 + "행의 전극 이름을 확인하세요. 같은 쌍을 두 번 셀 수 없습니다.");
    used.add(id);
    if (t.length !== 3 || !t.every((v) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(v)))
      throw Error(i + 2 + "행에 전하 두 개와 오차 한계를 pC로 넣어 주세요.");
    const [top, bottom, error] = t.map(Number);
    if (t.some((v) => !Number.isFinite(+v) || Math.abs(+v) > 1e6) || error < 1e-8)
      throw Error(i + 2 + "행의 크기나 오차 상한을 확인하세요. 상한을 모를 때는 분석을 보류합니다.");
    return { id, top, bottom, error };
  });
}

export function bounds(rows: Sample[]) {
  let net = 0,
    err = 0,
    positive = 0,
    negative = 0;
  const data = rows.map((r) => {
    const q = -(r.top + r.bottom);
    // Small guard against round-off on unlike signs.
    const e = r.error + Number.EPSILON * (Math.abs(r.top) + Math.abs(r.bottom) + r.error) * 4;
    positive += Math.max(q - e, 0);
    negative += Math.max(-q - e, 0);
    net += q;
    err += e;
    return { ...r, q, lo: q - e, hi: q + e };
  });
  return {
    data,
    positive,
    negative,
    net,
    err,
    absolute: positive + negative,
    result:
      positive && negative
        ? "두 부호가 모두 필요"
        : positive
          ? "양전하 확인 · 음전하 미정"
          : negative
            ? "음전하 확인 · 양전하 미정"
            : "부호 미정",
  };
}
