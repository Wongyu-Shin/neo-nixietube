import { shapes } from "../profiles.json";

export const gasConstant = 8.31446261815324;
const avogadro = 6.02214076e23;
const mass = 0.18744; // kg/mol, Ga2O3
export const water = {
  dry: { label: "수분 기여 0으로 가정", pmol: 0, nm: 0 },
  plasma: { label: "친수 처리 유리", pmol: 25.5, nm: 0.45 },
  clean: { label: "세척한 유리", pmol: 36.7, nm: 0.7 },
  coating: { label: "발수 유리", pmol: 62.2, nm: 1.2 },
};
export type Surface = keyof typeof water;
export const samples = shapes.filter((s) => s.surface === "soda");
export type Conditions = {
  drop: number;
  pressure: number;
  ppm: number;
  area: number;
  water: Surface;
  density: number;
  volume: number;
};
export const reference: Conditions = {
  drop: 1,
  pressure: 20,
  ppm: 1,
  area: 16,
  water: "clean",
  density: 5.054,
  volume: (35 * 25 * 9) / 1000,
};
export function inventory(c: Conditions) {
  if (
    !samples[c.drop] ||
    !water[c.water] ||
    ![c.pressure, c.ppm, c.density, c.area, c.volume].every((v) => Number.isFinite(v) && v >= 0) ||
    c.ppm > 1e6 ||
    !c.pressure ||
    !c.area ||
    !c.density
  )
    throw RangeError("inventory");
  const shape = samples[c.drop],
    v = c.volume - shape.volume / 1e3;
  if (!(v > 0)) throw RangeError("empty gas space");
  // Conical frusta over the sampled arc intervals of the calculated shape.
  const skin = shape.points.slice(1).reduce((s, [r1, z1], i) => {
    const [r, z] = shape.points[i];
    return s + Math.PI * (r + r1) * Math.hypot(r - r1, z - z1);
  }, 0);
  const n = (((c.pressure * 101325) / 760) * (v * 1e-6)) / (gasConstant * 293.15);
  const oxy = n * c.ppm * 1e-6;
  const molecules = oxy * avogadro;
  const molWater = water[c.water].pmol * 1e-12 * c.area;
  const equivalent = (moles: number) => ((moles * mass) / (c.density * 1e3)) * 1e15; // nm mm²
  const oxide = equivalent((2 * oxy) / 3);
  const bound = equivalent(molWater / 3);
  return {
    v,
    n,
    skin,
    molecules,
    oxy,
    oxide,
    bound,
    molWater,
    first: oxide / c.area,
    whole: oxide / skin,
    extra: bound / c.area,
    waterPpm: (molWater / (2 * n)) * 1e6,
    targetPpm: (1e6 * skin * 0.5) / equivalent((2 * n) / 3),
    gasMass: ((2 * oxy) / 3) * mass * 1e12,
    areaHalf: oxide / 0.5,
    seconds: c.ppm === 0 ? null : 180 / (c.pressure * c.ppm),
    // The illustrative 95 pC is only a way to count elementary charges.
    perElectron: molecules / (95e-12 / 1.602176634e-19),
  };
}

export const observations = [
  {
    key: "aa",
    made: "공기",
    moved: "공기",
    start: "처음부터 산화",
    path: "이동한 길에도 금속 자국",
    first: true,
    streak: true,
    ref: "S5a",
  },
  {
    key: "an",
    made: "공기",
    moved: "질소",
    start: "처음 놓인 곳에 잔류",
    path: "이동 경로에는 긴 자국 없음",
    first: true,
    streak: false,
    ref: "S5b",
  },
  {
    key: "na",
    made: "질소",
    moved: "공기",
    start: "깨끗한 상태로 시작",
    path: "이동 중 새로 생긴 자국",
    first: false,
    streak: true,
    ref: "S5c",
  },
  {
    key: "nn",
    made: "질소",
    moved: "질소",
    start: "깨끗한 상태로 시작",
    path: "눈에 띄는 잔류물 없음",
    first: false,
    streak: false,
    ref: "§2.2 본문",
  },
  {
    key: "ring",
    made: "둘레만 공기 노출",
    moved: "질소",
    start: "출발점 테두리에 흔적",
    path: "그 뒤로는 긴 자국 없음",
    first: true,
    streak: false,
    ref: "S5d",
  },
];

export const header = [
  "blind_id",
  "surface",
  "trail",
  "replicate",
  "gas_pressure_Torr",
  "oxygen_ppm",
  "water_ppm",
  "transit_ms",
  "angle_deg",
  "start_residue_percent",
  "trail_residue_percent",
  "link_resistance_ohm_or_bound",
  "charge_pC_or_interval",
  "notes",
];
export function template(k: number) {
  if (!Number.isInteger(k) || k < 1 || k > 100) throw RangeError("replicates");
  const rows = [header];
  for (let i = 0; i < k; i++) {
    for (const surface of ["soda", "FEP"])
      for (const path of ["same_process_blank", "rest_only", "first", "pass_10", "pass_100"]) {
        rows.push(["", surface, path, String(i + 1), ...Array(header.length - 4).fill("")]);
      }
  }
  return rows.map((row) => row.join(",")).join("\r\n") + "\r\n";
}
