"use client";
import { useState, useEffect, useRef } from "react";
import { Metrics, Choice } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { F } from "../../memory/model";
import { fold, encode, level, measure, percent, type Pin, type Bitmap } from "./model";
import s from "../loupe.module.css";
const initial = [
  { x: 210, y: 31 },
  { x: 210, y: 125 },
  { x: 210, y: 79 },
];
const colors = ["#f1b1f2", "#80e7cf", "#ffaf76"];
const names = ["배경", "주상", "곁상"];
const model = fold(67, 0, 100);
function practice(filtered: boolean): Bitmap {
  const width = 600,
    height = 250;
  const data = new Uint8ClampedArray(width * height * 4);
  const gain = filtered ? model.power : model.raw;
  const t = filtered ? model.ghost : model.bare;
  const b = filtered ? model.extra : model.extra0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const k = (y * width + x) * 4;
      const band = (p: number) => Math.abs(p - y) < 9 && x > 55 && x < 550;
      const a = encode(0.008 + gain * (band(125) ? 1 : band(79) ? t : band(171) ? b : 0));
      data[k] = data[k + 1] = data[k + 2] = a;
      data[k + 3] = 255;
    }
  return { width, height, data };
}
function clamp(v: number, limit: number) {
  return Math.max(0, Math.min(limit - 1, Math.round(v)));
}
function storeCSV(text: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = "loupe-luminance.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 900);
}
function profile(image: Bitmap, point: Pin) {
  const a = Math.max(0, point.y - 100),
    b = Math.min(image.height - 1, point.y + 100);
  const rows = Array.from({ length: b - a + 1 }, (_, i) => level(image, point.x, i + a).Y);
  const data = rows
    .map((v, k) => (17 + (k / (b - a)) * 548).toFixed(3) + "," + (91 - 74 * Math.sqrt(v)).toFixed(3))
    .join(" ");
  return { data, line: 17 + (548 * (point.y - a)) / (b - a) };
}
export function Photo() {
  const [image, replace] = useState(() => practice(false)),
    [type, change] = useState("일반 거울 예시");
  const [index, edit] = useState(2),
    [pins, save] = useState(initial),
    [radius, set] = useState(2),
    [error, warn] = useState("");
  const stage = useRef<HTMLCanvasElement>(null),
    zoom = useRef<HTMLCanvasElement>(null),
    token = useRef(0);
  const point = pins[index];
  const [marked, mark] = useState([true, true, true]);
  const { samples, note: message, ratio: value } = measure(image, pins, radius);
  const note = marked.every(Boolean)
    ? message
    : "사진에서 " + names.filter((_, i) => !marked[i]).join("·") + " 위치를 지정하면 계산합니다.";
  const ratio = marked.every(Boolean) ? value : undefined;
  const { data, line } = profile(image, point);
  function example(filter: boolean) {
    mark([true, true, true]);
    token.current++;
    change(filter ? "필름을 댄 예시" : "일반 거울 예시");
    replace(practice(filter));
    save(initial);
    set(2);
    warn("");
    edit(2);
  }
  function move(x: number, y: number) {
    mark(marked.map((b, i) => i === index || b));
    save(pins.map((p, i) => (i === index ? { x: clamp(x, image.width), y: clamp(y, image.height) } : p)));
  }
  useEffect(() => {
    const ctx = stage.current?.getContext("2d");
    if (!ctx) return;
    const t = ctx.createImageData(image.width, image.height);
    t.data.set(image.data);
    ctx.putImageData(t, 0, 0);
  }, [image]);
  useEffect(() => {
    const ctx = zoom.current?.getContext("2d");
    if (!ctx || !stage.current) return;
    ctx.fillStyle = "#141a1e";
    ctx.fillRect(0, 0, 248, 248);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(stage.current, point.x - 15, point.y - 15, 31, 31, 0, 0, 248, 248);
    ctx.strokeStyle = colors[index];
    ctx.lineWidth = 2;
    ctx.strokeRect((15 - radius) * 8, (15 - radius) * 8, (2 * radius + 1) * 8, (2 * radius + 1) * 8);
  }, [image, index, point, radius]);
  async function load(file?: File) {
    if (!file) return;
    const who = ++token.current;
    warn("");
    let bitmap: ImageBitmap | undefined;
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 32 * 1024 * 1024) throw Error();
      bitmap = await createImageBitmap(file);
      if (who !== token.current) return;
      const w = bitmap.width,
        h = bitmap.height;
      if (Math.min(w, h) < 31 || Math.max(w, h) > 5200 || w * h > 18000000) throw Error();
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d", { colorSpace: "srgb" });
      if (!g) throw Error();
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      g.drawImage(bitmap, 0, 0);
      const frame = g.getImageData(0, 0, w, h);
      change("내 사진");
      replace(frame);
      save(initial.map((p) => ({ x: clamp((p.x * w) / 600, w), y: clamp((p.y * h) / 250, h) })));
      mark([false, false, false]);
      edit(0);
      warn("");
    } catch {
      if (who === token.current)
        warn(
          "사진을 읽지 못해 이전 화면을 유지합니다. 가로·세로 31~5,200픽셀, 1,800만 화소·32 MiB 이하인 JPG, PNG, WebP로 잘라 주세요.",
        );
    } finally {
      bitmap?.close();
    }
  }
  const W = image.width,
    H = image.height;
  const zoomSize = Math.max(2 * radius + 1, 0.032 * W);
  const csv = [
    "type,zone,x,y,count,mean_Y,sd_Y,clipped,ghost_main,notes",
    ...samples.map((a, i) => [type, names[i], a?.x, a?.y, a?.n, a?.mean, a?.sd, a?.clip, ratio ?? "", note].join(",")),
  ].join("\n");
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>{type}</b>
        <span>
          {W} × {H} px
        </span>
      </div>
      <label>
        사진 열기 · 이 브라우저에서만 계산
        <input
          type="file"
          aria-label="표적 사진"
          accept="image/png,image/webp,image/jpeg"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <div className="picks">
        <button onClick={() => example(false)}>거울 예시</button>
        <button onClick={() => example(true)}>필름 예시</button>
      </div>
      {error && (
        <p role="status" className={s.note}>
          {error}
        </p>
      )}
      <div className="picks">
        {names.map((n, i) => (
          <button aria-pressed={index === i} key={n} onClick={() => edit(i)}>
            {n} 선택
          </button>
        ))}
      </div>
      <div style={{ position: "relative", marginBottom: 14 }}>
        <canvas
          ref={stage}
          width={W}
          height={H}
          aria-label="세 측정 지점을 선택하는 원본 사진"
          style={{ display: "block", width: "100%", height: "auto", cursor: "crosshair" }}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            move(((e.clientX - r.left) / r.width) * W - 0.5, ((e.clientY - r.top) / r.height) * H - 0.5);
          }}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          aria-hidden="true"
        >
          {pins.map((p, i) => (
            <g key={i}>
              <circle
                cx={p.x + 0.5}
                cy={p.y + 0.5}
                r={zoomSize * 0.55}
                fill="none"
                stroke={colors[i]}
                strokeWidth={W * (index === i ? 0.004 : 0.0018)}
              />
              <text
                x={p.x + zoomSize * 0.8}
                y={p.y + W * 0.008}
                fontSize={W * 0.023}
                fill={colors[i]}
                stroke="black"
                strokeWidth={W * 0.006}
                paintOrder="stroke"
              >
                {names[i]}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className={s.split}>
        <div>
          <Choice
            name="측정 사각형"
            value={String(radius)}
            options={{ 0: "1 × 1 px", 1: "3 × 3 px", 2: "5 × 5 px", 4: "9 × 9 px" }}
            onChange={(v) => set(+v)}
          />
          <div className={s.money}>
            {(["x", "y"] as const).map((n, i) => (
              <label key={n}>
                {names[index]} {n}
                <input
                  type="number"
                  aria-label={"좌표 " + n}
                  min="0"
                  step="1"
                  max={(i ? H : W) - 1}
                  value={point[n]}
                  onChange={(e) => move(i ? point.x : +e.target.value, i ? +e.target.value : point.y)}
                />
              </label>
            ))}
          </div>
          <div className="picks">
            {["왼쪽", "위", "아래", "오른쪽"].map((n, i) => (
              <button
                key={n}
                aria-label={n + " 한 픽셀"}
                onClick={() => move(point.x + [-1, 0, 0, 1][i], point.y + [0, -1, 1, 0][i])}
              >
                {["←", "↑", "↓", "→"][i]}
              </button>
            ))}
          </div>
          <svg
            viewBox="0 0 582 116"
            className={s.plot}
            role="img"
            aria-label="선택한 위치 위아래 세로선의 밝기 제곱근 분포"
          >
            <path d={`M${line} 9V93`} stroke={colors[index]} strokeWidth="2" />
            <polyline points={data} fill="none" stroke="#dee6f1" strokeWidth="2" />
            <text x="17" y="110">
              위쪽
            </text>
            <text x="565" y="110" textAnchor="end">
              아래쪽
            </text>
          </svg>
        </div>
        <div>
          <canvas
            ref={zoom}
            width="248"
            height="248"
            style={{
              display: "block",
              width: "100%",
              maxWidth: 248,
              margin: "0 auto",
              height: "auto",
              cursor: "crosshair",
            }}
            aria-label="31픽셀 세부 확대에서 위치 미세 조정"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              move(
                point.x + Math.floor((31 * (e.clientX - r.left)) / r.width) - 15,
                point.y + Math.floor((31 * (e.clientY - r.top)) / r.height) - 15,
              );
            }}
          />
          <p className={s.small}>
            31 × 31 픽셀 확대 · 사각형만 평균합니다. 그래프는 선택한 열에서 위아래 최대 100픽셀의 √Y입니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["곁상 / 주상", ratio == null ? "보류" : percent(ratio)],
          ["측정 위치", names[index]],
          ["표본 수", String((2 * radius + 1) ** 2), "px"],
        ]}
      />
      <p role="status" className={s.note}>
        {note}
      </p>
      <Grid
        heads={["측정", "평균 Y", "표준편차", "끝값 픽셀"]}
        rows={samples.map((a, i) => [names[i], a ? F(a.mean, 5) : "—", a ? F(a.sd, 5) : "—", a ? a.clip : "—"])}
      />
      <button className="btn" disabled={!marked.every(Boolean)} onClick={() => storeCSV(csv)}>
        측정값 CSV 저장
      </button>
    </div>
  );
}
