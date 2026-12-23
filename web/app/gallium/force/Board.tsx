"use client";
import { useState, useMemo, useEffect, useRef, type PointerEvent, type KeyboardEvent } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { F, options } from "../memory/model";
import { bounds, cellNames, exact, judge, layers, small, wave, z, zero, w, eps } from "./model";
import { type Pattern, patterns, make, pixels, stroke, solve, formatMap } from "./map";
import { Trace } from "../charts";
import v from "../orbit/drum.module.css";
import c from "./force.module.css";
import { save } from "./files";

export function Stack({ cell, h }: { cell: number; h: number }) {
  const l = layers[cell],
    sealed = !!l.d;
  const head = 102 - 0.27 * h;
  const copper = "#cc8a5b",
    tint = "#47869b",
    edge = "#a2dced";
  const y = sealed ? 144 : 116;
  return (
    <svg
      className={v.diagram}
      viewBox="0 0 424 245"
      role="img"
      aria-label={cellNames[cell] + " 단면과 외부 전극에 유도되는 부호"}
    >
      <defs>
        <linearGradient id={"glass" + cell}>
          <stop stopColor={tint} />
          <stop offset=".58" stopColor="#8dadbe" />
          <stop offset="1" stopColor="#3c6d86" />
        </linearGradient>
      </defs>
      <rect
        x="10"
        y="116"
        width="266"
        height={sealed ? 28 : 91}
        rx="2"
        fill={"url(#glass" + cell + ")"}
        stroke={edge}
      />
      <rect x="10" y="207" width="266" height="11" fill={copper} />
      <g transform={"translate(0 " + head + ")"}>
        <rect x="56" y="-14" width="174" height="14" rx="1" fill="#cbd4dd" />
        <rect x="10" y="-13" width="42" height="13" fill="#7f8e9c" />
        <rect x="234" y="-13" width="42" height="13" fill="#7f8e9c" />
        <path d="M143 -16 V-31 M138 -26 L143 -31 L148 -26" strokeWidth="2" stroke="#e7edf3" fill="none" />
        <text x="288" y="-4" className={v.name}>
          힘을 읽는 판
        </text>
      </g>
      <path
        d={"M259 " + (head + 4) + " V112 m-4 -4 l4 4 l4 -4 M255 " + (head + 8) + " l4 -4 l4 4"}
        fill="none"
        stroke={edge}
      />
      <text x="288" y={(head + 116) / 2 + 4} className={v.blue}>
        {h} µm
      </text>
      {Array.from({ length: 8 }, (_, i) => {
        const X = 83 + i * 17;
        const pos = i % 4 < 2;
        return (
          <g key={i}>
            <path
              d={"M" + X + " " + (head + 6) + " V" + (y - 8)}
              stroke={pos ? "#ffac64" : "#85e3f1"}
              opacity=".6"
              strokeDasharray="2 4"
            />
            <text
              textAnchor="middle"
              x={X}
              y={y + 4}
              style={{
                fill: pos ? "#ffc282" : "#60defa",
                fontWeight: 900,
                stroke: "#152530",
                strokeWidth: 2.9,
                paintOrder: "stroke",
              }}
            >
              {pos ? "＋" : "−"}
            </text>
            <text textAnchor="middle" x={X} y={head - 2} style={{ fill: "#203039" }}>
              {pos ? "−" : "＋"}
            </text>
          </g>
        );
      })}
      <text x="288" y="137" className={v.name}>
        유리 {F(l.t * 1000, 0)} µm
      </text>
      <text x="288" y="168" className={v.gold}>
        남은 전하
      </text>
      <path d={"M215 " + y + " H246 L272 164 H282"} fill="none" stroke="#ffae67" />
      {sealed && (
        <text textAnchor="middle" x="140" y="187" className={v.name}>
          셀 내부 기체 {l.d} mm
        </text>
      )}
      <text x="288" y="218" className={v.name}>
        맞은편 전극
      </text>
      <text x="140" y="239" textAnchor="middle" className={v.tiny}>
        측정 원판 양쪽은 같은 전위의 고정판
      </text>
    </svg>
  );
}

export function Layers() {
  const [i, set] = useState(2),
    [h, gap] = useState(50),
    [p, period] = useState(1),
    [s, density] = useState(10);
  const l = layers[i],
    k = (2 * Math.PI) / p;
  const xx = Array.from({ length: 47 }, (_, i) => 20 + 5 * i);
  return (
    <div className={v.lab + " " + c.panel}>
      <Choice name="전하를 읽는 쪽" options={options(cellNames)} value={String(i)} onChange={(x) => set(+x)} />
      <Stack cell={i} h={h} />
      <p className={v.caption}>
        {l.d
          ? "유리 아랫면을 지나간 합금은 시야 밖으로 치우고 그 뒤의 전극과 센서를 접지합니다. 밀봉한 유리 윗면은 비어 있습니다."
          : "전하가 남은 유리 윗면을 직접 바라봅니다. 합금이 완전히 물러난 평평한 시험편과 뒷면 전극이 필요합니다."}{" "}
        층 두께는 읽기 쉽게 확대했습니다.
      </p>
      <div className={c.controls}>
        <Range name="금속판까지 거리" value={h} min={20} max={250} step={5} unit=" µm" onChange={gap} />
        <Range
          name="같은 부호 사이 주기"
          value={p}
          min={0.1}
          max={3}
          step={0.05}
          format={(x) => F(x) + " mm"}
          onChange={period}
        />
        <Range name="전하 밀도의 제곱평균제곱근" value={s} min={1} max={25} unit=" µC/m²" onChange={density} />
      </div>
      <Metrics
        items={[
          ["균일할 때 전달", z(100 * zero(h / 1000, l), 1), "%"],
          ["띠가 있을 때 전달", small(100 * w(k, h / 1000, l)), "%"],
          ["전기력", small(wave(h / 1000, p, s, l), 4), "mg"],
        ]}
      />
      <Trace
        label="주기가 같은 사인파에 대한 금속판 거리별 힘"
        x={xx}
        series={[
          { name: "선택한 구조", values: xx.map((x) => wave(x / 1000, p, s, l)) },
          {
            name: i ? "앞면" : "100 µm 밀봉창 · 내부 6 mm",
            values: xx.map((x) => wave(x / 1000, p, s, layers[i ? 0 : 2])),
          },
        ]}
        logarithm
        floor={1e-6}
        marker={xx.indexOf(h)}
        cursor={(x) => gap(xx[x])}
        unit="µm"
      />
      <p className={v.caption}>
        가로는 판의 거리, 세로는 힘의 크기입니다. 세로 한 칸은 일정한 배수를 뜻합니다. 같은 무늬가 옆으로 계속
        반복된다고 보고 32 mm²당 평균을 표시합니다. 그래프 하한은 0.000001 mg입니다.
      </p>
    </div>
  );
}

function paint(el: HTMLCanvasElement | null, arr: Float64Array, peak: number, pressure = false, cursor?: number[]) {
  if (!el) return;
  const ctx = el.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(pixels, pixels);
  for (let i = 0; i < arr.length; i++) {
    const s = Math.min(1, Math.abs(arr[i]) / peak);
    const alpha = pressure ? s * s : s;
    const rgb = pressure ? [255, 232, 165] : arr[i] < 0 ? [100, 223, 237] : [255, 164, 77];
    for (let k = 0; k < 3; k++) image.data[4 * i + k] = [16, 25, 36][k] * (1 - alpha) + alpha * rgb[k];
    image.data[4 * i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = "#e7fdff55";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.arc(64, 64, 63.2, 0, 2 * Math.PI);
  ctx.stroke();
  if (cursor) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cursor[0], cursor[1], cursor[2], 0, 2 * Math.PI);
    ctx.stroke();
  }
}
function Picture({ image, peak, pressure = false }: { image: Float64Array; peak: number; pressure?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => paint(ref.current, image, peak, pressure), [image, peak, pressure]);
  return (
    <canvas
      width={pixels}
      height={pixels}
      ref={ref}
      aria-label={pressure ? "제곱한 전기 압력 분포" : "금속판에서 읽은 부호별 전하 지도"}
    />
  );
}

export function Draw() {
  const [type, pick] = useState<Pattern>("wide"),
    [p, field] = useState<Float64Array>(() => make("wide"));
  const [cell, stack] = useState(2),
    [rho, level] = useState(10),
    [sign, tool] = useState(1),
    [r, brush] = useState(7);
  const [near, setNear] = useState(50),
    [far, setFar] = useState(150);
  const [custom, edit] = useState(false),
    [cursor, mark] = useState<number[] | undefined>();
  const ref = useRef<HTMLCanvasElement>(null),
    last = useRef<[number, number] | null>(null),
    draft = useRef<Float64Array | null>(null);
  const layer = layers[cell];
  const res = useMemo(() => solve(p, layer, [near / 1000, far / 1000]), [p, layer, near, far]);
  const A = useMemo(() => bounds(exact(near / 1000, layer)), [near, layer]);
  const B = useMemo(() => bounds(exact(far / 1000, layer)), [far, layer]);
  const [n, f] = res.points;
  const [err, setErr] = useState(0.03),
    [charge, setQ] = useState(2);
  const nearForce = n.mg * rho * rho,
    farForce = f.mg * rho * rho;
  const answer = judge(
    { mg: nearForce, error: err, background: 0 },
    { mg: farForce, error: err, background: 0 },
    A,
    B,
    Math.abs(n.q * rho) + charge,
  );
  const peak = Math.max(1e-10, n.field * eps);
  useEffect(() => paint(ref.current, p, 1.6, false, cursor && [...cursor, r]), [p, cursor, r]);
  function doStroke(e: PointerEvent<HTMLCanvasElement>, first = false) {
    if (!first && (!last.current || !draft.current || !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * pixels,
      y = ((e.clientY - top) / height) * pixels;
    if (first) {
      mark(undefined);
      e.currentTarget.setPointerCapture(e.pointerId);
      draft.current = p.slice();
      last.current = [x, y];
    }
    if (!draft.current || !last.current) return;
    stroke(draft.current, x, y, ...last.current, r, sign);
    paint(ref.current, draft.current, 1.6);
    last.current = [x, y];
  }
  function finish() {
    if (draft.current) {
      field(draft.current);
      edit(true);
    }
    last.current = null;
    draft.current = null;
  }
  function keys(e: KeyboardEvent<HTMLCanvasElement>) {
    let [x, y] = cursor ?? [64, 64];
    if (e.key === "Enter" || e.key === " ") {
      const b = p.slice();
      stroke(b, x, y, x, y, r, sign);
      field(b);
      edit(true);
    } else if (e.key === "ArrowRight") x += 3;
    else if (e.key === "ArrowLeft") x -= 3;
    else if (e.key === "ArrowUp") y -= 3;
    else if (e.key === "ArrowDown") y += 3;
    else return;
    e.preventDefault();
    mark([Math.min(127, Math.max(1, x)), Math.min(127, Math.max(1, y))]);
  }
  const choose = (s: Pattern) => {
    pick(s);
    edit(false);
    field(make(s));
  };
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>유리에 전하를 그려 보기</h3>
      <div className={c.controls}>
        <Choice name="처음 무늬" value={type} options={patterns} onChange={(x) => choose(x as Pattern)} />
        <Choice name="계산할 단면" value={String(cell)} options={options(cellNames)} onChange={(x) => stack(+x)} />
        <Range name="기준 전하 밀도" min={1} max={25} value={rho} onChange={level} unit=" µC/m²" />
        <Range name="붓 지름" min={2} max={16} value={r} onChange={brush} format={(x) => z(x / 8, 3) + " mm"} />
      </div>
      <div className="picks">
        {[1, -1, 0].map((x, i) => (
          <button key={i} aria-pressed={sign === x} onClick={() => tool(x)}>
            {["＋ 양전하", "− 음전하", "지우개"][i]}
          </button>
        ))}
        <button onClick={() => choose(type)}>무늬 복원</button>
      </div>
      <p className={v.caption}>
        첫 그림 위를 그은 뒤 손을 떼세요. 키보드는 화살표와 Enter로 찍습니다. 세 그림 모두 가운데 8 × 8 mm만 보입니다.
        힘은 그보다 큰 반경 8 mm의 판에서 합산합니다.
      </p>
      <div className={c.fields}>
        <figure>
          <canvas
            aria-label="유리 전하 그리기"
            tabIndex={0}
            className={c.draw}
            width={pixels}
            height={pixels}
            ref={ref}
            onKeyDown={keys}
            onBlur={() => mark(undefined)}
            onPointerDown={(e) => {
              if (e.isPrimary) doStroke(e, true);
            }}
            onPointerMove={(e) => doStroke(e)}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
          />
          <figcaption>유리 표면 {custom ? "· 직접 그림" : ""}</figcaption>
        </figure>
        <figure>
          <Picture image={n.image} peak={peak} />
          <figcaption>가까운 판에서 본 부호</figcaption>
        </figure>
        <figure>
          <Picture image={n.image} peak={peak} pressure />
          <figcaption>가까운 판의 압력</figcaption>
        </figure>
      </div>
      <div className={c.colors}>
        음 <span /> 양 <span className={c.pos} /> 큰 힘
      </div>
      <p className={v.caption}>
        가운데 그림은 금속판의 유도 전하에 −를 곱해 유리와 같은 부호로 맞췄습니다. 오른쪽 두 그림은 모양을 보기 위해
        각각의 최댓값 기준으로 밝기를 조절합니다.
      </p>
      <Metrics
        items={[
          ["유리의 합", z(res.signed * rho, 2), "pC"],
          ["절댓값 합", z(res.total * rho, 2), "pC"],
          ["판의 전기장 최댓값", small(n.field * rho), "MV/m"],
        ]}
      />
      <div className={c.controls}>
        <Choice
          name="가까운 거리"
          value={String(near)}
          options={{ 50: "50 µm", 75: "75 µm", 100: "100 µm" }}
          onChange={(x) => setNear(+x)}
        />
        <Choice
          name="먼 거리"
          value={String(far)}
          options={{ 125: "125 µm", 150: "150 µm", 200: "200 µm", 250: "250 µm" }}
          onChange={(x) => setFar(+x)}
        />
        <Range
          name="힘 한 번의 허용 오차"
          min={0}
          max={0.4}
          step={0.005}
          value={err}
          onChange={setErr}
          format={(x) => z(x, 3) + " mg"}
        />
        <Range name="전하 판독의 허용 오차" min={0} max={30} step={0.5} value={charge} onChange={setQ} unit=" pC" />
      </div>
      <Metrics
        items={[
          ["먼 판의 힘", small(farForce, 4), "mg"],
          ["가까운 판의 힘", small(nearForce, 4), "mg"],
          ["포착 전하 · 가까운 판", z(n.q * rho, 3), "pC"],
        ]}
      />
      <p className={v.note} data-bad={!answer.byForce}>
        <b>거리 두 곳의 힘</b> · 한 부호의 한계는 {z(answer.ratio, 3)}배입니다. 오차를 포함하면 가까운 힘은 최소{" "}
        {small(answer.a.low, 4)} mg, 한 부호가 설명할 수 있는 최대는 {small(answer.ratio * answer.b.high, 4)} mg입니다.{" "}
        {answer.byForce ? "두 부호가 필요합니다." : "이 비교만으로는 구별할 수 없습니다."}
      </p>
      <p className={v.note} data-bad={!answer.byCharge}>
        <b>가까운 판의 힘과 전하</b> · 한 부호라면 적어도 {z(answer.maxQ, 3)} pC가 보여야 합니다. 실제 입력의 절댓값에
        오차를 더하면 {z(Math.abs(n.q * rho) + charge, 3)} pC입니다.{" "}
        {answer.byCharge
          ? "적은 쪽 부호도 " + small(answer.signed!, 3) + " pC 이상입니다."
          : "한 부호를 배제하지 못합니다."}
      </p>
      <p className={v.caption}>
        배경과 치수 오차를 0으로 둔 수치 예시입니다. 기체 전리와 전하 누설은 껐습니다. 작은 붓으로 그린 경계와 판정선
        근처는 격자를 더 잘게 나눠 확인해야 합니다.
      </p>
      <button className="btn" onClick={() => save("charge-map.csv", formatMap(p, res, layer, rho))}>
        세 전하 지도 CSV 저장
      </button>
    </div>
  );
}
