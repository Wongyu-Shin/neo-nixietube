import pack from "./pack.json";
export const modes = {
  joint: "분리 직후",
  follow: "방울 따라가기",
  glass: "유리 따라가기",
  pair: "두 관 단면",
  open: "분해",
  rig: "전체 조립",
  drive: "벨트와 축",
};
export type Mode = keyof typeof modes;
export type Pose = { mode: Mode; pos: number; angle: number; reset: number; cut: boolean; indicate: boolean };

export function travel(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return pack.stroke * u ** 3 * (10 + u * (-15 + 6 * u));
}
export function time(x: number) {
  if (x <= 0) return 0;
  if (x >= 49) return 1;
  let l = 0,
    r = 1;
  for (let i = 0; i < 48; i++) {
    const m = (l + r) / 2;
    if (travel(m) < x) l = m;
    else r = m;
  }
  return (l + r) / 2;
}
export const side: Record<string, number> = pack.movers;
export function shift(p: Pose, k: string) {
  let x = 0,
    z = 0;
  const y = p.pos * (side[k] ?? 0);
  if (p.mode === "open") {
    if (k.match(/(Outer|Support|Sheath|Liner|Lead)/)) x = -24;
    else if (k.match(/(Seat|Front|Cap|End$|Back)/)) x = -6;
    else if (k.endsWith("Sense")) x = 11;
    else {
      x = 24;
      z = 2;
    }
  }
  return [x, y, z] as const;
}
export function aim(p: Pose) {
  switch (p.mode) {
    case "joint":
      return { where: [0, 0, 0], w: 7.2, h: 5.7 + 2 * p.pos };
    case "follow":
      return { where: [0, p.pos + 0.15, 0], w: 14, h: 10.4 };
    case "glass":
      return { where: [0, -1.25 - p.pos, 0], w: 14, h: 10.4 };
    case "drive":
      return { where: [14, 151, -19], w: 78, h: 105 };
    case "rig":
      return { where: [10, -7, -15], w: 170, h: 458 };
    case "pair":
      return { where: [-3, 0, 0], w: 54, h: 205 };
    case "open":
      return { where: [-5, 49, -1], w: 81, h: 111 };
  }
}
export function visible(p: Pose, k: string) {
  if (p.mode === "rig" || p.mode === "drive") return true;
  const head = /^(disc|lake|crown|adhesive|[GM](Silica|Chuck))$/.test(k);
  const detector = /(Outer|Sense|Back|Front|Cap|End$|Seat|Sheath|Liner|Lead)/.test(k);
  if (p.mode === "open")
    return (k.startsWith("M") || ["crown", "lake", "adhesive"].includes(k)) && (head || detector);
  return head || detector;
}
// Pitch-line coordinates for a positively driven top carriage.
export function belt(position: number) {
  const d = ((position % pack.length) + pack.length) % pack.length;
  const { belt: x, z, radius: r } = pack;
  if (d < 380) return [x - r, d - z];
  if (d < 400) {
    const a = Math.PI - (d - 380) / r;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  }
  if (d < 780) return [x + r, z - (d - 400)];
  const a = -(d - 780) / r;
  return [x + r * Math.cos(a), -z + r * Math.sin(a)];
}
