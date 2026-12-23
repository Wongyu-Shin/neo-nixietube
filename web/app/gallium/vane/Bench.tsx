"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Range, Metrics } from "../../study/Controls";
import { Curves } from "../memory/Bench";
import { options, F, time, names as times } from "../memory/model";
import {
  study,
  designs,
  names,
  shutter,
  poses,
  effect,
  patch,
  strips,
  fine,
  dry,
  scenarios,
  states,
  modes,
  methods,
  sag,
} from "./model";
import v from "../orbit/drum.module.css";

const hue = ["#ffc284", "#78e5de", "#baafff", "#8199b0"];
export function Switch() {
  const [a, pick] = useState(2),
    [x, move] = useState(30);
  const c = designs[a];
  const areas =
    a === 2
      ? [
          [0, 3.08, 0],
          [3.28, 8.6, 1],
          [8.8, 9.5, 0],
          [9.7, 14, 3],
        ]
      : [
          [0, c.first, 0],
          [c.first + 0.2, c.last, 1],
          [c.last + 0.2, 14, 3],
        ];
  const span = 14 * 2;
  return (
    <div className={v.lab}>
      <div className="picks">
        {names.map((n, i) => (
          <button key={n} aria-pressed={a === i} onClick={() => pick(i)}>
            {n}
          </button>
        ))}
      </div>
      <svg
        className={v.diagram}
        viewBox="0 0 460 240"
        role="img"
        aria-label="동심원 전극 위를 덮는 차폐판의 위치와 두 전선의 연결"
      >
        <defs>
          <clipPath id="rail">
            <rect x="12" y="7" width="435" height="222" rx="9" />
          </clipPath>
        </defs>
        <g clipPath="url(#rail)">
          <rect x="12" y="7" width="435" height="222" fill="#0a1117" />
          {[...areas].reverse().map(([r, R, id]) => (
            <g key={r}>
              <circle cx="122" cy="118" r={7 * R} fill={hue[id]} />
              <circle cx="122" cy="118" r={7 * r} fill="#101d27" />
            </g>
          ))}
          {areas.map(([r, R, id], i) => (
            <g key={i}>
              <path
                d={`M${122 + (r + R) * 3.5} 118V${193 - i * 50}H280`}
                fill="none"
                stroke={hue[id]}
                strokeWidth="2"
              />
              <circle cx={122 + (r + R) * 3.5} cy="118" r={2.65} fill="#101c23" />
              <text x="289" y={198 - i * 50} style={{ fill: hue[id] }}>
                {["R", "Q", "", "G"][id]} · {F(r, 2)}–{F(R, 2)}
              </text>
            </g>
          ))}
          <rect
            x={122 + (x - 15) * 7}
            y="11"
            width={41 * 7}
            height="214"
            fill="#bbcadc"
            fillOpacity=".19"
            stroke="#e4f4ff"
            strokeDasharray="6 4"
          />
          <path stroke="#f7f9fc" strokeWidth="2.5" d={`M${122 + (x - 15) * 7} 11v214`} />
        </g>
      </svg>
      <Range name="차폐판 이동" value={x} min={0} max={30} step={0.5} unit="mm" onChange={move} />
      <p className={v.caption}>
        흰 선이 판의 왼쪽 끝입니다.{" "}
        {x <= 1
          ? "지름 " + span + " mm의 바깥 고리까지 덮였습니다."
          : x >= 29
            ? "모든 고리가 드러났습니다."
            : "지금은 이동 중입니다. 양 끝에서 멈춘 뒤에만 전하를 읽습니다."}{" "}
        선과 오른쪽 숫자는 연결할 단자와 반지름 범위(mm)입니다. 갈색과 청록색은 배선을 구분하기 위한 색입니다.
      </p>
      <Metrics
        items={[
          ["판 전위가 0.1 V 바뀔 때", F(100 * c.offset, 3), "fC"],
          ["읽기 오차", F(1000 * c.noise, 1), "fC"],
          ["세 오차의 합", F(1000 * c.total, 1), "fC"],
        ]}
      />
    </div>
  );
}

export function Meter() {
  const [i, pick] = useState(2),
    [m, metal] = useState(40),
    [q, ring] = useState(1),
    [p, common] = useState(100),
    [u, local] = useState(0),
    [d, drift] = useState(10);
  const r = shutter(i, m, q, p, u, d);
  return (
    <div className={v.lab}>
      <h3>유리의 1 pC를 가려내기</h3>
      <div className="picks">
        {names.map((n, j) => (
          <button key={n} aria-pressed={i === j} onClick={() => pick(j)}>
            {n}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Range name="방울의 전하" min={-40} max={40} value={m} onChange={metal} unit="pC" />
        <Range name="유리 안쪽 고리" min={-2} max={2} step={0.05} value={q} onChange={ring} unit="pC" />
        <Range name="공통 전위" min={-100} max={100} value={p} onChange={common} unit="mV" />
        <Range name="구역별 차이의 절반" min={-20} max={20} value={u} onChange={local} unit="mV" />
      </div>
      <Range name="절반 동안 R의 영점 이동" min={-50} max={50} value={d} onChange={drift} unit="fC" />
      <Grid
        heads={["전하 pC", "닫힘 1", "열림", "닫힘 2", "보정 후", "계수"]}
        rows={["R", "Q"].map((n, j) => [
          n,
          ...[r.closedA, r.open, r.closedB, r.lead, r.k].map((a) => F(a[j], 5)),
        ])}
      />
      <Metrics
        items={[
          ["닫힘 1만 빼면", F(r.biased, 4), "pC"],
          ["양끝의 평균을 빼면", F(r.estimate, 4), "pC"],
          ["입력과 차이", F(r.error * 1000, 2), "fC"],
        ]}
      />
      <p className={v.caption}>
        시작 영점을 R에서 +0.13 pC, Q에서 −0.04 pC로 두고, Q의 영점은 R의 −0.7배 속도로 흘렀다고 가정합니다.
        판과 두 채널 사이의 유효 전위는 공통값에 각각 +{u < 0 ? "(" + u + ")" : u}, −
        {u < 0 ? "(" + u + ")" : u} mV를 더했습니다. 같은 모양을 쓴 모의 입력입니다.
      </p>
    </div>
  );
}

export function Probe() {
  const [i, at] = useState(12),
    [m, metal] = useState(40),
    [q, ring] = useState(1),
    [shape, source] = useState(false),
    [upper, set] = useState(0);
  const label = (j: number) => (poses[j].ball ? "구 · " + poses[j].ball + " mm" : time(poses[j].seconds));
  const { target, intrusion, estimate } = effect(i, m, q, shape, upper);
  return (
    <div className={v.lab}>
      <h3>방울이 아직 제자리에 도착하지 않았다면</h3>
      <div className="picks">
        {[0, 12, 17, 14].map((j) => (
          <button key={j} aria-pressed={i === j} onClick={() => at(j)}>
            {label(j)}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Choice
          name="반대편에 있는 금속"
          value={String(i)}
          options={options(poses.map((_, j) => label(j)))}
          onChange={(x) => at(+x)}
        />
        <Choice
          name="관측할 전하의 모양"
          value={shape ? "1" : "0"}
          options={options(["폭 77 µm 고리", "반지름 1 mm 원판"])}
          onChange={(x) => source(x === "1")}
        />
        <Range name="금속에 남은 양" min={-40} max={40} value={m} onChange={metal} unit="pC" />
        <Range name="멀리 있는 유리의 전하" min={-40} max={40} value={upper} onChange={set} unit="pC" />
      </div>
      <Range name="가까운 유리의 전하" min={-2} max={2} step={0.05} value={q} onChange={ring} unit="pC" />
      <Metrics
        items={[
          ["가까운 면의 기여", F(target, 4), "pC"],
          ["금속에서 섞임", F(intrusion, 4), "pC"],
          ["전체 추정값", F(estimate, 4), "pC"],
        ]}
      />
      <p className={v.note} data-bad={Math.abs(estimate - q) >= 0.5}>
        오차 {F(estimate - q, 4)} pC.{" "}
        {poses[i].ball
          ? "구형 방울은 센서 쪽 유리의 안쪽에서 중심까지의 거리로 지정합니다."
          : "시간은 금속이 반대편 유리에 도착해 오일을 밀어내기 시작한 뒤입니다."}{" "}
        전하의 감소를 끈 채 모양의 영향만 봅니다. 먼 유리의 고리도 반지름이 같습니다.
      </p>
    </div>
  );
}
export function Surface() {
  const [j, set] = useState(32),
    [delta, difference] = useState(10),
    [base, shift] = useState(100);
  const { partition, whole, limit } = patch(j, delta, base);
  const mx = Math.max(...strips.map(Math.abs));
  return (
    <div className={v.lab}>
      <h3>셔터의 한가운데만 다르게 대전되면</h3>
      <div className={v.pair}>
        <Range
          name="전위가 바뀌는 반지름"
          min={0}
          max={140}
          step={1}
          value={j}
          onChange={set}
          format={(q) => F(q / 10, 1)}
          unit="mm"
        />
        <Range name="공통값에서 벗어난 폭" min={-20} max={20} value={delta} onChange={difference} unit="mV" />
      </div>
      <Range name="셔터 공통 전위" min={-100} max={100} value={base} onChange={shift} unit="mV" />
      <svg
        viewBox="0 0 460 205"
        role="img"
        className={v.diagram}
        aria-label="셔터의 반지름별 영향. 아래는 음의 계수, 위는 양의 계수"
      >
        <path d="M20 100H440" stroke="#a2b5c2" />
        <rect x="20" width={3 * j} y={28} height={142} fill={hue[0]} opacity=".08" />
        <rect x={20 + 3 * j} width={420 - 3 * j} y={28} height={142} fill={hue[1]} opacity=".08" />
        {strips.map((y, i) => (
          <rect
            key={i}
            x={20 + 3 * i}
            y={100 - (Math.max(0, y) * 66) / mx}
            width={2.6}
            fill={i < j ? hue[0] : hue[1]}
            height={(Math.abs(y) * 66) / mx}
          />
        ))}
        <path d={`M${20 + 3 * j} 25v148`} stroke="#fff" strokeDasharray="3 4" />
        <text x={20} y={18}>
          안쪽 {base - delta} mV
        </text>
        <text x={440} textAnchor="end" y={18}>
          바깥 {base + delta} mV
        </text>
        {[0, 3, 6, 9, 12, 14].map((x) => (
          <text key={x} x={20 + 30 * x} y={193} textAnchor={x === 14 ? "end" : "middle"}>
            {x}
            {x === 14 ? " mm" : ""}
          </text>
        ))}
      </svg>
      <Metrics
        items={[
          ["공통값만", F(1000 * whole, 3), "fC"],
          ["두 구역의 합", F(1000 * (whole + partition), 2), "fC"],
          ["불균일 항의 상한", F(1000 * limit, 1), "fC"],
        ]}
      />
      <p className={v.caption}>
        가로 한 칸은 폭 0.1 mm인 동심원입니다. 막대 높이는 그 구역의 전위가 1 V 변했을 때 추정량의 변화입니다.
        가장 큰 칸은 {F(mx, 3)} pC/V입니다. 구역마다 제각각인 경우에는 각 계산점에 가중치와 같은 부호를 줄
        때의 합 {F(fine.pattern, 2)} pC/V로 제한합니다.
      </p>
    </div>
  );
}

export function Ambiguity() {
  const [i, set] = useState(3),
    [source, which] = useState(0),
    [q, charge] = useState(1);
  const u = dry.readings[i],
    v0 = dry.radial,
    shift = source === 1;
  return (
    <div className={v.lab}>
      <h3>한 가지 신호, 두 가지 원인</h3>
      <div className="picks">
        {["안쪽에만 전하", "바깥에만 전하"].map((s, j) => (
          <button key={s} aria-pressed={j === source} onClick={() => which(j)}>
            {s}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Range
          name="전극과 유리 거리"
          min={0}
          max={dry.readings.length - 1}
          value={i}
          format={(x) => F(dry.readings[x].gap, 2)}
          unit="mm"
          onChange={set}
        />
        <Range name="기준 고리의 전하" min={-2} max={2} step={0.05} value={q} unit="pC" onChange={charge} />
      </div>
      <svg
        viewBox="0 0 460 204"
        role="img"
        className={v.diagram}
        aria-label="같은 신호를 만드는 안쪽 고리와 바깥의 퍼진 분포. 반지름에 따라 누적 전하의 비율을 비교"
      >
        <rect x="22" y="28" width={159} height={44} rx="5" stroke="#bce9f8" fill="#315563" />
        <text x="102" y="55" textAnchor="middle">
          유리 1 mm
        </text>
        <text x="101" y="15" textAnchor="middle">
          오일 쪽
        </text>
        {shift
          ? v0.map((q, j) => (
              <g key={j} opacity={Math.min(1, 12 * q.q)}>
                {[-1, 1].map((t) => (
                  <circle key={t} cx={101.5 + t * q.r * 6.5} cy={77} r={2.6} fill={hue[1]} />
                ))}
              </g>
            ))
          : [-1, 1].map((t) => <circle key={t} cx={101.5 + t * 6} cy={24} r="3.6" fill={hue[0]} />)}
        <rect x="12" y={76 + u.gap * 39} height="6" width={179} rx="2" fill="#c98741" />
        <text x="101" y="179" textAnchor="middle">
          전극 쪽 {F(u.gap, 2)} mm
        </text>
        <text x="250" y="15">
          중심부터 쌓인 양
        </text>
        <path d="M248 30V153H443" stroke="#788c9d" fill="none" />
        <path
          d="M248 153H262.2L263.42 30H443"
          fill="none"
          opacity={!shift ? 1 : 0.2}
          stroke={hue[0]}
          strokeWidth="2.4"
        />
        <polyline
          points={v0.map((x) => 248 + 16 * x.r + "," + (153 - 123 * x.cumulative)).join(" ")}
          strokeWidth="2.4"
          fill="none"
          stroke={hue[1]}
          opacity={shift ? 1 : 0.25}
        />
        <text x="241" y="36" textAnchor="end">
          1
        </text>
        <text x="241" y="153" textAnchor="end">
          0
        </text>
        <text x="248" y="179">
          0
        </text>
        <text x="443" y="179" textAnchor="end">
          r = 12 mm
        </text>
      </svg>
      <Metrics
        items={[
          ["실제 안쪽", F(shift ? 0 : q, 4), "pC"],
          ["실제 바깥", F(shift ? dry.total * q : 0, 4), "pC"],
          ["고정 계수로 읽은 양", F(q * (shift ? u.outer : u.inner), 4), "pC"],
        ]}
      />
      <p className={v.note}>
        R {F(u.leadR * q, 5)} pC · Q {F(u.leadQ * q, 5)} pC. 주어진 거리에서 두 경우의 측정값이 같습니다.
        거리를 바꾸면 두 값이 함께 변합니다. 기준 1 mm에서만 안쪽 고리를 1 대 1로 읽습니다.
      </p>
      <p className={v.caption}>
        단면의 점은 전하가 놓인 면을 나타냅니다. 오른쪽 그래프는 기준 고리 전하를 1로 정규화한 누적량입니다.
      </p>
    </div>
  );
}

export function Clock() {
  const [i, select] = useState(1),
    [j, at] = useState(5),
    [m, metal] = useState(0);
  const rows = states[i],
    point = rows[j];
  const shift = (r: typeof point) => (r.metal40 * m) / 40;
  return (
    <div className={v.lab}>
      <h3>같았던 두 전하가 시간이 지나도 같을까</h3>
      <div className="picks">
        {[
          "둘 다 24초",
          "유리가 100배 느림",
          "오일이 100배 느림",
          "둘 다 41분",
          "오일이 68시간",
          "누설 없음",
        ].map((h, t) => (
          <button key={t} aria-pressed={i === t} onClick={() => select(t)}>
            {h}
          </button>
        ))}
      </div>
      <p className={v.caption}>
        완화 시간은 오일 {times[scenarios[i][0]]}, 유리 {times[scenarios[i][1]]}입니다. 각 시각마다 처음
        절반은 닫아 두고 나머지 절반은 열어 둔 별도 시험입니다.
      </p>
      <div className={v.pair}>
        <Range
          name="읽기까지 지난 시간"
          min={0}
          max={rows.length - 1}
          value={j}
          onChange={at}
          format={(q) => time(rows[q].time)}
        />
        <Range name="양쪽에 공통인 방울 전하" min={-40} max={40} value={m} onChange={metal} unit="pC" />
      </div>
      <Curves
        curves={[
          rows.map((r) => r.inside + shift(r)),
          rows.map((r) => r.outside + shift(r)),
          rows.map(shift),
        ]}
        labels={["안쪽 출발", "바깥 출발", "금속만"]}
        index={j}
        tags={rows.map((r) => time(r.time))}
        unit="pC"
      />
      <Metrics
        items={[
          ["안쪽 출발", F(point.inside + shift(point), 4), "pC"],
          ["바깥 출발", F(point.outside + shift(point), 4), "pC"],
          ["두 경우 차이", F(Math.abs(point.inside - point.outside), 4), "pC"],
        ]}
      />
      <p className={v.caption}>
        안쪽에 1 pC로 시작해 계속 열면 {F(point.open, 4)} pC, 측정 직전까지 닫으면 {F(point.closed, 4)}{" "}
        pC입니다. 이 두 숫자에는 금속의 기여를 뺐습니다. 가로축은 계산한 시각 순서입니다.
      </p>
    </div>
  );
}

export function Trials() {
  const [j, set] = useState(1);
  return (
    <div className={v.lab}>
      <Choice name="교란과 보정 수준" value={String(j)} onChange={(x) => set(+x)} options={options(modes)} />
      <Grid
        heads={["입력 pC", "중앙값", "95백분위", "최대 오차", "기준 이탈"]}
        rows={study.trials.stats
          .filter((d) => d.mode === methods[j])
          .map((d) => [d.source, F(d.p50, 3), F(d.p95, 3), F(d.worst, 3), d.missed + " / " + study.trials.n])}
      />
      <p className={v.caption}>
        {
          [
            "검출기 이득, 전극과 용기 치수, 유전율, 방울 모양, 판의 공통 전위와 판독 오차를 함께 바꿨습니다.",
            "여기에 채널마다 다른 전위와 바깥면 중심의 전하를 더했습니다.",
            "장치마다 실제 모양과 물성을 알아냈다고 가정해 계수를 다시 구합니다. 방울은 여전히 8시간 뒤의 모양으로 간주합니다.",
            "매번 해당 시각의 방울 형상까지 알아냈다고 가정합니다. 바깥과 판의 교란은 남습니다.",
            "모양을 알고, 채널별 전위 차이와 바깥 유리 전하도 제거한 경우입니다.",
          ][j]
        }{" "}
        각 열은 입력과 차이의 절댓값(pC)입니다.
      </p>
    </div>
  );
}

export function Bending() {
  const [t, thickness] = useState(100),
    [b, bow] = useState(0),
    [w, press] = useState(0);
  const d = sag(t / 1000, b, w);
  return (
    <div className={v.lab}>
      <h3>판이 비틀려 닿는 경우를 먼저 빼기</h3>
      <div className={v.pair}>
        <Range name="판의 두께" min={60} max={140} step={5} value={t} onChange={thickness} unit="µm" />
        <Range name="조립 오차와 초기 휨" min={0} max={400} step={5} value={b} onChange={bow} unit="µm" />
      </div>
      <Range
        name="얇은 판 중앙의 가상 하중"
        min={0}
        max={120}
        step={2}
        value={w}
        onChange={press}
        unit="mN"
      />
      <Metrics
        items={[
          ["판의 자중", F(d.weight, 2), "µm"],
          ["손잡이와 추가 하중", F(d.hand, 2), "µm"],
          ["남는 간격", F(d.gap, 2), "µm"],
        ]}
      />
      <p className={v.note} data-bad={d.gap <= 0}>
        {d.gap > 0
          ? "선형 보 계산에 여유가 남습니다."
          : "유격을 다 썼습니다. 접촉 이후의 계산은 쓰지 않습니다."}{" "}
        뒤집힌 자세에서 판이 위턱을 향해 휩니다. 위턱 위치는 0.55 mm입니다. 손잡이 무게는 판에 고르게 실리고 추가 힘은 폭 8 mm의 보 중심에 집중된다고 가정했습니다.
      </p>
    </div>
  );
}
