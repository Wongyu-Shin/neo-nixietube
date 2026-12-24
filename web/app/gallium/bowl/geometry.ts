import pack from "./pack.json";
import arc from "./arc.json";
import shapes from "./shapes.json";
export type Form = (typeof shapes.forms)[number];
export const rad = Math.PI / 180,
  P = pack.apex,
  E = pack.shift,
  D = ((6 * shapes.ul) / Math.PI) ** (1 / 3);
export const start = arc.points[0].i,
  end = arc.points.at(-1)!.i,
  rest = 99;
export function byClock(ms: number) {
  if (!Number.isFinite(ms)) throw Error("재생 시각을 확인하세요.");
  return arc.points.findLast((a) => a.ms <= ms)?.i ?? start;
}
export function current(i: number) {
  const point = arc.points[i - start];
  if (!point) throw Error("관측 범위를 벗어났습니다.");
  return point;
}
export const modes = {
  well: "곡선 바닥",
  bead: "방울만",
  parts: "분해",
  light: "빛이 드는 틈",
  bench: "전체",
  rear: "손잡이",
  mirrors: "두 거울",
};
export type Mode = keyof typeof modes;
export type Pose = {
  mode: Mode;
  camera: number;
  rotate: number;
  lag: number;
  beta?: number;
  i: number;
  film: boolean;
  spread: number;
  windows: boolean;
  reset: number;
};
export function ball(theta: number, lag: number, pivot = P) {
  const a = rad * theta,
    b = Math.max(-lag, Math.min(lag, theta)) * rad;
  const x = E * (Math.sin(a) - Math.sin(b)),
    z = pivot + E * (Math.cos(a) - Math.cos(b));
  return { x, z, phase: b / rad, q: z - Math.sqrt(3) * Math.abs(x) };
}
export function contact(lag: number, diameter = D, pivot = P) {
  if (diameter >= pivot) return 0;
  const value = Math.cos(rad * (60 + lag)) + (diameter - pivot) / (2 * E);
  if (Math.abs(value) > 1) return null;
  return Math.acos(value) / rad - 60;
}
export function copies(x: number, z: number) {
  const h = Math.sqrt(0.75);
  // Same row-vector order as the optical solver: I, A, AB, ABA, BA, B.
  return [
    [x, z],
    [-0.5 * x + h * z, h * x + 0.5 * z],
    [-0.5 * x - h * z, h * x - 0.5 * z],
    [x, -z],
    [-0.5 * x + h * z, -h * x - 0.5 * z],
    [-0.5 * x - h * z, -h * x + 0.5 * z],
  ];
}
export function sweep(lag: number) {
  let phase = 0,
    last = 0;
  return Array.from({ length: 241 }, (_, i) => {
    const theta = i <= 60 ? i : i <= 180 ? 120 - i : i - 240;
    phase = Math.max(-lag, Math.min(lag, phase + theta - last));
    last = theta;
    const x = E * (Math.sin(theta * rad) - Math.sin(phase * rad)),
      z = P + E * (Math.cos(theta * rad) - Math.cos(phase * rad));
    return { theta, phase, x, z, q: z - Math.sqrt(3) * Math.abs(x) };
  });
}
export function opticalCenter(p: Pose) {
  const r = p.film ? 0 : p.rotate,
    angle = r * rad;
  const phase = p.film ? 0 : current(rest).deg + (p.beta ?? ball(r, p.lag).phase);
  const { x_mm: x, up_mm: z } = current(p.film ? p.i : rest);
  const a = phase * rad,
    cx = E * Math.sin(angle),
    cy = P + E * Math.cos(angle);
  return {
    r,
    phase,
    cx,
    cy,
    x: cx + x * Math.cos(a) + z * Math.sin(a),
    z: cy + z * Math.cos(a) - x * Math.sin(a),
  };
}
export function positions(
  form: Form,
  out = new Float32Array(((form.rows.length - 2) * shapes.rays + 2) * 3),
) {
  const a = form.alpha * rad,
    ca = Math.cos(a),
    sa = Math.sin(a);
  let k = 0;
  form.rows.forEach(([s, h, r], i) => {
    const n = i === 0 || i === form.rows.length - 1 ? 1 : shapes.rays;
    for (let j = 0; j < n; j++) {
      const phi = (2 * Math.PI * j) / n,
        d = h + r * Math.cos(phi);
      out[k++] = s * ca + d * sa;
      out[k++] = s * sa - d * ca;
      out[k++] = -form.depth * r * Math.sin(phi);
    }
  });
  return out;
}
export function faces() {
  const q: number[] = [];
  const n = shapes.rays,
    end = shapes.forms[0].rows.length - 1;
  let last = 0,
    next = 1;
  for (let i = 1; i <= end; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      if (i === 1) q.push(0, next + k, next + j);
      else if (i === end) q.push(last + j, last + k, next);
      else q.push(last + j, last + k, next + j, next + j, last + k, next + k);
    }
    last = next;
    next += n;
  }
  return q;
}
const move = new Set(pack.moving);
const shield = new Set(["nearWindow", "nearStop", "guard"]);
const inner = new Set([
  "liner",
  "farWindow",
  "farStop",
  "gasket",
  "drum",
  "back",
  "bead",
  "nearWindow",
  "nearStop",
  "guard",
]);
const illuminator = new Set(["shade", "warmGuide", "coolGuide", "skyGuide", "bar0", "bar1", "anchor"]);
const pull: Record<string, number> = {
  guard: 20,
  nearStop: 15,
  nearWindow: 9,
  liner: 5,
  bead: 5,
  farWindow: 0,
  farStop: -2,
  gasket: -5,
  drum: -5,
  back: -7.5,
  axle: -9,
};
export function part(p: Pose, k: string) {
  const moving = move.has(k),
    wall = inner.has(k);
  let shown = true;
  switch (p.mode) {
    case "bead":
      shown = k === "bead";
      break;
    case "well":
      shown = wall;
      break;
    case "parts":
      shown = moving || k === "bead";
      break;
    case "light":
      shown = wall || illuminator.has(k);
      break;
    case "mirrors":
      shown = ["left", "right"].includes(k) || wall || illuminator.has(k);
      break;
  }
  return {
    shown: shown && (p.windows || !shield.has(k)),
    moving,
    depth: p.mode === "parts" ? ((pull[k] ?? -12) * p.spread) / 100 : 0,
  };
}
export function aim(p: Pose) {
  const { x, z, cx, cy } = opticalCenter(p);
  switch (p.mode) {
    case "bead":
      return { where: [x, z, 0], w: 3.85, h: 3.35 };
    case "well":
      return { where: [cx, cy, 0], w: 9.8, h: 9.45 };
    case "parts":
      return { where: [0, 5.5, -2], w: 53, h: 36 };
    case "light":
      return { where: [0, 7.5, 1.9], w: 24, h: 19 };
    case "rear":
      return { where: [0, 4.3, -8.5], w: 43, h: 37 };
    case "mirrors":
      return { where: [0, 10, 83], w: 179, h: 107 };
    case "bench":
      return { where: [0, -1.7, 81], w: 215, h: 146 };
  }
}
export const angles = [
  [0, 0, 1],
  [0.47, 0.22, 1],
  [1, 0.09, 0.04],
  [0.08, 1, 0.03],
  [0, 0, -1],
  [1, 0.29, 0.67],
];
export const facing: Record<Mode, number> = {
  well: 0,
  bead: 1,
  light: 1,
  parts: 5,
  bench: 5,
  mirrors: 5,
  rear: 4,
};
