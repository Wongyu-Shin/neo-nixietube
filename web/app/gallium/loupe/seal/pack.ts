import pack from "../../loupe-pack.json";
export type Key = keyof typeof pack;
export const packs = pack;
export const groupNames: Record<Key, string> = { steel: "얇은 강판 · 직선", loop: "FEP · 두 층", extra: "FEP · 세 층" };
export type Stage = "core" | "solid" | "wells" | "path" | "pair";
export type View = { stage: Stage; split: number; angle: number; step: number; cursor: number };
export const defaultView: View = { stage: "core", split: 0, angle: 0, step: 0, cursor: 0.28 };
export const arc = Math.PI * 11;
export function pathAt(distance: number, n: number) {
  let d = Math.max(0, Math.min(3.35 + n * (arc + 2.5), distance));
  let y = 7,
    t = 0,
    level = -1;
  y += Math.min(3.35, d);
  d -= 3.35;
  for (let j = 0; j < n && d > 0; j++) {
    level = j;
    y += Math.min(1.25, d);
    d -= 1.25;
    t += Math.max(0, Math.min(arc, d)) / 6;
    d -= arc;
    y += Math.max(0, Math.min(1.25, d));
    d -= 1.25;
  }
  return { x: 6 * Math.cos(t), y, z: -6 * Math.sin(t), level };
}
export function visible(v: View, group: string, name: string) {
  switch (v.stage) {
    case "wells":
      return ["gas", "view", "pool", "channel", "foil"].includes(group);
    case "core":
      return ["view", "pool", "channel"].includes(group);
    case "solid":
      return !["gas", "view", "pool", "channel"].includes(group);
    case "path":
      return group === "channel";
    case "pair":
      return name.startsWith("layer" + v.step);
  }
}
