"use client";
import { useState, useRef, useEffect } from "react";
import { base } from "../../lab/ui";
import { Switch, f } from "../tilt/Chart";
import { Metrics, Range } from "../../study/Controls";
import { layers, unpack, field, readPoint, type Layer, type Key, type Raster } from "./cut";
import fields from "./fields.json";
import css from "./slate.module.css";
import s from "../loupe/loupe.module.css";
const positions = { "7": "중간 판독", mid: "도착 후 가운데", "30": "도착한 방울" };
const sensors = { window: "가운데 선", whole: "긴 봉", empty: "빈 관" };
const voltages = { uniform: "고른 전하", pair: "반대 두 띠" };

function pixel(v: number, t: number, border: boolean) {
  if (!t) return [196, 163, 116];
  const k = Math.max(-1, Math.min(1, v)),
    sign = k >= 0,
    weight = Math.sqrt(Math.abs(k));
  const color = sign ? [255, 151, 66] : [66, 205, 253];
  const a = [14, 25, 40];
  return color.map(
    (c, i) =>
      Math.round((1 - weight) * a[i] + weight * c) * (border ? 0.72 : 1) + (border ? 55 : t === 2 ? 5 : 0),
  );
}
function Cross({ r, k }: { r: Raster; k: Layer }) {
  const [col, x] = useState(0.42),
    [row, y] = useState(0.57);
  const [range, scale] = useState<"auto" | "common">("common");
  const { nx, nz } = r.m;
  const mv = k === "uniform" || k === "pair";
  const max =
    range === "auto" ? r.m.scale[r.m.layers.indexOf(k)] : k === "uniform" ? 410 : k === "pair" ? 60 : 1;
  const unit = mv ? "V" : "pC/pC";
  const xi = Math.round(col * (nx - 1)),
    yi = Math.round(row * (nz - 1)),
    j = yi * nx + xi;
  const cv = useRef<HTMLCanvasElement>(null);
  const value = readPoint(r, k, j);
  const meta = (r.m.fields as Record<string, { drop: number }>)[k];
  useEffect(() => {
    const c = cv.current?.getContext("2d");
    if (!c) return;
    const p = c.createImageData(nx, nz);
    const values = field(r, k);
    for (let i = 0; i < r.n; i++) {
      const t = r.tag[i],
        edge = (i >= nx && r.tag[i - nx] !== t) || (i % nx !== 0 && r.tag[i - 1] !== t);
      p.data.set([...pixel(values[i] / max, t, edge), 255], i * 4);
    }
    c.putImageData(p, 0, 0);
    c.strokeStyle = "#fff";
    c.lineWidth = 1;
    c.beginPath();
    c.arc(xi + 0.5, yi + 0.5, 4, 0, Math.PI * 2);
    c.moveTo(xi - 8, yi + 0.5);
    c.lineTo(xi + 9, yi + 0.5);
    c.moveTo(xi + 0.5, yi - 8);
    c.lineTo(xi + 0.5, yi + 9);
    c.stroke();
  }, [xi, yi, r, k, max, nx, nz]);
  const amount = (v: number | null) =>
    v === null ? "—" : Math.abs(v) > 0 && Math.abs(v) < 0.0005 ? v.toExponential(2) : f(v, mv ? 3 : 5);
  const hit = (u: number) => Math.max(0, Math.min(1, u));
  return (
    <>
      <div className={css.map}>
        <canvas
          ref={cv}
          width={nx}
          height={nz}
          aria-label={layers[k] + " 단면, 클릭 또는 아래 슬라이더로 자세히 읽기"}
          role="img"
          onPointerDown={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            x(hit((e.clientX - box.left) / box.width));
            y(hit((e.clientY - box.top) / box.height));
          }}
        />
      </div>
      <div className={css.scale}>
        <span>−{amount(max)}</span>
        <i />
        <span>
          +{amount(max)} {unit}
        </span>
      </div>
      <Switch
        name="색 범위"
        options={{ common: "전극끼리 같은 범위", auto: "이 화면에 맞춤" }}
        value={range}
        change={scale}
      />
      <p className={s.note}>
        청색은 음수, 주황색은 양수, 가운데 짙은 남색은 0입니다. 작은 차이가 보이도록 크기의 제곱근으로 색을
        입혔습니다. 밝은 경계선은 재료가 바뀌는 곳입니다. 황토색은 전극과 그 안에서 계산을 생략한 부분입니다.
      </p>
      <div className={s.two}>
        <Range
          name="가로 X"
          min={0}
          max={nx - 1}
          onChange={(i) => x(i / (nx - 1))}
          value={xi}
          format={(i) => f(r.m.x + r.m.step * i, 3)}
          unit="mm"
        />
        <Range
          name="높이 Z"
          min={0}
          max={nz - 1}
          onChange={(i) => y(1 - i / (nz - 1))}
          value={nz - 1 - yi}
          format={(i) => f(r.m.top - r.m.step * (nz - 1 - i), 3)}
          unit="mm"
        />
      </div>
      <Metrics
        items={[
          [value.name, amount(value.value), value.value === null ? "" : unit],
          [mv ? "방울 전위" : "방울 감도", amount(meta.drop), unit],
          ["한 칸의 길이", 50, "µm"],
        ]}
      />
      {mv && (
        <p className={s.note}>
          {value.ex === null
            ? "계산 경계나 재료가 달라지는 곳은 전기장 차분을 생략합니다."
            : "화살표로 그린다면 전기장은 가로 " +
              amount(value.ex) +
              " V/mm, 위쪽 " +
              amount(value.ez) +
              " V/mm 성분을 갖습니다. 이 단면과 수직인 성분은 빠져 있습니다."}
        </p>
      )}
    </>
  );
}

export function Sections() {
  const [position, choose] = useState<keyof typeof positions>("mid");
  const [mode, pick] = useState<keyof typeof sensors>("window"),
    [key, set] = useState<Layer>("pair");
  const [loaded, save] = useState<Raster | null>(null),
    [error, fail] = useState("");
  const name = (mode + position) as Key;
  const [revision, rerun] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const open = async () => {
      const a = await fetch(base + "/optics/" + fields[name].file, { signal: controller.signal });
      if (!a.ok) throw Error();
      const data = unpack(name, await a.arrayBuffer());
      if (!controller.signal.aborted) {
        save(data);
        fail("");
      }
    };
    open().catch(() => {
      if (!controller.signal.aborted) fail(name);
    });
    return () => controller.abort();
  }, [name, revision]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>유리관의 긴 축을 지나는 단면</b>
        <span>맨유리 · 0.22 g</span>
      </div>
      <Switch
        name="관 안의 전극"
        options={sensors}
        value={mode}
        change={(m) => {
          if (m !== "window" && key !== "uniform" && key !== "pair") set("pair");
          pick(m);
        }}
      />
      <Switch name="단면 위치" options={positions} value={position} change={choose} />
      {mode === "window" ? (
        <Switch name="물리량" options={layers} value={key} change={set} />
      ) : (
        <Switch
          name="물리량"
          options={voltages}
          value={key === "uniform" ? "uniform" : "pair"}
          change={set}
        />
      )}
      <p className={s.note}>
        {position === "mid"
          ? "방울 중심이 +30 mm에 도착한 뒤, 방울이 지나간 −12~+12 mm 구역입니다. 방울은 화면 오른쪽 밖에 있습니다."
          : "방울 중심 " +
            (position === "7" ? "+7" : "+30") +
            " mm 주위의 좌우 10 mm입니다. 두 관 중 뒤쪽 관의 안팎을 봅니다."}
      </p>
      {error === name ? (
        <button
          className="btn"
          onClick={() => {
            fail("");
            rerun((v) => v + 1);
          }}
        >
          단면 다시 열기
        </button>
      ) : loaded?.id === name ? (
        <Cross r={loaded} k={key} />
      ) : (
        <p className={s.note} role="status">
          전기장 단면을 읽는 중입니다.
        </p>
      )}
    </div>
  );
}
