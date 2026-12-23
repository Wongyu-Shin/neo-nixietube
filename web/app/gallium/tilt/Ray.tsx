"use client";
import { useState } from "react";
import s from "../loupe/loupe.module.css";
import { Range, Metrics, Choice } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, Plot, f, warm, cool, pale } from "./Chart";
import study from "./paths.json";
import modal from "./modal.json";
import bench from "./bench.json";
const rays = [
  { d: 298.982881, r: 2.6002764, nm: 611 },
  { d: 399.783119, r: 2.32768021, nm: 588 },
];
type Photo = {
  lines: number[][];
  pair: number[][][];
  a: number;
  b: number;
  ampA: number;
  ampB: number;
  times: number[][][];
};
function frame(key: string): Photo {
  const value = study.cases[key as keyof typeof study.cases];
  if (!value || !("lines" in value)) throw new Error("두 경로에 대한 사진이 없습니다.");
  return value;
}
export function Ray() {
  const [m, select] = useState("AB");
  const [i, set] = useState(80);
  const arm = m === "B" ? 1 : 0;
  const h = bench[arm],
    d = rays[arm];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>같은 액정층을 두 번 지나는 빛</b>
        <span>주기 200 µm</span>
      </div>
      <Switch
        name="추적할 광선"
        value={m}
        change={select}
        options={{ AB: "두 경로 겹치기", A: "A · 44°", B: "B · 52.65°" }}
      />
      <Range name="첫 통과의 가로 위치" min={0} max={199} value={i} onChange={set} unit="µm" />
      <svg
        viewBox="0 0 672 345"
        className={s.plot}
        role="img"
        aria-label="빛의 첫 액정 통과, 유리 위쪽에서 전반사, 두 번째 통과 위치와 아래 전극 간격"
      >
        <rect x="13" y="51" width="646" height="155" fill="#2b4358" />
        <text x="25" y="32">
          공기
        </text>
        <text x="25" y="82">
          유리
        </text>
        <path d="M13 51H659" stroke="#b7e3ff" strokeWidth="2" />
        <rect x="13" y="206" height="10" width="646" fill="#81daca" opacity=".7" />
        {Array.from({ length: 7 }, (_, k) => (
          <g key={k}>
            <rect x={11 + k * 100} y={218} width={50} height={9} fill={k % 2 ? cool : warm} />
            <text x={36 + k * 100} y={255} textAnchor="middle">
              {k % 2 ? "−" : "+"}
            </text>
          </g>
        ))}
        {rays.map(({ d }, j) => {
          if (m !== "AB" && m !== "AB"[j]) return null;
          const color = j ? cool : warm;
          const start = 36 + i;
          const end = start + d;
          return (
            <g key={j}>
              <path
                d={
                  "M" +
                  (start - 64) +
                  " 280 L" +
                  start +
                  " 211 L" +
                  (start + d / 2) +
                  " 51 L" +
                  end +
                  " 211 L" +
                  (end + 66) +
                  " 280"
                }
                fill="none"
                stroke={color}
                strokeWidth={3}
                strokeDasharray={j ? "8 3" : undefined}
              />
              <circle cx={end} cy={211} r="6" fill={color} />
              <circle cx={start} cy={211} r="6" fill={pale} />
              <text x={24 + j * 302} y={321} data-color={j ? "cold" : "hot"}>
                {"AB"[j]} · {(end - 36).toFixed(1)} µm
              </text>
            </g>
          );
        })}
      </svg>
      <p className={s.note}>
        흰 점에서 들어와 주황·초록 점에서 나옵니다. 숫자는 왼쪽 첫 양극 중심을 0으로 둔 복귀 위치입니다. 얇은 배향막
        안의 작은 꺾임은 그림에서 합쳤습니다.
      </p>
      <Metrics
        items={
          m === "AB"
            ? [
                ["A 이동", f(rays[0].d), "µm"],
                ["B 이동", f(rays[1].d), "µm"],
                ["이동 차", f(rays[1].d - rays[0].d), "µm"],
              ]
            : [
                ["면에 평행한 u", f(h.index, 4)],
                ["액정 중앙 이동", f(d.d), "µm"],
                ["반사의 위상차", f(d.r, 3), "rad"],
              ]
        }
      />
    </div>
  );
}
export function Pixels() {
  const [sample, pick] = useState("wave/3"),
    [channel, set] = useState("A"),
    [n, change] = useState(0);
  const row = frame(sample),
    ch = channel === "A" ? 0 : 1,
    len = row.pair[0].length;
  const [l, r] = row.pair[ch][n],
    w = len * 200;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>액정 뒤에서 본 밝기</b>
        <span>광선 · 6~14 ms</span>
      </div>
      <Choice
        name="비교할 전하 무늬"
        value={sample}
        onChange={(v) => {
          pick(v);
          change(0);
        }}
        options={{
          "wide/0": "전하 없음",
          wide: "균일 +10 µC/m²",
          "wide/-10": "균일 −10 µC/m²",
          "wide/1": "균일 +1 µC/m²",
          ...Object.fromEntries(
            [3, 4, 5, 6, 8, 10].map((v) => ["wave/" + v, "주기 " + f(v / 5, 2) + " mm · 진폭 10 µC/m²"]),
          ),
        }}
      />
      <Switch name="밝기를 자세히 볼 경로" value={channel} change={set} options={{ A: "A의 줄", B: "B의 줄" }} />
      <svg viewBox="0 0 642 124" className={s.plot} role="img" aria-label="A와 B의 밝기 분포, 선택한 두 전극 틈의 위치">
        {row.lines.map((line, i) => (
          <g key={i}>
            <text x={25} y={39 + 55 * i} data-color={i ? "cold" : "hot"}>
              {"AB"[i]}
            </text>
            {line.map((y, k) => {
              const t = y ** (1 / 2.2);
              return (
                <rect
                  key={k}
                  width={560 / line.length + 0.18}
                  x={60 + (560 * k) / line.length}
                  y={11 + 55 * i}
                  height={44}
                  fill={"rgb(" + [255, i ? 200 : 117, i ? 60 : 25].map((v) => Math.round(t * v)).join(",") + ")"}
                />
              );
            })}
            {ch === i &&
              [0.25, 0.75].map((j) => (
                <rect
                  key={j}
                  width={70 / len}
                  x={60 + (560 * (n + j - 0.0625)) / len}
                  y={10 + 55 * i}
                  height={46}
                  stroke="white"
                  fill="none"
                  strokeWidth={1.8}
                />
              ))}
          </g>
        ))}
      </svg>
      {len > 1 && <Range name="선택한 전극쌍" min={0} max={len - 1} value={n} onChange={change} />}
      <Metrics
        items={[
          ["왼쪽", f(100 * l), "%"],
          ["오른쪽", f(100 * r), "%"],
          ["차이의 절반", f(50 * (l - r), 3), "%p"],
        ]}
      />
      <Plot
        title="두 줄의 연속 밝기"
        lines={[
          ["A", warm, row.lines[0].map((v) => 100 * v)],
          ["B", cool, row.lines[1].map((v) => 100 * v)],
        ]}
        unit="%"
        range={[0, 100]}
        domain={["0", w + " µm 직전"]}
      />
      <Plot
        title="선택한 전극쌍의 노출 중 순간 신호"
        lines={[
          ["A", warm, row.times.map((v) => v[0][n])],
          ["B", cool, row.times.map((v) => v[1][n])],
        ]}
        markers
        unit="%p"
        domain={["6 ms", "14 ms"]}
        digits={2}
      />
      <p className={s.note}>
        위의 색 띠는 계산한 빛의 세기를 화면에서 알아보기 쉽게 표현한 것입니다. 흰 틀 안의 두 폭은 각각 25 µm입니다.
        값은 화면의 색을 입히기 전의 선형 밝기입니다.{" "}
        {len > 1
          ? "전체 무늬의 기본 주파수 진폭은 A " + f(row.ampA, 3) + ", B " + f(row.ampB, 3) + "%p입니다."
          : "균일 입력은 한 전극쌍만 보입니다."}
      </p>
    </div>
  );
}
export function geometry(u: number) {
  const pair = Math.cos(u / 4);
  const a = Math.abs(pair * Math.cos(0.75 * u)),
    b = Math.abs(pair * Math.sin(u));
  return { a, b, total: Math.hypot(a, b) };
}
const t = Array.from({ length: 121 }, (_, k) => (k * Math.PI) / 120);
const curve = t.map(geometry);
export function Blind() {
  const [idx, show] = useState(80),
    o = curve[idx];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 경로가 동시에 놓치는 무늬가 있을까</b>
        <span>이상적인 기하</span>
      </div>
      <Range
        name="전극 한 주기마다 밀리는 위상"
        min={0}
        max={120}
        value={idx}
        onChange={show}
        format={(k) => f(1.5 * k, 1) + "°"}
      />
      <div className="picks">
        {[0, 48, 80, 107, 120].map((i) => (
          <button key={i} aria-pressed={i === idx} onClick={() => show(i)}>
            {i ? f(48 / i, 2) + " mm" : "균일"}
          </button>
        ))}
      </div>
      <Plot
        title="전극 한 쌍의 간격에서 생기는 효과까지 포함"
        lines={[
          ["A", warm, curve.map((v) => v.a)],
          ["B", cool, curve.map((v) => v.b)],
          ["함께", pale, curve.map((v) => v.total)],
        ]}
        domain={["0°", "180°"]}
        digits={3}
        index={idx}
        unit="상대 크기"
      />
      <Metrics
        items={[
          ["전하 주기", idx ? f(48 / idx, 3) : "균일", idx ? "mm" : ""],
          ["두 경로 크기", f(o.total, 3)],
          ["A와 B 중 큰 쪽", o.a > o.b ? "A" : "B"],
        ]}
      />
      <p className={s.note}>
        두 경로의 감도를 같게 맞추고 중앙 광선만 본 결과입니다. 두 번 읽은 값을 제곱해 더하므로 합성 크기는 1을 넘을
        수도 있습니다. 유리 속 감쇠와 사진의 실제 밝기는 아래에서 따로 계산합니다.
      </p>
    </div>
  );
}
export function Wave() {
  const [arm, set] = useState("A"),
    [kind, group] = useState("width");
  const v = modal.checks.filter((r) => r.angle === (arm === "A" ? 44 : 52.65));
  const subset =
    kind === "width"
      ? v.filter((x) => x.a === 5 && x.b === 3 && x.aperture === 0.025)
      : kind === "quadrature"
        ? v.filter((x) => x.h === 24 && x.nx === 48)
        : v.filter((x) => x.h === 32 && x.nx === 48);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>같은 분자 기울기를 두 방식으로 읽기</b>
        <span>10 ms 한 시각</span>
      </div>
      <Switch name="파동 검산 경로" value={arm} change={set} options={{ A: "A · 44°", B: "B · 52.65°" }} />
      <Switch
        name="파동 검산 기준"
        value={kind}
        change={group}
        options={{ width: "회절 차수", quadrature: "파장과 각도 수", stop: "조리개" }}
      />
      <Grid
        heads={[
          "무늬",
          kind === "width" ? "양쪽 차수" : kind === "stop" ? "u 반폭" : "파장 × 각도",
          "광선",
          "파동",
          "첫 반사만",
        ]}
        rows={subset.map((x) => [
          x.size === 1 ? "균일" : x.size === 3 ? "0.6 mm" : "1 mm",
          kind === "width" ? "±" + x.h : kind === "stop" ? x.aperture : x.a + " × " + x.b,
          f(x.ray, 3),
          f(x.wave, 3),
          f(x.firstOnly, 3),
        ])}
      />
      <p className={s.note}>
        밝기 단위는 %p입니다. 균일할 때는 부호 있는 차이의 절반, 줄무늬는 그 차이가 가로로 반복하는 기본 성분의
        진폭입니다. 첫 반사 열은 위 유리 면에 한 번 닿은 빛만 남긴 파동값입니다.
      </p>
    </div>
  );
}
