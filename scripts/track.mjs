/** Pixel-space check on rendered clips. Run from the repository root with Node 22.18+ and FFmpeg. */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { detect, plane } from "../web/app/gallium/track/pixel.ts";
import { velocity, statistics } from "../web/app/gallium/track/model.ts";
const load = (name) => JSON.parse(readFileSync("web/app/gallium/orbit-" + name + ".json", "utf8"));
const film = load("oil-view");
const A = 0.8 * load("oil").heat.find((x) => x.t === 25 && x.bias === 0 && x.rear === 1).nominal;
const round = (n) => Number(n.toFixed(7));
async function evaluate(oil) {
  const name = oil ? "oildrum" : "orbit";
  const cam = { w: oil ? 1036 : 992, h: oil ? 648 : 620, B: film.amplitude, A, oil };
  const { w, h } = cam;
  const bytes = w * h;
  const path = "web/public/optics/" + name + "-flow.mp4";
  const exec = spawn(
    "ffmpeg",
    ["-nostdin", "-v", "error", "-i", path, "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const status = once(exec, "close");
  const points = [];
  let prev = Buffer.alloc(0);
  try {
    for await (const chunk of exec.stdout) {
      prev = Buffer.concat([prev, chunk]);
      while (prev.length >= bytes) {
        const pixels = prev.subarray(0, bytes);
        const found = detect(w, h, pixels, oil ? 67 : 29.5);
        points.push(found);
        prev = prev.subarray(bytes);
      }
    }
  } catch (e) {
    exec.kill();
    throw e;
  }
  const [exit] = await status;
  if (exit || prev.length) throw new Error("Incomplete video " + name);
  // Delay loading the reference positions until every frame was processed.
  const data = oil ? film.poses : load("cycle");
  if (data.length !== points.length) throw new Error("frame count");
  const ref = data.map(([x, y], i) => ({ t: i / 20, x, y }));
  const variants = [false, true, null].map((mode) => {
    const rows = points.map((p, i) => ({
      t: i / 20,
      ...plane(p, cam, mode === null ? (data[i][2] ?? 0) : 0, mode !== false),
    }));
    const metrics = statistics(rows, ref);
    const fit = velocity(rows, "orbit");
    return { metrics, fit, rows };
  });
  const baseline = velocity(ref, "orbit");
  const values = ref.map((q, i) => {
    const [px, py] = [points[i].x, points[i].y];
    const [a, b, c] = variants.map((k) => k.rows[i]);
    return [
      i,
      q.t,
      px,
      py,
      a.x,
      a.y,
      b.x,
      b.y,
      c.x,
      c.y,
      q.x,
      q.y,
      data[i][2] ?? 0,
      Math.hypot(q.x - b.x, q.y - b.y),
    ].map(round);
  });
  const hdr = "index,t,pixelX,pixelY,flatX,flatY,centralX,centralY,knownZX,knownZY,x,y,z,delta";
  writeFileSync(
    "web/public/lab/metal-orbit-pixels-" + name + ".csv",
    hdr + "\n" + values.map((row) => row.join(",")).join("\n") + "\n",
  );
  console.log(
    name,
    "Uref",
    baseline.u,
    variants.map((v) => [v.metrics.rms, v.metrics.max, v.fit.u, v.fit.misfit]),
  );
  return { name, cam, baseline, checks: variants.map((q) => ({ metrics: q.metrics, fit: q.fit })), values };
}
const a = await evaluate(false);
if (process.argv[2] !== "--first") {
  const b = await evaluate(true);
  writeFileSync(
    "web/app/gallium/orbit-pixels.json",
    JSON.stringify([a, b], (k, n) => (typeof n === "number" ? round(n) : n)) + "\n",
  );
}
