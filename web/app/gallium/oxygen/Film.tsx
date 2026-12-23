"use client";
import { useState, useEffect, useRef, useId } from "react";
import { base } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import { F } from "../memory/model";
import v from "../orbit/drum.module.css";
import { data, seconds, last, choose, indexMap, amount, inventory, crossing, display, time } from "./model";
const ink = "#ffb373",
  teal = "#71ddd9";
const fmt = (x: number, n = 2) => (x && Math.abs(x) < 10 ** -n ? x.toExponential(2) : F(x, n));
const p = (x: number) => F(100 * x, 1) + "%";
const fractions = [0, 0.00001, 0.0001, 0.001, 0.01, 0.05, 0.1, 0.2, 0.5, 0.8, 1];
const lab = Object.fromEntries(fractions.map((x) => [x, 100 * x + "%"]));
type Trial = ReturnType<typeof choose>;
function FilmMap({ active, i, ratio }: { active: Trial; i: number; ratio: number }) {
  const [file, save] = useState<Uint8Array>(),
    [failed, fail] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(base + "/lab/metal-oxygen.bin", { signal: ctl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.arrayBuffer();
      })
      .then((b) => {
        const t = new Uint8Array(b);
        indexMap(t, 0, 0);
        if (!ctl.signal.aborted) save(t);
      })
      .catch(() => {
        if (!ctl.signal.aborted) fail(true);
      });
    return () => ctl.abort();
  }, []);
  const { layers, pixels, width } = data;
  const hs = data.slots[active.mode === "passive" ? 0 : i];
  const hmax = Math.max(...hs);
  const r0 = width[active.ring];
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !file) return;
    const field = indexMap(file, active.offset, i);
    const w = 930,
      h = 245;
    const img = ctx.createImageData(w, h);
    for (let x = 0; x < w; x++) {
      const k = Math.round(((pixels - 1) * x) / (w - 1));
      const limit = (hs[k] * h) / hmax;
      for (let y = 0; y < limit; y++) {
        const j = Math.min(layers - 1, Math.floor(((y + 0.5) * layers) / limit));
        const t = field[k + j * pixels] / 255;
        img.data.set([19 + 65 * t, 37 + 188 * t, 55 + 153 * t, 255], (y * w + x) * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [file, active, i, hs, layers, pixels, hmax]);
  const left = (100 - r0 / 2) * 2.2 + 24,
    right = (100 + r0 / 2) * 2.2 + 24;
  const id = useId().replaceAll(":", "");
  const line = hs
    .map((h, k) => (k ? "L" : "M") + (24 + (440 * k) / (pixels - 1)) + "," + (52 + (116 * h) / hmax))
    .join(" ");
  return (
    <>
      <svg
        className={v.diagram}
        role="img"
        aria-label="위로는 유리, 아래로는 금속입니다. 그 사이 오일의 청록색은 초기 용존 산소 중 남은 비율입니다."
        viewBox="0 0 488 226"
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#a2a7a8" />
            <stop offset=".4" stopColor="#515b66" />
            <stop offset="1" stopColor="#171f28" />
          </linearGradient>
        </defs>
        <text className={v.name} x={24} y={19}>
          유리면
        </text>
        <text x="464" y="19" textAnchor="end">
          가장 두꺼운 곳 {F(hmax, 2)} µm
        </text>
        <rect x="24" y="30" width="440" height="22" rx="2" fill="#657784" opacity=".68" />
        <rect x="24" y="52" width="440" height="138" fill="#142438" />
        <path d={line + " L464,189 L24,189Z"} fill={"url(#" + id + ")"} />
        <foreignObject x="24" y="52" width="440" height="116">
          <canvas
            ref={ref}
            width={930}
            height={245}
            aria-hidden
            style={{ width: "100%", height: "100%", display: "block" }}
          />
        </foreignObject>
        <path d={line} fill="none" stroke={active.mode === "all" ? ink : "#efeff1"} strokeWidth="2" />
        <path d={"M" + left + ",36V181H" + right + "V36"} fill="none" stroke={ink} strokeDasharray="4 3" />
        <path d={"M" + left + ",182H" + right} stroke={ink} strokeWidth="3" />
        <text x="244" y="211" textAnchor="middle" className={v.gold}>
          폭 {F(r0, 2)} µm
        </text>
        <text x="24" y="211">
          −100 µm
        </text>
        <text x="464" y="211" textAnchor="end">
          +100 µm
        </text>
        <text x="38" y="182" className={v.name}>
          금속
        </text>
      </svg>
      <p className={v.caption}>
        {failed ? (
          "산소 지도 파일을 불러올 수 없습니다. 아래 수치와 그래프는 그대로 확인할 수 있습니다."
        ) : file ? (
          <>
            반지름 {F(data.r, 1)} µm 기준 좌우 100 µm입니다. 두께는 모양이 보이게 매 시각 확대했습니다. 짙은 남색은
            고갈, <span style={{ color: teal }}>청록색</span>은 시작 농도 {fmt(data.C0 * ratio)} mmol/L입니다. 점선은
            양을 합산하는 고리입니다.{" "}
            {active.mode === "all" ? "금속 표면 전체가 산소를 소비합니다." : "금속의 표시된 구간만 산소를 소비합니다."}
          </>
        ) : (
          "산소 농도 지도를 읽는 중입니다."
        )}
      </p>
    </>
  );
}

function History({ a, b, i, factor }: { a: Trial; b: Trial; i: number; factor: number }) {
  const scale = Math.max(0.05, factor * a.nm[last], factor * b.nm[last], 0.55);
  const x = (k: number) => 46 + 207 * seconds[k];
  const y = (n: number) => 177 - (155 * n) / scale;
  return (
    <svg
      role="img"
      className={v.diagram}
      aria-label="넓은 고리와 좁은 고리에 도달한 단위면적당 누적 산소량의 환산 두께"
      viewBox="0 0 488 218"
    >
      {[scale, scale / 2, 0].map((n) => (
        <g key={n}>
          <path d={"M46," + y(n) + "H460"} stroke="#334350" />
          <text x="40" y={y(n) + 4} textAnchor="end">
            {F(n, 2)}
          </text>
        </g>
      ))}
      <path d={"M46," + y(0.5) + "H460"} stroke="#c8c8ca" strokeDasharray="5 4" />
      <text x={450} y={y(0.5) - 4} textAnchor="end" style={{ fontSize: 12 }}>
        0.5 nm
      </text>
      {[a, b].map((v, j) => (
        <g key={j}>
          <path
            d={seconds.map((_, k) => (k ? "L" : "M") + x(k) + "," + y(v.nm[k] * factor)).join(" ")}
            stroke={j ? ink : teal}
            strokeDasharray={j ? undefined : "7 3"}
            strokeWidth="2.3"
            fill="none"
          />
          <circle r={4.4} cx={x(i)} cy={y(v.nm[i] * factor)} fill={j ? ink : teal} />
        </g>
      ))}
      <path d={"M" + x(i) + ",20V177"} stroke="#d6d8db" opacity=".68" />
      {[0, 0.5, 1, 1.5, 2].map((t) => (
        <text key={t} x={46 + 207 * t} y="199" textAnchor="middle">
          {t}초
        </text>
      ))}
    </svg>
  );
}

export function Oxygen() {
  const [mode, setMode] = useState("ring"),
    [D, diff] = useState("2000"),
    [r, setR] = useState("1"),
    [i, frame] = useState(seconds.indexOf(0.55)),
    [sat, setSat] = useState("1");
  const a = choose(0, mode, +D),
    b = choose(1, mode, +D),
    which = +r ? b : a;
  const ratio = Number(sat),
    eq = which.nm[i] * ratio,
    mg = amount(+r, eq),
    br = crossing(which.nm, ratio);
  return (
    <div className={v.lab}>
      <Choice name="산소를 소비하는 곳과 속도" options={display} value={mode} onChange={setMode} />
      <Choice
        name="집계할 고리"
        options={{ 0: "넓은 고리 · 76.64 µm", 1: "좁은 고리 · 3.65 µm" }}
        value={r}
        onChange={setR}
      />
      <Choice
        name="확산계수 D (10⁻⁹ m²/s)"
        options={{ 500: "0.5 · 느린 경우", 2000: "2 · 공기 실험 참조", 4000: "4 · 빠른 경우" }}
        value={D}
        onChange={diff}
      />
      <Choice
        name="공기 포화 대비 처음 농도"
        options={Object.fromEntries(Object.entries(lab).filter(([k]) => +k > 0))}
        value={sat}
        onChange={setSat}
      />
      <FilmMap active={which} i={i} ratio={ratio} />
      <Range name="방향 전환 후 시각" value={i} onChange={frame} min={0} max={last} format={(n) => time(seconds[n])} />
      <div className="picks">
        {[0, 0.001, 0.1, 0.55, 1.713, 2].map((t) => (
          <button type="button" key={t} aria-pressed={seconds[i] === t} onClick={() => frame(seconds.indexOf(t))}>
            {time(t)}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          [time(seconds[i]) + "까지 누적", fmt(mg.pmol, 3), "pmol"],
          ["고리 투영 면적", F(mg.area, 4), "mm²"],
          ["단위면적당 환산", fmt(eq, 3), "nm"],
          ["처음의 틈만 소비", fmt(which.stock * data.nm * ratio, 3), "nm"],
        ]}
      />
      <p className={v.caption}>
        <span style={{ color: teal }}>넓은 고리 · 점선 {fmt(a.nm[i] * ratio, 3)} nm</span>　
        <span style={{ color: ink }}>좁은 고리 · 실선 {fmt(b.nm[i] * ratio, 3)} nm</span>
      </p>
      <History a={a} b={b} i={i} factor={ratio} />
      <p className={v.note}>
        {br
          ? "선택한 고리에 0.5 nm 상당량이 처음 공급되는 구간은 " + time(br[0]) + " ~ " + time(br[1]) + "입니다."
          : "이 조건에서는 처음 2초 동안 0.5 nm 상당량에 이르지 못합니다."}{" "}
        실제로 생기는 막의 두께와 접촉 전하는 각각 별도 측정량입니다.
      </p>
    </div>
  );
}

export function Stock() {
  const [sat, S] = useState("1"),
    [vapor, V] = useState(0),
    [alpha, A] = useState(28);
  const t = inventory(Number(sat), vapor, 0.01 * alpha);
  return (
    <div className={v.lab}>
      <Choice name="처음 용존량" value={sat} onChange={S} options={lab} />
      <Range name="남은 공기 방울" value={vapor} onChange={V} min={0} max={100} unit="µL" />
      <Range name="순수 산소 분젠 계수" value={alpha} onChange={A} min={20} max={34} unit="부피%" />
      <Metrics
        items={[
          [F(t.v, 3) + " mL 오일", fmt(t.dissolved, 2), "nmol"],
          ["공기 방울", fmt(t.bubble, 2), "nmol"],
          ["0.5 nm 한 겹", F(t.shell, 3), "nmol"],
          ["두 저장량의 합", fmt(t.skins, 1), "겹 상당"],
        ]}
      />
      <p className={v.caption}>
        합금과 만나기 직전에 녹아 있던 산소와 공기 방울이 처음에 가진 산소를 합칩니다. 그 뒤 기체와 오일 사이에서
        재분배돼도 닫힌 계의 총량은 같습니다. 1 nmol은 1,000 pmol입니다.
      </p>
    </div>
  );
}
