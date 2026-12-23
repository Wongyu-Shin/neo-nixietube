/** Dry-run the blind contour reader on a rasterized A4 sheet. Requires Poppler. */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { detect, locate, crossings } from "../web/app/gallium/transit/measure/pixels.ts";
const prefix = "web/public/lab/metal-transit-";
const poses = [];
for (const dpi of [600, 900]) {
  for (const tag of ["held", "free"]) {
    const hz = tag === "held" ? 10 : 25;
    const pgm = execFileSync("pdftoppm", ["-gray", "-r", String(dpi), "-singlefile", prefix + tag + ".pdf"], {
      maxBuffer: 128e6,
    });
    const header = /^P5\s+(\d+) (\d+)\s+255\n/.exec(pgm.subarray(0, 90).toString("ascii"));
    if (!header) throw Error("PGM");
    const width = Number(header[1]),
      height = Number(header[2]);
    const data = pgm.subarray(header[0].length);
    const p = dpi / 25.4;
    if (width * height !== data.length || Math.abs(width - 210 * p) > 1 || Math.abs(height - 297 * p) > 1)
      throw Error("A4");
    const w = Math.round(13.5 * p),
      h = Math.round(11.2 * p);
    const crop = new Uint8Array(w * h);
    const rows = [];
    for (let i = 0; i < 48; i++) {
      const x = p * (30 + 30 * (i % 6)),
        y = p * (60 + 24 * Math.floor(i / 6));
      const l = Math.round(x - w / 2),
        u = Math.round(y - h / 2);
      for (let j = 0; j < h; j++) {
        const start = (j + u) * width + l;
        crop.set(data.subarray(start, start + w), j * w);
      }
      const c = { cx: x - l, cy: y - u, pitch: p, depth: 155 };
      const edges = detect(w, h, crop, c);
      const { mid } = locate(edges, c);
      rows.push({ ms: (i * 1000) / hz, mid });
    }
    const g = crossings(rows);
    console.log(tag, dpi, g.ratio, g.sweep, g.tail);
    poses.push({ tag, dpi, hz, ratio: g.ratio, sweep: g.sweep, tail: g.tail });
    writeFileSync(
      prefix + "paper-" + tag + "-" + dpi + ".csv",
      ["ms,mid", ...rows.map((r) => r.ms + "," + r.mid.toFixed(7))].join("\n") + "\n",
    );
  }
}
writeFileSync("web/app/gallium/transit-paper.json", JSON.stringify(poses) + "\n");
