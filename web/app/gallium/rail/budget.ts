import stroke from "./stroke.json";
export const angles = { af: [161.2, 144.4], soda: [146.8, 121.5] } as const;
export type Wall = keyof typeof angles;
export type Mode = "round" | "linear";
export const row = (wall: Wall, key: string) => stroke.states.find((r) => r.material === wall && r.state === key)!;
export function budget(
  wall: Wall,
  key: Mode,
  angle: number,
  length: number,
  sigma: number,
  yieldRatio: number,
  cap: number,
) {
  const r = row(wall, key),
    [a, b] = angles[wall];
  const difference = Math.cos((b * Math.PI) / 180) - Math.cos((a * Math.PI) / 180);
  const force = 0.5346 * r.swept * r.fraction * difference;
  const work = force * length;
  const fresh = r.swept * length;
  const charge = sigma * fresh * yieldRatio;
  const cost = ((charge * charge) / (2 * cap)) * 1e-6;
  const gravity = 9.80665 * r.dose * Math.sin((angle * Math.PI) / 180) * length;
  const rest = gravity - work - cost;
  const minTilt = (Math.asin((work + cost) / (9.80665 * r.dose * length)) * 180) / Math.PI;
  return {
    fresh,
    charge,
    force,
    work,
    cost,
    gravity,
    rest,
    minTilt,
    per: difference * r.fraction,
    workRatio: charge / work,
    volts: charge / cap,
  };
}
export function integrate(b: number[][]) {
  // arc s increases to the outside of a tube. The boundary winds counterclockwise in (s, X).
  let sum = 0;
  for (let i = 0; i < b.length; i++) {
    const [s, , a] = b[i],
      [next, , t] = b[(i + 1) % b.length];
    sum -= (next - s) * 0.5346 * (Math.cos((a * Math.PI) / 180) + Math.cos((t * Math.PI) / 180));
  }
  return sum;
}
