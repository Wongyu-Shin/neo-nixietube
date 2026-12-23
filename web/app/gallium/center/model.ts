import data from "../orbit-lock.json";
export const { paths, results, modes, comparison, checks, slices, tilts } = data;
export const labels = [
  "두 창 고정",
  "뒤 막만",
  "앞 막만",
  "양쪽 기준",
  "뒤 80% · 앞 120%",
  "뒤 120% · 앞 80%",
  "양쪽 50%",
  "양쪽 140%",
  "뒤 100% · 앞 50%",
  "뒤 50% · 앞 100%",
];
export function select(index: number, tilt: number, start: number) {
  const [b, f] = modes[index];
  const v = paths.find((row) => row.tilt === tilt && row.z0 === start && row.rear === b && row.front === f);
  if (!v) throw new RangeError("계산한 조합을 선택해 주세요.");
  return v;
}
export function film(temperature: number, radius: number, tension: number, free: boolean, bias: number) {
  if (
    ![temperature, radius, tension, bias].every(Number.isFinite) ||
    temperature < 15 ||
    temperature > 30 ||
    radius < 6 ||
    radius > 19 ||
    tension < 5 ||
    tension > 80
  )
    throw new RangeError("막 조건을 확인하세요.");
  const rho = 1277 - 0.654 * temperature;
  const p = Math.PI,
    R = radius * 0.001,
    volume = p * 24 * 24 * 26,
    g = 9.80665;
  const liquid = (volume - (4 * p) / 3) * (1263.92 / rho - 1);
  const shell = volume * ((1 + (free ? 70 : 0) * 1e-6 * (temperature - 20)) ** 3 - 1);
  const net = liquid - shell + bias;
  const W = (9 * p) / 30,
    C = ((rho * W * W * R ** 4) / (32 * tension)) * 1e3;
  const B = ((rho * g * R ** 3) / (8 * tension)) * 1e3;
  const A = (2 * net) / (p * radius * radius) - (4 * C) / 3;
  const w = (s: number) => (A - B * s) * (1 - s * s) + C * (1 - s ** 4);
  const cross = Array.from({ length: 801 }, (_, i) => w(i / 400 - 1));
  const high = Math.max(...cross),
    low = Math.min(...cross);
  const slope = (2 * (Math.abs(A) + B) + 4 * C) / radius;
  return {
    liquid,
    shell,
    net,
    A,
    B,
    C,
    cross,
    high,
    low,
    pressure: (4 * tension * 0.001 * A) / (R * R),
    slope,
    center: w(0),
    speed: (W * B * 2) / (3 * Math.sqrt(3)),
    dry: 3.25 - high,
    head: 2 * rho * g * R,
  };
}
