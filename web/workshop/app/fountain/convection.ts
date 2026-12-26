// Cylinder dimensions in mm, exposed area in m². The surrounding air and
// all exposed faces each have one assumed temperature. The underside is covered.
export function baseArea(
  diameter: number,
  opening: number,
  rise: number,
  h: number,
  power: number,
  extraArea = 0,
) {
  if (
    ![diameter, opening, rise, h, power].every((x) => Number.isFinite(x) && x > 0) ||
    diameter < opening ||
    !Number.isFinite(extraArea) ||
    extraArea < 0
  )
    throw new Error("외장 조건을 확인하세요.")
  const r = diameter / 2000,
    g = opening / 2000,
    height = 0.03475
  const side = 2 * Math.PI * r * height,
    top = Math.PI * (r * r - g * g)
  const area = side + top + extraArea
  const watts = h * area * rise
  const targetRadius =
    Math.sqrt(Math.max(0, height ** 2 + g * g + (power / (h * rise) - extraArea) / Math.PI)) - height
  return {
    area,
    watts,
    required: power / (area * rise),
    target: 2000 * Math.max(g, targetRadius),
    margin: watts - power,
  }
}
