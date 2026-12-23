import energy from "./energy.json";
import proof from "./certificate.json";
import travel from "./travel.json";
import type { Kind } from "./charge";
export type Setup = "nominal" | "empty";
export function work(kind: Kind, setup: Setup, density: number, tilt: number, step: number, loss: number) {
  const origin = energy[kind][setup],
    r = origin.intervals.find((x) => x.step === step);
  if (
    !r ||
    ![density, tilt, loss].every(Number.isFinite) ||
    tilt < 0 ||
    tilt > 90 ||
    loss < 0 ||
    loss > 1 ||
    density < 0
  )
    throw Error("일과 거리의 범위를 확인하세요.");
  const g = origin.vertical * Math.sin((tilt * Math.PI) / 180) * (1 - loss);
  const U = density * density;
  const track = travel[kind][setup === "empty" ? "empty" : "window"];
  const field = track.map((t) => U * t.energy),
    supply = track.map((_, i) => (g * i) / 60);
  const debt = field.map((u, i) => u - supply[i]);
  const part = r.work * U * step,
    local = (g * step) / 60;
  // For 0.22 g, K = 110 pJ per (mm/s)^2.
  const speed = (shortfall: number) => Math.sqrt(Math.max(0, shortfall) / 110);
  return {
    field,
    supply,
    span: r,
    part,
    local,
    lower: origin.lower.minimum * U,
    total: origin.unit * U,
    gravity: g,
    speed: speed(part - local),
    initial: speed(Math.max(...debt)),
    limit: Math.sqrt(local / (step * r.work)),
  };
}

export function certify(density: number, tilt: number, initial: number, width = 3.02, er = 9) {
  if (
    ![density, tilt, initial, width, er].every(Number.isFinite) ||
    density < 0 ||
    width <= 0 ||
    tilt < 0 ||
    tilt > 90 ||
    initial < 0 ||
    er < 1.01
  )
    throw Error("에너지 검산 범위를 확인하세요.");
  const cap = proof.gas * 1.01 + proof.glass * er;
  const qmin = density * width * proof.effective;
  const field = (qmin * qmin) / (2 * cap);
  const gravity = proof.gravity * Math.sin((tilt * Math.PI) / 180),
    kinetic = 110 * initial ** 2;
  const available = gravity + kinetic;
  const maxCharge = Math.sqrt(2 * available * cap);
  return {
    cap,
    qmin,
    field,
    gravity,
    kinetic,
    available,
    deficit: Math.max(0, field - available),
    maxCharge,
    maxDensity: maxCharge / (width * proof.effective),
    atRest: Math.sqrt(Math.max(0, (field - gravity) / 110)),
  };
}

export function clamp(load: number, delta: number, mismatch: number, spring: number | null) {
  if (
    ![load, delta, mismatch].every(Number.isFinite) ||
    load < 0 ||
    (spring !== null && (!Number.isFinite(spring) || spring <= 0))
  )
    throw Error("온도와 지지 조건을 확인하세요.");
  const wire = (110000 * Math.PI * 0.3 ** 2) / 4 / 114;
  const combined = spring === null ? wire : (spring * wire) / (wire + spring);
  const move = mismatch * delta * 1e-6 * 114;
  const force = Math.max(0, load - combined * move);
  return { force, wire, combined, move, extension: load / wire, travel: load / combined };
}
export function sag(tension: number, offset: number, angle: number, wireDiameter = 0.3, unsupported = 40) {
  if (
    ![tension, offset, angle, wireDiameter, unsupported].every(Number.isFinite) ||
    Math.min(tension, offset, angle) < 0 ||
    wireDiameter <= 0 ||
    unsupported <= 0
  )
    throw Error("치수 범위를 확인하세요.");
  const E = 110000,
    rho = 8.44e-6;
  const w = (d: number, r: number) => (rho * 9.80665 * Math.PI * (d * d - r * r)) / 4;
  const EI = (d: number, r: number) => (E * Math.PI * (d ** 4 - r ** 4)) / 64;
  const cantilever = (w(0.8, 0.6) * unsupported ** 4) / (8 * EI(0.8, 0.6));
  const L = 114,
    weight = w(wireDiameter, 0),
    stiff = EI(wireDiameter, 0);
  const untensioned = (5 * weight * L ** 4) / (384 * stiff);
  const k = Math.sqrt(tension / stiff);
  const u = (k * L) / 2;
  const sag =
    tension === 0
      ? untensioned
      : u < 0.002
        ? untensioned * (1 - (61 / 150) * u * u)
        : (weight / tension) * ((L * L) / 8 - (1 - 1 / Math.cosh(u)) / (k * k));
  const misalignment = offset + unsupported * Math.tan((angle * Math.PI) / 180);
  const bore = 0.1 - misalignment - cantilever;
  const inside = 0.3 - wireDiameter / 2 - misalignment - cantilever - sag;
  return {
    cantilever,
    untensioned,
    sag,
    misalignment,
    bore,
    inside,
    stress: (tension * 4) / (Math.PI * wireDiameter ** 2),
  };
}
