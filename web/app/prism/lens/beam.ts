import data from "../single.json";
import { fresnel, solid, liquids, radians, degrees } from "../model";
const section = data.section;
export const radius = section.at(-1)![0];
export function height(s: number) {
  if (s <= -radius || s >= radius) return 0;
  const i = Math.floor(((s + radius) / (2 * radius)) * (section.length - 1));
  const [a, y] = section[i],
    [b, v] = section[i + 1];
  return y + ((v - y) * (s - a)) / (b - a);
}
export function beam(s: number, angle: number) {
  const tilt = radians(45) + Math.asin(Math.sin(radians(angle)) / solid);
  const interior = fresnel(solid, liquids.water, tilt).refracted;
  if (interior === null || Math.abs(s) >= radius) throw Error("물과 접촉하는 중심 단면을 벗어났습니다.");
  const direction = Math.tan(interior);
  let top = 1.25,
    bottom = 0;
  for (let i = 0; i < 34; i++) {
    const m = (top + bottom) / 2;
    if (height(s + m * direction) > m) bottom = m;
    else top = m;
  }
  const h = (bottom + top) / 2,
    u = s + h * direction;
  const step = Math.min(0.022, (radius - Math.abs(u)) * 0.7);
  const slope = (height(u + step) - height(u - step)) / (2 * step);
  const normal = -Math.atan(slope);
  const relative = interior - normal;
  const exit = fresnel(liquids.water, 1, relative).refracted;
  const theta = exit === null ? 2 * normal - interior + Math.PI : exit + normal;
  return { s, u, h, theta, normal, tilt, interior, hit: degrees(Math.abs(relative)), tir: exit === null };
}
