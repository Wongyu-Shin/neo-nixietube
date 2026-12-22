import config from "../bounds.json";
import demo from "../footprint.json";

export const tags = ["dark", "empty", "scene", "cross-ref", "cross"] as const;
export type Tag = (typeof tags)[number];
export type Raster = { width: number; height: number; peak: number; array: Uint16Array };
export type Frames = Partial<Record<Tag, Raster>>;

export function readLinear(buffer: ArrayBuffer): Raster {
  const raw = new Uint8Array(buffer);
  let pos = 0;
  const space = (c: number) => c === 32 || (c >= 9 && c <= 13);
  function word() {
    while (pos < raw.length) {
      if (space(raw[pos])) pos++;
      else if (raw[pos] === 35) {
        while (pos < raw.length && raw[pos] !== 10 && raw[pos] !== 13) pos++;
      } else break;
    }
    const begin = pos;
    while (pos < raw.length && !space(raw[pos]) && raw[pos] !== 35) {
      if (pos - begin > 24) throw Error("PGM 머리글이 너무 깁니다.");
      pos++;
    }
    return String.fromCharCode(...raw.subarray(begin, pos));
  }
  if (word() !== "P5") throw Error("회색조 PGM의 바이너리 형식 P5만 읽을 수 있습니다.");
  function positive() {
    const val = word();
    if (!/^[0-9]+$/.test(val) || !Number.isSafeInteger(+val) || +val < 1)
      throw Error("PGM 크기·최댓값이 잘못되었습니다.");
    return +val;
  }
  const width = positive(),
    height = positive(),
    peak = positive();
  const n = width * height;
  if (peak > 65535 || n > 2_000_000 || width > 8192 || height > 8192)
    throw Error("한 변 8,192, 전체 200만 화소, 최대 16비트까지 읽습니다.");
  if (!space(raw[pos])) throw Error("PGM 머리글과 화소 사이 구분 문자가 없습니다.");
  const bytes = n * (peak > 255 ? 2 : 1);
  // Treat CRLF as one separator even for a short raster. Otherwise a
  // missing last pixel would move LF into the measured area as value 10.
  if (raw[pos] === 13 && raw[pos + 1] === 10) pos++;
  pos++;
  if (raw.length - pos !== bytes) throw Error("머리글의 화소 수와 실제 자료 길이가 다릅니다.");
  const array = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    array[i] = peak > 255 ? (raw[pos++] << 8) + raw[pos++] : raw[pos++];
    if (array[i] > peak) throw Error("화소 값이 기록한 최댓값을 넘었습니다.");
  }
  return { width, height, peak, array };
}

export function areaFor(r: number, s: number, total: number, delta: number, dual: boolean) {
  let low = 0,
    high = 1;
  for (const p of config.planes) {
    if (!dual && (p.y !== 0 || p.z !== 0)) continue;
    const v = p.x * r + p.y * s + p.z * total;
    if (!Number.isFinite(v) || v < p.low - delta || v > p.high + delta) return null;
    if (p.far - p.low > 1e-8) low = Math.max(low, 1 - (v - p.low + delta) / (p.far - p.low));
    if (p.near - p.low > 1e-8) high = Math.min(high, (v - p.low + delta) / (p.near - p.low));
  }
  return { low, high };
}

export const defaultCalibration = {
  delta: demo.tol,
  xPitch: demo.pitch * 1000,
  yPitch: (demo.pitch * 1000) / demo.scale,
  dual: true,
};
export function analyze(m: Frames, opt = defaultCalibration) {
  const { delta, xPitch, yPitch, dual } = opt;
  if (
    !Number.isFinite(delta) ||
    delta < 0 ||
    delta > 0.25 ||
    ![xPitch, yPitch].every((v) => Number.isFinite(v) && v > 0 && v <= 10000)
  )
    throw Error("유효한 보정 간격과 밝기 오차를 지정하세요.");
  const frames = tags.slice(0, dual ? 5 : 3).map((t) => m[t]);
  if (frames.some((d) => !d))
    throw Error(
      dual
        ? "암영상과 두 방향의 빈 유리·시편 파일 5개를 모두 지정하세요."
        : "암영상과 56°의 빈 유리·시편 파일 3개를 지정하세요.",
    );
  const { width, height, peak } = frames[0]!;
  if (
    !frames.every(
      (v) =>
        v?.width === width && v.height === height && v.peak === peak && v.array.length === width * height,
    )
  )
    throw Error("모든 영상의 크기와 명암 최댓값이 일치해야 합니다.");
  const a = frames.map((f) => f!.array);
  const size = width * height;
  const pixels = new Float32Array(size * 4);
  let low = 0,
    high = 0,
    invalid = 0,
    saturated = 0,
    weak = 0,
    outside = 0;
  for (let i = 0; i < size; i++) {
    const dark = a[0][i],
      ref = a[1][i] - dark,
      seen = a[2][i] - dark;
    const second = dual ? a[3][i] - dark : 0,
      cross = dual ? a[4][i] - dark : 0;
    const r = seen / ref,
      s = dual ? cross / second : 0,
      total = (seen + cross) / (ref + second);
    let bounds = null;
    if (a.some((row) => row[i] >= peak)) saturated++;
    else if (ref < peak * 0.05 || (dual && second < peak * 0.05)) weak++;
    else {
      bounds = areaFor(r, s, total, delta, dual);
      if (!bounds) outside++;
    }
    // Unusable points remain unknown over the entire allowed [0,1].
    if (!bounds) {
      invalid++;
      high++;
      pixels[4 * i] = -1;
      continue;
    }
    pixels[4 * i] = bounds.low;
    pixels[4 * i + 1] = bounds.high;
    pixels[4 * i + 2] = r;
    pixels[4 * i + 3] = s;
    low += bounds.low;
    high += bounds.high;
  }
  if (invalid === size) throw Error("판정할 수 있는 화소가 없습니다. 노출과 기준, 시편의 재질을 확인하세요.");
  const unit = xPitch * yPitch * 1e-6;
  return {
    low: low * unit,
    high: high * unit,
    area: size * unit,
    width,
    height,
    saturated,
    weak,
    outside,
    invalid,
    pixels,
    peak,
    dual,
    delta,
    xPitch,
    yPitch,
  };
}

export function report(out: ReturnType<typeof analyze>) {
  const { dual, width, height, delta, xPitch, yPitch, saturated, weak, outside, low, high, area } = out;
  return (
    [
      "exposures,width_px,height_px,tolerance,pitch_x_um,pitch_y_um,saturated_px,low_ref_px,unmatched_px,total_mm2,min_below_25nm_mm2,max_up_to_5nm_mm2",
      [dual ? 2 : 1, width, height, delta, xPitch, yPitch, saturated, weak, outside, area, low, high].join(
        ",",
      ),
    ].join("\n") + "\n"
  );
}
