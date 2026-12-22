import data from "../split.json";
export const plates = data.plates;
export type Tag = keyof typeof plates;
export type Pose = (typeof plates.large.path)[number];
export const names: Record<Tag, string> = {
  large: "1 g · 100 µm · 넓은 전극",
  weak: "1 g · 130 µm",
  double: "1 g · 170 µm",
  tall: "1 g · 100 µm · 판 간격 1.2 mm",
  loose: "1 g · 100 µm · 공기층 10 µm",
  base: "0.5 g · 170 µm · 좁은 전극",
  film: "0.5 g · 100 µm",
  light: "0.5 g · 70 µm",
  soda: "0.5 g · 170 µm · 코팅 없는 면",
  air: "0.5 g · 170 µm · 공기층 10 µm",
  wideBase: "0.5 g · 170 µm · 넓은 전극",
  wide: "0.5 g · 100 µm · 넓은 전극",
};

export type Loss = {
  drive: number;
  fill: number;
  speed: number;
  resistance: number | null;
  life: number | null;
};
export const ideal: Loss = { drive: 5, fill: 1, speed: 100, resistance: null, life: null };

// GΩ pF = ms. Cm is one side's charge per volt of that side, at odd symmetry.
// Each shunt sees the voltage difference of both sides. All pads grounded in flight.
export function fly(path: Pose[], { drive, fill, speed, resistance, life }: Loss = ideal) {
  if (
    !path.length ||
    ![drive, fill, speed, life ?? 1, resistance ?? 1].every(Number.isFinite) ||
    drive < 0 ||
    drive > 5 ||
    fill < 0 ||
    fill > 1 ||
    speed <= 0 ||
    speed > 1000 ||
    (resistance ?? 1) <= 0 ||
    (life ?? 1) <= 0 ||
    path[0].y !== 0
  )
    throw Error("invalid initial condition");
  const q0 = (path[0].tm * drive * fill) / 2;
  let integral = 0,
    work = 0,
    heat = 0,
    prevQ = q0;
  return path.map((state, i) => {
    const prev = path[Math.max(0, i - 1)],
      dy = state.y - prev.y,
      time = (state.y * 1000) / speed;
    if (!(state.cm > 0 && state.cm * state.cp > state.tm ** 2) || (i && dy <= 0))
      throw Error("invalid trajectory");
    const a = 1 / state.cm,
      b = 1 / prev.cm;
    integral += ((dy * 1000) / speed) * (a + b);
    const remaining = Math.exp(-(life ? time / life : 0) - (resistance ? integral / resistance : 0));
    const charge = q0 * remaining,
      voltage = 2 * charge * a,
      energy = charge ** 2 * a;
    const step = 0.5 * (prevQ ** 2 + charge ** 2) * (a - b);
    work += step;
    heat += 0.5 * (prevQ ** 2 - charge ** 2) * (a + b);
    prevQ = charge;
    return {
      ...state,
      time,
      remaining,
      charge,
      voltage,
      induced: charge * state.tm * a,
      energy,
      gasEnergy: energy * state.gas,
      work,
      heat,
      force: dy ? (step / dy) * 1e-6 : 0,
      integral,
    };
  });
}

// Slowest allowable loss of either kind at a chosen retention floor.
// Return null if the other mechanism by itself uses all the budget.
export function required(row: { time: number; integral: number }, fraction: number, loss: Loss) {
  if (!(fraction > 0 && fraction < 1)) throw Error("retention");
  const budget = -Math.log(fraction);
  const a = budget - (loss.life ? row.time / loss.life : 0),
    b = budget - (loss.resistance ? row.integral / loss.resistance : 0);
  return { resistance: a > 0 ? row.integral / a : null, life: b > 0 ? row.time / b : null };
}

// Both lobes are already separate containers in this lumped transient.
// R spans the two lobes. A residual conducting neck relaxes the imbalance.
export function equilibration(cm: number, resistance: number, duration: number) {
  if (!(cm > 0 && resistance > 0 && duration >= 0)) throw Error("contact");
  return -Math.expm1((-2 * duration) / (cm * resistance));
}
