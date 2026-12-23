"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { F } from "../memory/model";
import { compareGap, decay, field, gravity, info, initial, stressField, summary, uniform, widths } from "./model";
import v from "../orbit/drum.module.css";

const blue = "#70dedd",
  gold = "#ffac66",
  grid = "#364350",
  silver = "#d7e2ec";
const coord = (x: number, y: number) => F(x) + "," + F(y);
const names = ["넓은 고리", "중간 고리", "좁은 고리"];
const labels = Object.fromEntries(widths.map((w, i) => [i, names[i] + " · " + F(w, 2) + " µm"]));
const options = (ns: number[], suffix: string) => Object.fromEntries(ns.map((x) => [x, F(x, 3) + suffix]));

export function Fringe() {
  const [q, charge] = useState(40),
    [mode, change] = useState(false),
    [w, choose] = useState(widths[2]),
    [h, height] = useState(compareGap);
  const b = uniform(q, w, h, mode);
  const max = field(0, h, w),
    span = w + 4 * h;
  const x = (r: number) => 208 + (162 * r) / span;
  const around = Array.from({ length: 301 }, (_, i) => (i / 150 - 1) * span);
  const density = around.map((r) => coord(x(r), 190 - 125 * field(r, h, w))).join(" ");
  const ps = around.map((r) => coord(x(r), 190 - 125 * field(r, h, w) ** 2)).join(" ");
  const anchor = uniform(q, widths[0], h);
  return (
    <div className={v.lab}>
      <h3>같은 자국을 더 좁히면</h3>
      <div className="picks">
        <button aria-pressed={!mode} onClick={() => change(false)}>
          총전하 고정
        </button>
        <button aria-pressed={mode} onClick={() => change(true)}>
          면적당 전하 고정
        </button>
      </div>
      <p className={v.caption}>
        {mode
          ? "넓은 고리와 같은 면적당 전하를 유지합니다. 폭을 줄이면 총전하도 줄어듭니다."
          : "얼마나 좁혀도 같은 양의 전하를 안에 넣습니다. 폭이 절반이면 밀도는 두 배입니다."}
      </p>
      <Range name="넓은 고리의 전하량" value={q} min={1} max={50} unit="pC" onChange={charge} />
      <div className={v.pair}>
        <Choice
          name="전하 자국의 폭"
          options={labels}
          value={String(widths.indexOf(w))}
          onChange={(val) => choose(widths[+val])}
        />
        <Choice
          name="평평한 틈"
          value={String(h)}
          options={options([0.25, 0.463, compareGap, 1, 2, 5, 10, 20, 50, 100], " µm")}
          onChange={(u) => height(+u)}
        />
      </div>
      <Metrics
        items={[
          ["총전하", F(b.q, 2), "pC"],
          ["면적당 전하", F(b.density, 1), "µC/m²"],
          ["중앙 전기장", F(stressField(b.density) * max, 2), "MV/m"],
        ]}
      />
      <svg
        className={v.diagram}
        viewBox="0 0 416 232"
        role="img"
        aria-label="유리에 있는 균일한 전하와 금속에서 넓게 퍼지는 전하 및 압력"
      >
        <text x="17" y="15" className={v.name}>
          유리의 자국
        </text>
        <rect x="46" y="28" width="324" height="12" fill="#334f60" />
        <rect x={x(-w / 2)} y="26" width={x(w / 2) - x(-w / 2)} height="16" fill={silver} />
        {[0, 0.5, 1].map((a) => (
          <g key={a}>
            <line x1={46} x2={370} y1={190 - a * 125} y2={190 - a * 125} stroke={grid} />
            <text x={40} y={195 - a * 125} textAnchor="end">
              {a}
            </text>
          </g>
        ))}
        {[-1, 1].map((sign) => (
          <line
            key={sign}
            x1={x((sign * w) / 2)}
            x2={x((sign * w) / 2)}
            y1={43}
            y2={190}
            stroke={silver}
            opacity=".48"
            strokeDasharray="3 4"
          />
        ))}
        <polyline points={density} stroke={blue} strokeWidth="2.3" fill="none" />
        <polyline points={ps} stroke={gold} strokeWidth="2.3" fill="none" />
        <text x={46} y={211}>
          −{F(span, 1)}
        </text>
        <text x={208} y={211} textAnchor="middle">
          고리 중심선에서 거리
        </text>
        <text x={370} y={211} textAnchor="end">
          +{F(span, 1)}
        </text>
        <text x={208} y={229} textAnchor="middle">
          µm
        </text>
      </svg>
      <p className={v.caption}>
        흰색은 유리의 전하 분포입니다. 금속 쪽의 하늘색은 면적당 전하, 주황색은 그 제곱에 비례하는 압력입니다. 가장자리
        효과를 무시한 값을 각각 1로 두었습니다. 폭과 틈을 바꾸면 가로축이 함께 바뀝니다.
      </p>
      <Metrics
        items={[
          ["단순 평행판", F(b.sheet, 2), "µN"],
          ["가장자리 포함", F(b.force, 2), "µN"],
          ["무게 대비", F((b.force / gravity) * 100, 2), "%"],
        ]}
      />
      <p className={v.note}>
        넓은 고리의 {F(anchor.force, 2)} µN과 비교해 끌어당기는 힘이 {F(b.force / anchor.force, 3)}배입니다.{" "}
        {mode
          ? "자국이 작아지면 그 안에 들어 있는 전하도 적습니다."
          : "기하학적 면적만 줄이는 식의 예측보다 힘이 작습니다. 같은 총량을 무한히 좁혀도 이 틈에서는 띠 계산상 약 " +
            F(b.bound, 1) +
            " µN에 접근합니다."}
      </p>
    </div>
  );
}

export function Metal() {
  const [q, set] = useState(40);
  const [ring, pick] = useState(2);
  const a = initial.find((d) => d.ring === ring && d.charge === q)!;
  const b = initial.find((d) => d.ring === ring && d.charge === 40)!;
  return (
    <div className={v.lab}>
      <Choice name="유리 안쪽의 자국" options={labels} value={String(ring)} onChange={(s) => pick(+s)} />
      <p>유리에 −40 pC가 남았습니다. 방울의 순전하를 바꿔 보세요.</p>
      <div className="picks">
        {[40, 0, -40].map((x) => (
          <button key={x} onClick={() => set(x)} aria-pressed={q === x}>
            {x === 0 ? "중성" : x > 0 ? "+40 pC" : "−40 pC"}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["인력", F(a.force, 2), "µN"],
          ["무한대 기준 전위", F(a.V, 3), "V"],
          ["금속면 최대 장", F(a.maxField, 2), "MV/m"],
        ]}
      />
      <p className={v.note}>
        {q === 40
          ? "두 전하의 크기는 같고 부호는 반대입니다."
          : q === 0
            ? "바닥 쪽에서 밀려난 전자가 멀리 있는 표면에 모입니다. 금속 전체의 순전하는 0입니다."
            : "방울과 유리에 같은 부호의 전하가 있습니다. 그래도 유리 가까운 쪽에서 전자가 밀려날 수 있습니다."}{" "}
        +40 pC일 때와 비교해 인력은 {F((100 * a.force) / b.force, 2)}%입니다.
      </p>
    </div>
  );
}

export function Coupled() {
  const [ring, pick] = useState(2);
  const [leak, set] = useState(false);
  const [q, charge] = useState(40);
  const [where, seek] = useState(100);
  const { row, trace } = summary(ring, q, leak);
  const tMax = trace[trace.length - 1][0];
  const i = Math.round((where * (trace.length - 1)) / 100);
  const [t, h, r, cm, force, peak] = trace[i];
  const X = (s: number) => 46 + (327 * s) / tMax;
  const Y = (h: number) => 209 - 48 * Math.log10(h / 0.1);
  const Z = (p: number) => 209 - (144 * p) / 0.75;
  const bits = (c: number, fn: (a: number) => number) => trace.map((b) => coord(X(b[0]), fn(b[c]))).join(" ");
  return (
    <div className={v.lab}>
      <h3>같은 방울에 넣은 24개 조건</h3>
      <Choice
        name="고리의 폭"
        value={String(ring)}
        options={labels}
        onChange={(s) => {
          pick(+s);
          seek(100);
        }}
      />
      <div className="picks">
        {[1, 20, 30, 40].map((p) => (
          <button
            key={p}
            aria-pressed={q === p}
            onClick={() => {
              charge(p);
              seek(100);
            }}
          >
            {p} pC
          </button>
        ))}
      </div>
      <div className="picks">
        <button aria-pressed={!leak} onClick={() => set(false)}>
          전하 유지
        </button>
        <button aria-pressed={leak} onClick={() => set(true)}>
          24.44초마다 37%로 감소
        </button>
      </div>
      <Metrics
        items={[
          ["시작 밀도", F(row.density, 1), "µC/m²"],
          ["최대 전기장", F(row.field, 2), "MV/m"],
          [row.stop ? "계산 중지" : "100 µm 통과", F(row.stop ?? row.h100!, 3), "초"],
        ]}
      />
      <svg
        viewBox="0 0 421 250"
        className={v.diagram}
        role="img"
        aria-label="시간이 지남에 따른 최소 유막 두께와 끌어당기는 힘"
      >
        <text x="46" y="18" className={v.gold}>
          틈 · µm
        </text>
        <text x="373" y="18" textAnchor="end" className={v.blue}>
          부력을 뺀 무게 대비
        </text>
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <path d={"M46 " + (209 - 48 * k) + "h327"} stroke={grid} />
            <text x="39" y={214 - 48 * k} textAnchor="end">
              {[0.1, 1, 10, 100][k]}
            </text>
            <text x="380" y={214 - 48 * k}>
              {k * 25}%
            </text>
          </g>
        ))}
        <polyline stroke={blue} strokeWidth="2" points={bits(4, Z)} fill="none" />
        <polyline stroke={gold} strokeWidth="2.5" points={bits(1, Y)} fill="none" />
        <line x1={X(t)} x2={X(t)} y1="35" y2="209" stroke={silver} strokeDasharray="4 4" />
        <circle cx={X(t)} cy={Y(h)} r="4" fill={gold} stroke="#0e141e" />
        <circle cx={X(t)} cy={Z(force)} r="4" fill={blue} stroke="#0e141e" />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <text key={v} x={X(tMax * v)} y="231" textAnchor="middle">
            {F(tMax * v, 2)}
          </text>
        ))}
        <text x="210" y="248" textAnchor="middle">
          하중 반전 후 시간 · 초
        </text>
      </svg>
      <Range
        name="계산 장면"
        min={0}
        max={100}
        value={where}
        step={0.1}
        onChange={seek}
        format={() => F(t, 4)}
        unit="초"
      />
      <Metrics
        items={[
          ["가장 좁은 틈", F(h, 3), "µm"],
          ["인력", F(force * gravity, 2), "µN"],
          ["금속 표면 최대 장", F(peak, 2), "MV/m"],
        ]}
      />
      <p className={v.caption}>
        중심은 {F((cm - trace[0][3]) * 1e3, 1)} µm 이동했고 최소 틈의 반경은 {F(r, 4)} mm입니다. 유리 전하의 크기는{" "}
        {F(leak ? decay(q, t) : q, 2)} pC입니다. 시간 축은 각 계산의 끝에 맞추고 시각 선택기는 저장된 장면을 따라갑니다.
      </p>
      <p className={v.note} data-bad={row.stop !== null}>
        {row.stop
          ? "이 조건에서는 약 " +
            F(row.stop, 3) +
            "초에 틈이 0.1 µm로 좁아져 계산을 멈췄습니다. 그래프 끝은 이 선을 처음 넘은 수치 단계입니다. 접촉 또는 고착으로 판정할 수 없습니다."
          : "가장 얇을 때는 " +
            F(row.minimum, 3) +
            " µm였습니다. 가장 좁은 곳까지 100 µm 이상 열린 시각은 " +
            F(row.h100!, 3) +
            "초입니다."}
      </p>
      <p className={v.caption}>
        선택한 조건을 계산한 동안 최대 전기장은 {F(row.field, 2)} MV/m입니다.{" "}
        {row.field > 20
          ? "제조사의 2.5 mm 표에서 얻은 비교값 20 MV/m를 넘습니다. 실제로 이 전하가 버틴다는 근거가 필요합니다."
          : "2.5 mm 간격의 자료에서 얻은 비교값 20 MV/m보다 낮아도 이 얇은 막의 절연 성능은 따로 확인해야 합니다."}{" "}
        <a href="#survival">시험 조건 보기</a>
      </p>
    </div>
  );
}
