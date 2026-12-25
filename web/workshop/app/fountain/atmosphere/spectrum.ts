// Wavelengths in air in nm. One representative component per group from the NIST Handbook.
export const pairs = [
  { label: "668 nm", he: 667.81517, ne: 667.82762 },
  { label: "587 nm", he: 587.56148, ne: 587.28275 },
  { label: "706 nm", he: 706.51771, ne: 705.91074 },
] as const
export const widths = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 4]

export function instrument(distance: number, width: number) {
  return Math.exp(-4 * Math.log(2) * (distance / width) ** 2)
}

export function lineChart(index: number, width: number) {
  const { he, ne } = pairs[index]
  const separation = Math.abs(he - ne)
  const center = 0.5 * (he + ne)
  const span = 2.2 * width + 0.5 * separation
  const unit = 400 / (2 * span)
  const position = (v: number) => 246 + (v - center) * unit
  const curve = (line: number) => {
    const samples = Array.from({ length: 401 }, (_, i) => i + 46)
    samples.push(position(line))
    return samples
      .sort((a, b) => a - b)
      .map((x) => x + "," + (240 - 182 * instrument((x - position(line)) / unit, width)))
      .join(" ")
  }
  return {
    separation,
    center,
    span,
    helium: curve(he),
    neon: curve(ne),
    overlap: instrument(separation, width),
  }
}
