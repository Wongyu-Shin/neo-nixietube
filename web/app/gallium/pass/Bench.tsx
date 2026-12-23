"use client";
import { useMemo, useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Range, Metrics } from "../../study/Controls";
import { Curves } from "../memory/Bench";
import { options, names, F } from "../memory/model";
import {
  gate,
  sample,
  example,
  profiles,
  methods,
  choices,
  selection,
  design,
  parse,
  scenarios,
  durations,
} from "./model";
import v from "../orbit/drum.module.css";
import s from "./bench.module.css";

export function Triple() {
  const [m, metal] = useState(40),
    [b, lower] = useState(1),
    [t, upper] = useState(0),
    [u, skew] = useState(50),
    [d, patch] = useState(false);
  const r = sample(u / 100, m, b, t, d);
  const lines = [0, 1].map((i) => r.array.map((a) => a[i] - r.array[0][i]));
  return (
    <div className={v.lab}>
      <h3>이미 대전된 방울을 지나가게 하면</h3>
      <div className="picks">
        {["기준", "도착이 1% 늦음", "양면이 같음", "유리 전하 없음", "아랫면 원형 자국"].map((x, i) => (
          <button
            key={x}
            onClick={() => {
              metal(40);
              lower(i === 3 ? 0 : 1);
              upper(i === 2 ? 1 : 0);
              skew(i === 1 ? 51 : 50);
              patch(i === 4);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Range name="통과 중 방울 전하" unit="pC" min={-40} max={40} value={m} onChange={metal} />
        <Range name="중앙을 지난 시각" unit="%" min={25} max={75} value={u} onChange={skew} />
        <Range name="아래 유리 전하" unit="pC" min={-5} max={5} step={0.1} value={b} onChange={lower} />
        <Range name="위 유리 전하" unit="pC" min={-5} max={5} step={0.1} value={t} onChange={upper} />
      </div>
      <div className="picks">
        <button aria-pressed={!d} onClick={() => patch(false)}>
          아래에 고리
        </button>
        <button aria-pressed={d} onClick={() => patch(true)}>
          아래에 원
        </button>
      </div>
      <Curves
        curves={lines}
        labels={["아래 전선 B", "위 전선 T"]}
        unit="pC"
        tags={["2.5 mm", "4.5 mm", "6.5 mm"]}
        index={1}
      />
      <p className={v.caption}>
        세로축은 첫 위치에서 계측기를 0으로 맞춘 뒤 들어온 양입니다. 가로축은 높이입니다. 이 예시는 누설과
        계측기 오차를 끈 상태입니다.
      </p>
      <Grid
        heads={["전선", "첫 값", "중앙", "끝", "직선에서 벗어난 양"]}
        rows={lines.map((a, i) => [i ? "T" : "B", "0", F(a[1], 5), F(a[2], 5), F(r.d[i], 5)])}
      />
      <Metrics
        items={[
          ["대칭을 가정한 값", F(r.classic, 3), "pC"],
          ["시각 보정 뒤", F(r.found, 3), "pC"],
          ["판독 오차만 반영", "±" + F(r.model.limit, 3), "pC"],
        ]}
      />
      <p className={v.note} data-bad={d || t !== 0}>
        {d
          ? "원의 아래 전하에 " + F(r.model.disk, 3) + "배를 곱한 값으로 보입니다. "
          : "아래 고리의 계수는 1입니다. "}
        윗면 고리의 전하는 {F(r.model.top, 3)}배로 섞입니다.{" "}
        {t !== 0
          ? "윗면이 비었다고 가정하면 아래 전하를 잘못 추정합니다."
          : u === 50
            ? "양면의 고리 모양이 같으면 두 전하의 차이가 나옵니다."
            : "실제 통과 시각으로 계수를 다시 계산했습니다."}
      </p>
      <p className={v.caption}>
        적용한 계수는 아래 {F(r.model.weights[0], 3)}, 위 {F(r.model.weights[1], 3)}입니다. 판독 오차는 여섯
        값에 각각 ±2 fC씩 어떤 방향으로든 들어갈 수 있다고 설정했습니다. 시간 오차나 감도 차이는 들어 있지
        않습니다.
      </p>
    </div>
  );
}

const sizes = [0.5, 1, 1.5, 2, 3];
export function Geometry() {
  const [radius, R] = useState(9),
    [glass, D] = useState(2);
  const row = design(radius, glass),
    best = gate.screen.reduce((a, b) => (a.score < b.score ? a : b));
  const group = gate.screen.filter((x) => x.thickness === glass);
  return (
    <div className={v.lab}>
      <h3>전극 반지름과 벽 두께 165조합</h3>
      <div className="picks">
        <button
          onClick={() => {
            R(3.5);
            D(1);
          }}
        >
          가장 큰 신호
        </button>
        <button
          onClick={() => {
            R(best.radius);
            D(best.thickness);
          }}
        >
          가장 작은 오차 합
        </button>
      </div>
      <div className={v.pair}>
        <Range name="전극 반지름" min={1} max={9} value={radius} onChange={R} unit="mm" step={0.25} />
        <Choice
          name="유리 세 면 두께"
          options={Object.fromEntries(sizes.map((x) => [x, x + " mm"]))}
          value={String(glass)}
          onChange={(x) => D(+x)}
        />
      </div>
      <Metrics
        items={[
          ["1 pC가 만든 차이", F(1000 * row.k, 2), "fC"],
          ["오차 합", "±" + F(row.score, 3), "pC"],
          ["바깥 고리 폭", F(10 + glass - radius - 0.1, 2), "mm"],
        ]}
      />
      <svg viewBox="0 0 430 190" className={v.diagram} role="img" aria-label="반지름에 따른 오차 항목과 합계">
        <defs>
          <pattern width="6" height="6" id="rimStrip" patternUnits="userSpaceOnUse">
            <path d="M0 0L6 6" stroke="#7a8998" strokeWidth="2" />
          </pattern>
        </defs>
        <circle cx="78" cy="93" r={(10 + glass) * 5} fill="url(#rimStrip)" />
        <circle cx="78" cy="93" r="50" stroke="#fff" fill="none" strokeDasharray="3 3" />
        <circle cx="78" cy="93" r={radius * 5} fill="#df9245" stroke="#0a161c" strokeWidth="1.4" />
        <path d={"M78 93h" + radius * 5} stroke="white" />
        <text x="78" y="180" textAnchor="middle">
          R {F(radius, 2)} mm
        </text>
        {group.map((q, i) => {
          const scale = 118 / Math.max(...group.map((x) => x.score));
          return (
            <g
              key={i}
              transform={"translate(" + (162 + 7.7 * i) + ",149)"}
              opacity={q.radius === radius ? 1 : 0.52}
            >
              <rect x="0" y={-scale * q.delta} width="5.8" height={scale * q.delta} fill="#ffc284" />
              <rect
                x="0"
                y={-scale * (q.delta + q.mismatch)}
                width="5.8"
                height={scale * q.mismatch}
                fill="#78e5de"
              />
              <rect x="0" y={-scale * q.score} width="5.8" height={scale * q.ringDrift} fill="#baafff" />
              {q.radius === radius && <path d={"M3 -146V-126"} stroke="#fff" strokeWidth="2" />}
            </g>
          );
        })}
        <text x="161" y="176">
          1
        </text>
        <text x="285" y="176" textAnchor="middle">
          5
        </text>
        <text x="417" y="176" textAnchor="end">
          9 mm
        </text>
      </svg>
      <div className={v.legend}>
        {[
          "판독 ±" + F(row.delta, 3),
          "감도 ±" + F(row.mismatch, 3),
          "고리 안 위치 ±" + F(row.ringDrift, 3),
        ].map((x, i) => (
          <span key={x}>
            <i style={{ background: ["#ffc284", "#78e5de", "#baafff"][i] }} />
            {x} pC
          </span>
        ))}
      </div>
      <p className={v.caption}>
        왼쪽 점선은 안지름 20 mm입니다. 오른쪽은 두께를 고정한 채 반지름을 0.25 mm씩 키운 결과입니다. 막대
        높이는 선택한 두께에서 가장 큰 오차 합을 기준으로 바뀝니다.
      </p>
    </div>
  );
}

const opts = (a: number[], unit: string) => Object.fromEntries(a.map((x) => [x, x + " " + unit]));
export function Motion() {
  const [oil, O] = useState(0),
    [glass, G] = useState(0),
    [sec, T] = useState(2),
    [m, M] = useState(40),
    [upper, U] = useState(0),
    [selected, Filt] = useState(3);
  const rows = gate.trial.filter((r) => r.glass === glass && r.oil === oil && r.duration === sec);
  const measure = (r: (typeof rows)[number]) => r.metal * m + r.ring + r.top * upper;
  const weights = gate.methods[selected].weights;
  return (
    <div className={v.lab}>
      <h3>누설이 있을 때 1 pC를 어떻게 읽을까</h3>
      <div className={v.pair}>
        <Choice name="통과 중 오일" value={String(oil)} options={options(names)} onChange={(v) => O(+v)} />
        <Choice name="통과 중 유리" value={String(glass)} options={options(names)} onChange={(v) => G(+v)} />
        <Choice
          name="통과에 걸린 시간"
          value={String(sec)}
          options={opts(durations, "초")}
          onChange={(v) => T(+v)}
        />
        <Choice
          name="그래프에 그릴 방법"
          value={String(selected)}
          options={options(methods)}
          onChange={(v) => Filt(+v)}
        />
        <Range name="시작 전하" value={m} min={-40} max={40} unit="pC" onChange={M} />
        <Range name="윗면 초기 전하" value={upper} min={-3} max={3} step={0.1} unit="pC" onChange={U} />
      </div>
      <Grid
        heads={["판독 방법", "방울 영향", "아래 영향", "위 영향", "추정값"]}
        rows={rows.map((r, i) => [
          methods[i],
          F(m * r.metal, 3),
          F(r.ring, 3),
          F(upper * r.top, 3),
          <b key={i}>{F(measure(r), 3)}</b>,
        ])}
      />
      <p className={v.note} data-bad={Math.abs(measure(rows[selected]) - 1) > 0.5}>
        {methods[selected]} 방법으로 읽으면 {F(measure(rows[selected]), 4)} pC입니다. 목표 1 pC와의 차이는{" "}
        {F(measure(rows[selected]) - 1, 4)} pC입니다.
      </p>
      <Curves
        curves={[0, 1].map((i) => weights.map((w) => w[i]))}
        index={16}
        labels={["아래 판 계수", "위 판 계수"]}
        tags={gate.calibration.z.map((x) => x + " mm")}
        unit="배"
      />
      <p className={v.caption}>
        표의 단위는 pC입니다. 각 계수에 해당 시점의 판독값을 곱해 모두 더합니다. 위치와 시각은 정확히 알고,
        감도 차이와 판독 오차를 끈 일정 속도 시험입니다. 위치 오차 반영은 흔들림을 고려해 계산해 둔 계수를
        쓰는 방법의 이름입니다.
      </p>
    </div>
  );
}

export function Joint() {
  const [p, S] = useState(2),
    [mat, A] = useState(1),
    [sec, T] = useState(2),
    [dz, H] = useState(10),
    [bias, I] = useState(0.5);
  const group = selection(mat, sec, bias, dz, p);
  const alpha = [0, 0.55, 0.4][p],
    beta = [0, 0, 0.28][p];
  const spacing = gate.calibration.t.map(
    (u) => u + (alpha * Math.sin(2 * Math.PI * u)) / (2 * Math.PI) + beta * u * (1 - u),
  );
  const peak = Math.max(...group.map((x) => x.p95), 0.5);
  return (
    <div className={v.lab}>
      <h3>같은 512회 기록에 적용한 세 방법</h3>
      <div className={v.pair}>
        <Choice name="속도 변화" options={options(profiles)} value={String(p)} onChange={(k) => S(+k)} />
        <Choice
          name="시간 조합"
          options={options(scenarios.map(([o, g]) => names[o] + " / " + names[g]))}
          value={String(mat)}
          onChange={(x) => A(+x)}
        />
        <Choice
          name="이동 시간"
          options={opts([0.5, 2, 5], "초")}
          value={String(sec)}
          onChange={(x) => T(+x)}
        />
        <Choice
          name="각 지점의 위치 오차"
          options={opts([1, 10, 25], "µm")}
          value={String(dz)}
          onChange={(x) => H(+x)}
        />
        <Choice
          name="남은 기준 전류 오차"
          options={opts([0.5, 20], "fA")}
          value={String(bias)}
          onChange={(x) => I(+x)}
        />
      </div>
      <p className={v.caption}>
        시간 조합은 오일 / 유리 순서입니다. 눈금 33개는 같은 거리마다 지나간 시각입니다. 촘촘한 곳일수록 빨리
        지나갑니다.
      </p>
      <svg
        className={v.diagram}
        viewBox="0 0 440 232"
        role="img"
        aria-label="통과 시각 분포와 세 방법에서 얻은 절대오차의 95백분위"
      >
        {spacing.map((u, i) => (
          <rect
            key={i}
            x={F(12 + 414 * u,4)}
            y="9"
            height={i % 8 ? 15 : 23}
            width="1.9"
            fill={i === 16 ? "#ffc284" : "#91b3c8"}
          />
        ))}
        <text x="12" y="50">
          0
        </text>
        <text x={F(12 + 414 * spacing[16],4)} y="50" textAnchor="middle">
          {F(sec * spacing[16], 3)}초
        </text>
        <text x="428" y="50" textAnchor="end">
          {sec}초
        </text>
        {group.map((q, i) => (
          <g key={i} transform={"translate(12," + (79 + i * 54) + ")"}>
            <text className={v.name}>{choices[i]}</text>
            <text x="416" textAnchor="end">
              {F(q.p95, 3)} pC
            </text>
            <rect y="11" width="415" height="9" rx="3" fill="#2d3842" />
            <rect
              y="11"
              width={(415 * q.p95) / peak}
              height="9"
              rx="3"
              fill={["#f4bc84", "#8cb3e1", "#79e0d1"][i]}
            />
          </g>
        ))}
      </svg>
      <Grid
        heads={["방법", "중앙 오차", "95백분위", "최대 오차", "0 이하"]}
        rows={group.map((r, i) => [
          choices[i],
          F(r.median, 3),
          F(r.p95, 3),
          F(r.worst, 3),
          Math.round(r.wrong * r.n) + " / " + r.n,
        ])}
      />
      <p className={v.note} data-bad={group[2].p95 > 0.5}>
        시각별 가중치에서 오차의 95백분위는 {F(group[2].p95, 3)} pC입니다.{" "}
        {group[2].p95 < group[1].p95
          ? "이 조건에서는 속도를 반영하는 편이 유리합니다."
          : "이 조건에서는 고정 계수의 오차가 더 작거나 같습니다."}{" "}
        {group[2].p95 > 0.5
          ? "1 pC를 ±0.5 pC 이내로 읽는 기준에 미달합니다."
          : "이번 표본에서는 1 pC를 ±0.5 pC 이내로 읽는 기준을 넘었습니다."}
      </p>
      <p className={v.caption}>
        오차는 모두 참값 1 pC와의 절대 차이입니다. 95백분위가 0.5 pC라면 표본의 약 95%에서 오차가 그보다
        작거나 같다는 뜻입니다. 선택한 범위의 모의 자료로 실물 합격률을 추정하지 않습니다.
      </p>
    </div>
  );
}

function saveRows(a: number[][], w: number[]) {
  const data = [
    "z_mm,t_s,B_pC,T_pC,wB,wT,term_pC",
    ...a.map(([t, b, c], k) =>
      [gate.calibration.z[k], t, b, c, w[2 * k], w[2 * k + 1], b * w[2 * k] + c * w[2 * k + 1]].join(","),
    ),
  ];
  const url = URL.createObjectURL(new Blob([data.join("\n") + "\n"], { type: "text/csv" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = "crossing.csv";
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function Record() {
  const [text, set] = useState(() => example(2)),
    [drift, current] = useState(0.5),
    [index, change] = useState(16);
  const result = useMemo(() => parse(text), [text]),
    r = result.result;
  return (
    <div className={v.lab}>
      <h3>두 전선의 누적 기록 넣기</h3>
      <p className={v.caption}>
        시작 높이 2.5 mm에서 6.5 mm까지 0.125 mm마다 한 행입니다. 시각(초), 아래 판 값(pC), 위 판 값(pC)
        순으로 33행을 붙여 넣으세요. 첫 줄의 영문 열 이름은 생략할 수 있습니다. 값은 이 브라우저 안에서만
        처리합니다.
      </p>
      <div className="picks">
        {profiles.map((x, i) => (
          <button key={x} onClick={() => set(example(i))} aria-pressed={text === example(i)}>
            {x}
          </button>
        ))}
      </div>
      <textarea
        className={s.paste}
        spellCheck={false}
        aria-label="33행 통과 기록"
        value={text}
        onChange={(e) => set(e.target.value)}
        aria-invalid={!r}
      />
      {r ? (
        <>
          <Metrics items={r.summary.map((a, i) => [choices[i], F(a.amount, 3), "pC"])} />
          <p className={v.caption}>
            {profiles.some((_, i) => text === example(i))
              ? "예시는 아래 고리 +1 pC, 방울 +40 pC, 위 고리 0 pC입니다. 두 재료의 완화 시간은 24.44초이고 위치 오차 ±10 µm, 잔류 전류 ±0.5 fA를 적용한 표본 하나입니다."
              : "입력한 열은 아래에서 위로 지나간 단일 구간을 가정합니다. 원점이 다른 두 계측기여도 됩니다."}
          </p>
          <div className={v.pair}>
            <Range
              name="기록에서 볼 위치"
              min={0}
              max={32}
              value={index}
              onChange={change}
              format={(k) => F(gate.calibration.z[k], 3) + " mm"}
            />
            <Range
              name="기준 전류 불확실성"
              unit="fA"
              min={0}
              max={20}
              step={0.5}
              value={drift}
              onChange={current}
            />
          </div>
          <Curves
            labels={["아래 판의 가중치", "위 판의 가중치"]}
            curves={[0, 1].map((j) => r.a.map((_, i) => r.weights[2][2 * i + j]))}
            unit="배"
            tags={gate.calibration.z.map((x) => x + " mm")}
            index={index}
          />
          <Grid
            heads={["위치 " + (index + 1), "누적량 (pC)", "가중치", "합에 들어가는 양"]}
            rows={["아래 판", "위 판"].map((side, i) => [
              side,
              F(r.a[index][1 + i], 6),
              F(r.weights[2][2 * index + i], 5),
              F(r.a[index][1 + i] * r.weights[2][2 * index + i], 5),
            ])}
          />
          <Grid
            heads={["방법", "윗면 계수", "판독 오차 상한", "기준 전류 영향"]}
            rows={r.summary.map((s, i) => [
              choices[i],
              F(s.top, 3),
              F(s.error, 3) + " pC",
              F(s.drift * drift, 3) + " pC",
            ])}
          />
          <p
            className={v.note}
            data-bad={r.summary[2].error + drift * r.summary[2].drift >= Math.abs(r.summary[2].amount)}
          >
            {r.summary[2].error + drift * r.summary[2].drift >= Math.abs(r.summary[2].amount)
              ? "판독과 기준 전류 오차만으로도 부호를 확정하기 어렵습니다."
              : "두 오차의 상한을 합쳐도 결과가 0을 지나지 않습니다. 다른 오차도 확인해야 합니다."}{" "}
            윗면과 아랫면 자국의 위치, 누설, 시각, 전극과 금속의 모양은 추가 오차를 만듭니다.
          </p>
          <p className={v.caption}>
            판독 오차 상한은 각 값이 최대 2 fC 틀리고 그 방향이 가장 나쁘게 겹쳤을 때입니다. 위에서 본 512회
            표본의 백분위와는 다릅니다. 아래 표를 저장하면 각 행의 기여를 다시 더할 수 있습니다.
          </p>
          <div className="picks">
            <button onClick={() => saveRows(r.a, r.weights[2])}>가중치와 기여량 저장</button>
          </div>
        </>
      ) : (
        <p role="alert" className={v.note} data-bad="true">
          {result.error}
        </p>
      )}
    </div>
  );
}
