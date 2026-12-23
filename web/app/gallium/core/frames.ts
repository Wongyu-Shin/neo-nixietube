export const movie =
  "https://upload.wikimedia.org/wikipedia/commons/4/4d/Micro-oxidized_non-wall-hanging_metal_gallium.webm";
export const sha = "6893577a63ffab722ac5a1d73e9f3c04e5df6ea053dd0044605d7f3cebc2e3c3";
export type Frame = {
  frame: number;
  tip: number;
  left: number;
  right: number;
  x: number;
  top: number;
  bottom: number;
  h: number;
};
export const frames: Frame[] = [
  [161, 25, 55, 137, 210, 202, 294, 246],
  [187, 40, 171, 288, 121, 221, 313, 280],
  [189, 54, 193, 305, 138, 197, 291, 269],
  [196, 86, 261, 397, 181, 100, 204, 178],
].map(([frame, tip, left, right, x, top, bottom, h]) => ({ frame, tip, left, right, x, top, bottom, h }));
export function measure(s: Frame, e: number) {
  const dx = (s.left + s.right) / 2 - s.tip,
    dy = s.bottom - s.top;
  if (
    !Object.values(s).every(Number.isFinite) ||
    !Number.isFinite(e) ||
    e < 0 ||
    dx < 0 ||
    s.right <= s.left ||
    dy <= 2 * e
  )
    throw Error("경계 또는 오차 폭을 확인하세요.");
  return {
    dx,
    dy,
    ratio: dx / dy,
    lo: Math.max(0, dx - 2 * e) / (dy + 2 * e),
    hi: (dx + 2 * e) / (dy - 2 * e),
  };
}
export async function confirmFile(file: Blob) {
  if (file.size !== 2522115) throw Error("지정한 원본 WebM 파일의 크기와 다릅니다.");
  const value = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const id = Array.from(new Uint8Array(value))
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  if (id !== sha) throw Error("분석한 영상과 다릅니다. 원본 파일인지 확인하세요.");
}
