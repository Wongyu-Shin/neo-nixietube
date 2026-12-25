// Vertically oriented 60 x 10 mm translucent screen in front-on sRGB frames.
export type XY = [number, number]
type Photo = Pick<ImageData, "width" | "height" | "data">
const channel = Array.from({ length: 256 }, (_, i) => {
  const a = i / 255
  return a <= 0.04045 ? a / 12.92 : ((a + 0.055) / 1.055) ** 2.4
})
function Y(data: Uint8ClampedArray, i: number) {
  return 0.2126 * channel[data[i]] + 0.7152 * channel[data[i + 1]] + 0.0722 * channel[data[i + 2]]
}

export function sample(dark: Photo, lit: Photo, top: XY, bottom: XY, floor: number) {
  const [x, y] = top.map(Math.round),
    [u, v] = bottom.map(Math.round)
  const w = u - x,
    h = v - y
  if (
    lit.width !== dark.width ||
    lit.height !== dark.height ||
    x < 0 ||
    y < 0 ||
    u > lit.width ||
    v > lit.height
  )
    return { error: "같은 크기의 사진 두 장과 화면 안쪽을 선택하세요." }
  if (w < 10 || h < 75 || w / h < 0.11 || w / h > 0.23)
    return { error: "세로로 긴 10 × 60 mm 부분의 왼쪽 위와 오른쪽 아래를 차례로 찍으세요." }
  const rows = new Float64Array(h)
  let sum = 0,
    weighted = 0,
    clip = 0,
    negative = 0
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = ((y + j) * lit.width + x + i) * 4
      const d = Y(lit.data, k) - Y(dark.data, k)
      if (Math.max(lit.data[k], lit.data[k + 1], lit.data[k + 2]) >= 254) clip++
      if (d > floor) rows[j] += d
      if (d < -floor) negative -= d
    }
    weighted += (h - j - 0.5) * rows[j]
    sum += rows[j]
  }
  if (!sum || negative >= sum * 0.5)
    return { error: "어두운 장면과 구별되지 않습니다. 파일 순서, 노출 고정과 검은색 기준을 확인하세요." }
  function quantile(f: number) {
    let total = 0
    for (let j = h - 1; j >= 0; j--) {
      if (total + rows[j] >= sum * f) return ((h - 1 - j + (sum * f - total) / rows[j]) * 60) / h
      total += rows[j]
    }
    return 60
  }
  return {
    center: (weighted * 60) / h / sum,
    p10: quantile(0.1),
    p90: quantile(0.9),
    clip: (clip * 100) / (h * w),
    mm: 60 / h,
    negative: negative / sum,
    top: x,
    edge: y,
    width: w,
    height: h,
  }
}
