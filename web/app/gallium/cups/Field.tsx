"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import { base, Download } from "../../lab/ui";
import { Range, Metrics, Choice } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple } from "../tilt/Chart";
import { height, width, step, left, weight, unpack, pigment, toRatio, pose, material } from "./heat";
import map from "./map.json";
import weights from "./weights.json";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";

const offsets = [0, 2, 5, 10, 11, 15, 20, 25];
const colors = Array.from({ length: 245 }, (_, i) => pigment(i));
const zone = { all: "관 전체", head: "시편", entrance: "전극 입구", exit: "뒤쪽 끝" };
function load(a: Uint8Array, index: number) {
  try {
    return unpack(a, map.frames[index]);
  } catch {
    return null;
  }
}
export default function Field() {
  const [raw, read] = useState<Uint8Array>(),
    [error, setError] = useState(false);
  const [k, select] = useState<"glass" | "metal">("glass"),
    [i, move] = useState(map.stroke.indexOf(25)),
    [spot, set] = useState(4);
  const [zoom, focus] = useState<keyof typeof zone>("entrance"),
    [probe, pick] = useState([26, 0.15]);
  const [head, charge] = useState(230),
    [shaft, stain] = useState(80),
    [bias, vary] = useState(100);
  const cv = useRef<HTMLCanvasElement>(null);
  const ch = Number(k === "metal"),
    index = 2 * i + ch,
    x = map.stroke[i],
    frame = map.frames[index];
  const a = useMemo(() => (raw ? load(raw, index) : null), [raw, index]);
  useEffect(() => {
    const ctl = new AbortController(),
      signal = ctl.signal;
    fetch(base + "/lab/" + map.file, { signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const b = await r.arrayBuffer();
        if (!signal.aborted) read(new Uint8Array(b));
      })
      .catch(() => {
        if (!signal.aborted) setError(true);
      });
    return () => ctl.abort();
  }, []);
  const w = zoom === "all" ? width : 345;
  const off =
    zoom === "all"
      ? 0
      : Math.max(
          0,
          Math.min(
            width - w,
            Math.round(((zoom === "entrance" ? 26.25 : zoom === "exit" ? 74 : x + 1) - left) / step - w / 2),
          ),
        );
  const axis = left + off * step;
  const { seat } = pose(ch, x);
  const px = Math.min(w - 1, Math.max(0, Math.floor((probe[0] - axis) / step)));
  const py = Math.min(height - 1, Math.max(0, Math.floor(Math.abs(probe[1]) / step)));
  const v = a?.[py * width + off + px];
  const effect = v !== undefined ? weight(v, frame) : null;
  useEffect(() => {
    const el = cv.current;
    if (!el || !a) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = height * 2;
    const data = temp.getContext("2d")!;
    const image = data.createImageData(w, height * 2);
    for (let j = 0; j < 2 * height; j++)
      for (let i = 0; i < w; i++) {
        const code = a[(j < height ? height - j - 1 : j - height) * width + i + off];
        const pos = (w * j + i) * 4;
        image.data.set(colors[code], pos);
        image.data[pos + 3] = 255;
      }
    data.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.shadowBlur = 0;
    ctx.drawImage(temp, 0, 0, el.width, el.height);
    const X = (z: number) => ((z - axis) / step) * 3,
      Y = (r: number) => (height - r / step) * 3;
    const box = (z0: number, z1: number, r: number) => {
      ctx.strokeRect(X(z0), Y(r), X(z1) - X(z0), Y(-r) - Y(r));
    };
    ctx.shadowColor = "#002439";
    ctx.shadowBlur = 4;
    ctx.strokeStyle = "#e4fdff";
    ctx.lineWidth = 2.6;
    box(seat - 0.5, seat, ch === 0 ? 2 : 1.25);
    box(seat, seat + 26, 0.5);
    if (ch === 1) {
      ctx.strokeStyle = "#ffa872";
      box(seat - 0.6, seat - 0.5, 1.25);
    }
    for (const z of [30, 68])
      for (const r of [7, -4]) {
        ctx.strokeStyle = "#b9bbc6";
        ctx.strokeRect(X(z), Y(r), 60, 90);
      }
    for (const y of [height + py, height - py - 1]) {
      ctx.beginPath();
      ctx.arc(3 * px + 1.5, 3 * y + 1.5, 10, 0, Math.PI * 2);
      ctx.strokeStyle = "#080d1b";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }, [a, w, off, axis, seat, px, py, ch]);
  const b = weights.channels[ch],
    track = b.stem[spot],
    j = Math.round(x * 4);
  const D = (values: number[], scale: number) => values.map((z) => (z - values[0]) * scale);
  const h = D(b.head, head),
    rod = D(track, shaft),
    socket = D(b.drive, bias),
    sum = h.map((v, i) => v + rod[i] + socket[i]);
  const change = (m: typeof k) => {
    select(m);
    const sign = m === "glass" ? 1 : -1;
    charge(sign * 230);
    vary(sign * 100);
    stain(sign * (m === "glass" ? 80 : 100));
    set(m === "glass" ? 4 : 3);
  };
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>전극이 느끼는 비율</b>
        <span>한 칸 0.10 mm · 왼쪽이 중앙</span>
      </div>
      <Switch name="전극 선택" value={k} options={{ glass: "G · 유리", metal: "M · 금속" }} change={change} />
      <Switch name="확대할 곳" value={zoom} options={zone} change={focus} />
      <p className={s.note}>
        세로 관을 눕혔습니다. 왼쪽에서 오른쪽으로 이동합니다. 단면을 누르면 축을 기준으로 양쪽의 같은 위치를
        짚습니다.
      </p>
      <canvas
        ref={cv}
        className={u.map}
        width={3 * w}
        height={height * 6}
        aria-label="전극 감도 단면도. 아래 축 방향과 반경 조절로 위치를 고를 수 있습니다."
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          pick([
            axis + (step * w * (e.clientX - r.left)) / r.width,
            Math.abs(0.5 - (e.clientY - r.top) / r.height) * 2 * height * step,
          ]);
        }}
      />
      <div className={u.ends}>
        <span>{f(axis, 1)} mm</span>
        <span>{f(axis + w * step, 1)} mm</span>
      </div>
      <div className={u.bar} />
      <div className={u.ends}>
        <span>0.000001</span>
        <span>0.001</span>
        <span>0.5</span>
        <span>0.999</span>
        <span>0.999999</span>
      </div>
      {(error || !a) && (
        <p role="status">
          {error || raw
            ? "단면을 불러오지 못했습니다. 아래 그래프와 표는 계속 볼 수 있습니다."
            : "전기장 단면을 불러옵니다."}
        </p>
      )}
      <p className={u.read}>
        {v === undefined ? "" : material(v)}　<b>{effect === null ? "…" : toRatio(effect)}</b>　
        {v !== undefined && v <= 240 ? "색 눈금으로 근사한 값" : "도체의 경계값"}
      </p>
      <Range
        name="시편 위치"
        min={0}
        max={map.stroke.length - 1}
        value={i}
        format={(v) => String(map.stroke[v])}
        unit="mm"
        onChange={move}
      />
      <div className={c.actions}>
        {[0, 20, 25, 27, 49].map((z) => (
          <button
            key={z}
            onClick={() => {
              move(map.stroke.indexOf(z));
              focus("head");
              pick([z + (ch === 0 ? 1.2 : 0), 0.15]);
            }}
          >
            {z} mm
          </button>
        ))}
      </div>
      <div className={s.two}>
        <Range
          name="중앙에서 잰 거리"
          value={axis + (px + 0.5) * step}
          min={axis + 0.05}
          max={axis + (w - 0.5) * step}
          step={0.1}
          format={(v) => f(v, 2)}
          unit="mm"
          onChange={(v) => pick([v, probe[1]])}
        />
        <Range
          name="축에서 잰 반경"
          value={(py + 0.5) * step}
          min={0.05}
          max={8.05}
          step={0.1}
          format={(v) => f(v, 2)}
          unit="mm"
          onChange={(v) => pick([probe[0], v])}
        />
      </div>
      <p className={s.note}>
        가운데 감도가 0.5인 색을 기준으로 양끝을 넓게 펼쳤습니다. 하늘색 선은 유리 외곽입니다. 회색 차폐관,
        옅은 회색 홀더, 황금색 전극과 흰 방울은 재료 색으로 표시합니다.
      </p>
      <Choice
        name="막대에서 전하가 묻은 곳"
        value={String(spot)}
        options={Object.fromEntries(offsets.map((d, i) => [i, "시편 뒷면에서 " + d + " mm"]))}
        onChange={(v) => set(Number(v))}
      />
      <Metrics
        items={[
          ["시편 감도", f(b.head[j], 4)],
          ["막대 감도", f(track[j], 4)],
          ["홀더 결합", f(b.drive[j], 3), "pF"],
        ]}
      />
      <Plot
        title="처음 전하 1 단위가 이 위치에서 차지하는 몫"
        lines={[
          ["시편", warm, b.head],
          ["막대", cool, track],
        ]}
        x={weights.mm}
        domain={["0 mm", "49 mm"]}
        unit="비율"
        index={j}
        digits={3}
      />
      <div className={s.two}>
        <Range name="시편 순전하" min={-400} max={400} step={5} value={head} unit="fC" onChange={charge} />
        <Range
          name="막대 한 곳의 전하"
          min={-200}
          max={200}
          step={5}
          value={shaft}
          unit="fC"
          onChange={stain}
        />
      </div>
      <Range name="홀더 전위차" min={-100} max={100} step={1} value={bias} unit="mV" onChange={vary} />
      <Plot
        lines={[
          ["시편", warm, h],
          ["막대", cool, rod],
          ["홀더", purple, socket],
          ["합", "#ffffff", sum],
        ]}
        x={weights.mm}
        title="출발점에서 달라진 전하"
        domain={["0 mm", "49 mm"]}
        unit="fC"
        index={j}
      />
      <p className={s.note}>
        반대편 시편을 0으로 두고 한 채널만 계산했습니다.{" "}
        {ch === 0
          ? "유리 표면은 반경 1.212174 mm 안에 전하를 균일하게 놓았습니다."
          : "액체금속은 혼자 떠 있는 도체입니다."}{" "}
        전압 1 mV에 결합 용량 1 pF를 곱하면 전하 1 fC입니다.
      </p>
      <div className="actions">
        <Download file="metal-cups-weights.csv">197곳의 값 CSV</Download>
        <Download file="metal-cups-map.bin">단면 46장 BIN</Download>
      </div>
    </div>
  );
}
