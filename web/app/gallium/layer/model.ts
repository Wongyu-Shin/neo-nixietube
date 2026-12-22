import data from "../layer.json";

const { eps0, epsF, epsG, mix, local, depth } = data;
const tau = 2 * Math.PI;

// Looking into a flat slab terminated by the lower stack.
// Inductance is irrelevant here, y = normal D/(ε₀kφ).
function through(eps: number, x: number, load: number) {
  const t = Math.tanh(x),
    e = Math.exp(-x);
  return {
    y: (eps * (load + eps * t)) / (eps + load * t),
    pass: (2 * e) / (1 + e * e) / (1 + (load * t) / eps),
  };
}

export function sheet(period: number, cover: number, gap: number, charge: number, eps = epsF) {
  if (!(period > 0 && cover >= 0 && gap > 0 && eps > 0)) throw new RangeError("invalid layer dimensions");
  const k = tau / period;
  const bottom = through(mix, (k * depth) / 2, epsG);
  const top = through(mix, (k * depth) / 2, bottom.y);
  const cap = through(eps, k * cover, top.y);
  const surface = charge / (eps0 * k * (1 / Math.tanh(k * gap) + cap.y));
  const midplane = surface * cap.pass * top.pass;
  const normal = (midplane * k * bottom.y) / mix;
  const grain = normal * local;
  return {
    surface,
    midplane,
    normal,
    tangential: midplane * k,
    grain,
    volts: grain * depth,
    // The average over a period of σφ/2 is σ_peak φ_peak / 4, in µJ/m².
    energy: (charge * surface) / 4,
    topPotential: surface * cap.pass,
    bottomPotential: midplane * bottom.pass,
  };
}

export function pickup(period: number, wall: number, width: number, eps = epsG) {
  if (!(period > 0 && wall >= 0 && width >= 0 && eps > 0)) throw new RangeError("invalid pickup dimensions");
  const e = Math.exp((-tau * wall) / period);
  const plane = (2 * eps * e) / (eps + 1 + (eps - 1) * e * e);
  const count = width / period;
  const aperture =
    count === 0 ? 1 : Number.isInteger(count) ? 0 : Math.sin(Math.PI * count) / (Math.PI * count);
  return { plane, average: plane * aperture };
}

// At a probe height in air after the metal has passed, each Fourier component
// of surface potential falls by exp(-kz). This is not a calibration of a tip.
export function fieldReach(period: number, height: number) {
  if (!(period > 0 && height >= 0)) throw new RangeError("invalid probe dimensions");
  return Math.exp((-tau * height) / period);
}

export function display(v: number, digits = 3) {
  if (!v) return "0";
  return Math.abs(v) < 0.001 ? v.toExponential(2) : v.toFixed(digits);
}
