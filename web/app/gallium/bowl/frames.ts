export type Reel = "spin" | "roll";
export type Take = Reel | "past" | "combined" | "shell-bowl" | "shell-sheet";
export function indexes(buffer: ArrayBuffer, kind: Take) {
  const a = new DataView(buffer);
  const count = kind === "spin" ? 61 : kind === "roll" ? 97 : kind.startsWith("shell-") ? 81 : 151;
  const offset = 8 + (count + 1) * 4;
  if (
    a.byteLength <= offset ||
    a.getUint32(0) !== 0x4e424c31 ||
    a.getUint32(4, true) !== count ||
    a.getUint32(8, true) !== 0 ||
    a.getUint32(offset - 4, true) + offset !== a.byteLength
  )
    throw Error("영상의 크기가 다릅니다.");
  return Array.from({ length: count }, (_, i) => {
    const start = offset + a.getUint32(8 + 4 * i, true),
      end = offset + a.getUint32(12 + 4 * i, true);
    if (
      end <= start + 12 ||
      end > a.byteLength ||
      a.getUint32(start) !== 0x52494646 ||
      a.getUint32(start + 8) !== 0x57454250 ||
      a.getUint32(start + 4, true) + 8 !== end - start
    )
      throw Error("손상된 광학 장면입니다.");
    return [start, end] as const;
  });
}
export async function reel(kind: Take, base: string, signal: AbortSignal) {
  const file = kind.startsWith("shell-") ? kind : "bowl-" + kind;
  const response = await fetch(base + "/optics/" + file + ".bin", { signal });
  if (!response.ok) throw Error();
  const buffer = await response.arrayBuffer(),
    limits = indexes(buffer, kind);
  const cache = new Map<number, { url: string; frame: Promise<HTMLImageElement> }>();
  function expire(i: number) {
    const entry = cache.get(i);
    if (entry) {
      URL.revokeObjectURL(entry.url);
      cache.delete(i);
    }
  }
  function take(i: number) {
    if (cache.has(i)) return cache.get(i)!.frame;
    const [lo, hi] = limits[i];
    const url = URL.createObjectURL(new Blob([new Uint8Array(buffer, lo, hi - lo)], { type: "image/webp" }));
    const img = new Image();
    img.src = url;
    const entry = { url, frame: img.decode().then(() => img) };
    cache.set(i, entry);
    return entry.frame;
  }
  const trim = () => {
    for (const k of cache.keys()) expire(k);
  };
  if (signal.aborted) throw Error();
  signal.addEventListener("abort", trim, { once: true });
  let last = -1;
  return async (i: number) => {
    if (signal.aborted || !Number.isInteger(i) || i < 0 || i >= limits.length) throw Error();
    for (const k of cache.keys()) if (Math.abs(k - i) > 5) expire(k);
    const direction = last > i ? -1 : 1;
    last = i;
    const result = take(i);
    for (let j = 1; j <= 3; j++) {
      const step = i + direction * j;
      if (step >= 0 && step < limits.length) void take(step).catch(() => expire(step));
    }
    return result;
  };
}
