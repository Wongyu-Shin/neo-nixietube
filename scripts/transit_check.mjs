/** Read the moving silhouette before opening the numerical motion table. Node 22.18+ and FFmpeg. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { camera, detect, locate, crossings } from "../web/app/gallium/transit/measure/pixels.ts";

export async function recover(w, h, args, c = camera(w, h)) {
  const stream = spawn("ffmpeg", ["-nostdin", "-v", "error", ...args, "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const stop = once(stream, "close");
  const buffer = Buffer.alloc(w * h);
  let start = 0;
  const points = [];
  try {
    for await (const chunk of stream.stdout) {
      let offset = 0;
      while (offset < chunk.length) {
        const end = Math.min(chunk.length - offset, buffer.length - start);
        chunk.copy(buffer, start, offset, offset + end);
        start += end;
        offset += end;
        if (start === buffer.length) {
          const p = detect(w, h, buffer, c);
          points.push(p);
          start = 0;
        }
      }
    }
  } catch (e) {
    stream.kill();
    throw Error("frame " + points.length + ": " + String(e));
  }
  const [status] = await stop;
  if (status || start || points.length === 0) throw Error("incomplete file");
  return points;
}
const load = () => JSON.parse(readFileSync("web/app/gallium/transit-poses.json", "utf8"));
const round = (x) => +x.toFixed(7);
export function audit(c, points, tag, fps = 25) {
  const data = load()[tag];
  const pos = points.map((p, i) => {
    const ms = (i * 1000) / fps;
    const k = data.series.findIndex((r) => r[0] >= ms);
    if (k < 0) throw Error("no motion data");
    const A = data.series[Math.max(0, k - 1)],
      B = data.series[k],
      s = k ? (ms - A[0]) / (B[0] - A[0]) : 0;
    const ref = A[4] + s * (B[4] - A[4]);
    const front = locate(p, c, "front").mid;
    const bare = locate(p, c, "bare").mid;
    const { mid, upper, lower } = locate(p, c);
    return { ms, ref, mid, front, bare, upper, lower, err: mid - ref, ...p };
  });
  const checks = ["ref", "front", "bare", "mid"].map((method) => {
    const err = pos.map((row) => row[method] - row.ref);
    const rows = pos.map((row) => ({ ms: row.ms, mid: row[method] }));
    const before = err.slice(0, pos.findIndex((p) => p.ref >= 7) + 1);
    return {
      method,
      toSeven: before.length ? Math.max(...before.map((x) => Math.abs(x))) : null,
      rms: Math.sqrt(err.reduce((a, x) => a + x * x, 0) / err.length),
      max: Math.max(...err.map((x) => Math.abs(x))),
      bias: err.reduce((a, x) => a + x, 0) / err.length,
      gates: rows.at(-1).mid >= 7 ? crossings(rows) : null,
    };
  });
  return {
    tag,
    c,
    checks,
    points: pos.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, round(v)]))),
  };
}

async function main() {
  const pair = [];
  const width = 940,
    height = 752,
    c = camera(width, height);
  for (const tag of ["held", "free"]) {
    const p = await recover(width, height, ["-i", "web/public/optics/transit-" + tag + ".mp4"]);
    if (p.length !== load()[tag].frames) throw Error("frame count");
    const r = audit(c, p, tag);
    if (!r.checks.every((v) => v.gates)) throw Error("missing crossing");
    console.log(
      tag,
      p.length,
      r.checks.map((x) => [x.rms, x.max, x.gates.ratio]),
    );
    pair.push(r);
    const names = Object.keys(r.points[0]);
    writeFileSync(
      "web/public/lab/metal-transit-pixels-" + tag + ".csv",
      [names.join(","), ...r.points.map((row) => names.map((k) => row[k]).join(","))].join("\n") + "\n",
    );
  }
  writeFileSync("web/app/gallium/transit-pixels.json", JSON.stringify(pair) + "\n");
}
if (import.meta.main) await main();
