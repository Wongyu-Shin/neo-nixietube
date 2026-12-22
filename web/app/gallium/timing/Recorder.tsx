"use client";
import { useId, useState } from "react";
import { Choice, Metrics, Range, saveText } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import { parse, header, example, bounds, signal, plan, type Gate } from "./inverse";
const fmt = (n: number) =>
  n === 0
    ? "0"
    : Math.abs(n) < 0.001 || Math.abs(n) >= 10000
      ? n.toExponential(3)
      : String(+n.toPrecision(5));
const span = (a: number, b: number) => (a === b ? fmt(a) : fmt(a) + " ~ " + fmt(b));
type Model = ReturnType<typeof bounds>;
const blue = "#83d9eb",
  amber = "#ff9657";
function Graph({ m }: { m: Model }) {
  const streams = [m.lower, ...(m.upper ? [m.upper] : [])];
  const { start, width, step } = m;
  const lim = Math.max(1, ...streams.map((q) => q.initial), ...m.bins.map((q) => q[1]));
  const top = lim * 1.06,
    end = (start + 2 * step + width) * 1.05;
  const x = (t: number) => 84 + (534 * t) / end;
  const log = lim > 35;
  const norm = (v: number) => (log ? Math.log1p(v) / Math.log1p(top) : v / top);
  const y = (v: number) => 266 - 226 * norm(v);
  const marks = log
    ? [
        0,
        ...Array.from({ length: Math.floor(Math.log10(top)) + 1 }, (_, i) => 10 ** i).filter(
          (v, i, a) => (i === 0 || i % Math.ceil(a.length / 6) === 0) && norm(v) > 0.08,
        ),
      ]
    : [0, 0.25, 0.5, 0.75, 1].map((v) => lim * v);
  return (
    <>
      <div className={s.legend}>
        <span>
          <i style={{ background: blue }} />
          처음 값이 가장 작은 곡선
        </span>
        {m.upper && (
          <span>
            <i style={{ background: amber }} />
            가장 큰 곡선
          </span>
        )}
        <span>
          <i style={{ background: "#bfc7ab" }} />
          평균을 내는 구간
        </span>
      </div>
      <svg
        viewBox="0 0 664 328"
        role="img"
        aria-label="첫 두 구간 평균을 만족하는 감쇠 곡선의 예와 다음 구간 위치"
      >
        {marks.map((q) => (
          <g key={q}>
            <path stroke="#363f48" d={"M84 " + y(q) + "H618"} />
            <text x={73} y={y(q) + 5} textAnchor="end" fontSize={16}>
              {fmt(q)}
            </text>
          </g>
        ))}
        <text x={84} y={22} fontSize={17}>
          전하 크기 / pC
        </text>
        {[0, 1, 2].map((i) => {
          const t = start + i * step;
          return (
            <g key={i}>
              <rect
                x={x(t)}
                y={40}
                width={Math.max(1, x(t + width) - x(t))}
                height={226}
                fill={i === 2 ? "#85bfce" : "#d9dec2"}
                opacity={0.105}
              />
              {m.bins[i] && (
                <g stroke="#f2edca" strokeWidth={2.3}>
                  {m.bins[i].map((v, k) => (
                    <path key={k} d={"M" + x(t) + " " + y(v) + "H" + x(t + width)} />
                  ))}
                </g>
              )}
            </g>
          );
        })}
        {streams.map((q, i) => (
          <g key={i}>
            <polyline
              points={Array.from({ length: 481 }, (_, j) => {
                const t = end * (j / 480) ** 1.65;
                return x(t).toFixed(3) + "," + y(signal(q.parts, t)).toFixed(3);
              }).join(" ")}
              stroke={i ? amber : blue}
              fill="none"
              strokeWidth={3.5}
              strokeDasharray={i ? "8 4" : undefined}
            />
            <circle fill={i ? amber : blue} cx={84} cy={y(q.initial)} r={4.4} />
          </g>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <text key={i} x={x((i * end) / 4)} y={290} fontSize={16} textAnchor="middle">
            {fmt((i * end) / 4)}
          </text>
        ))}
        <text x={350} y={319} fontSize={17} textAnchor="middle">
          기준점에서 보낸 시간 / ms
        </text>
      </svg>
      <p className={s.quiet}>
        음영은 왼쪽부터 1·2·3번째 구간입니다. 크림색 가로선은 각 구간에 입력한 평균값의 범위입니다.{" "}
        {log ? "큰 차이를 보이기 위해 세로 좌표는 log(1 + 전하 크기)로 줄였습니다. " : ""}두 곡선은 첫 두
        구간을 맞춘 예입니다. 세 번째 평균은 곡선의 높이를 일일이 더해 구합니다.
      </p>
    </>
  );
}
function record(m: Model) {
  const sign = m.sign;
  const field = (q: number) => q * sign;
  const limit = m.upper
    ? sign === 1
      ? [m.lower.initial, m.upper.initial]
      : [-m.upper.initial, -m.lower.initial]
    : sign === 1
      ? [m.lower.initial, ""]
      : ["", -m.lower.initial];
  return (
    [
      "first_ms,width_ms,period_ms,tau_min_ms,polarity,y1_low_mag_pC,y1_high_mag_pC,y2_low_mag_pC,y2_high_mag_pC,y3_low_mag_pC,y3_high_mag_pC,pair_low_signed_pC,pair_high_signed_pC,upper_magnitude_unbounded,next_low_signed_pC,next_high_signed_pC,third_check",
      [
        m.start,
        m.width,
        m.step,
        m.tau ?? "",
        m.sign,
        ...m.bins[0],
        ...m.bins[1],
        ...(m.bins[2] ?? ["", ""]),
        ...limit,
        !m.upper,
        field(sign === 1 ? m.low3 : m.high3),
        field(sign === 1 ? m.high3 : m.low3),
        !m.bins[2] ? "absent" : "no_conflict",
      ].join(","),
    ].join("\n") + "\n"
  );
}
function Result({ m }: { m: Model }) {
  const { lower, upper, low3, high3, conflicts, sign } = m;
  const curves = [lower, ...(upper ? [upper] : [])];
  const t = m.start + 2 * m.step;
  return (
    <>
      {conflicts ? (
        <p className={s.warn} role="alert">
          <b>세 번째 구간과 맞지 않습니다.</b> 첫 두 구간으로 예측한 셋째 구간의 크기는 {span(low3, high3)}{" "}
          pC입니다. 이 기록으로 초기값을 결정하지 마세요. 방전, 추가 접촉, 위치 변화와 시간 동기부터
          확인하세요.
        </p>
      ) : (
        <div aria-live="polite">
          <Metrics
            items={[
              ["시작 크기 하한", fmt(lower.initial), "pC"],
              ["시작 크기 상한", upper ? fmt(upper.initial) : "정할 수 없음", upper ? "pC" : undefined],
              ["세 번째 평균 예상", span(low3, high3), "pC"],
              ["가정한 방향", sign > 0 ? "양전하" : "음전하"],
            ]}
          />
          <p className={s.status}>
            {lower.initial === 0 ? "처음 값이 0인 경우도 설명됩니다. " : "0은 이 조건에서 제외됩니다. "}
            {upper
              ? "이 범위는 첫 두 평균만 사용합니다. "
              : "관측 전에 사라지는 성분을 배제할 근거가 없어, 첫 두 평균만으로 유한한 상한을 보장할 수 없습니다. "}
            {m.bins[2] &&
              "세 번째 평균이 예측 범위를 벗어나지 않았습니다. 이 확인으로 가정이 증명되거나 앞의 범위가 좁아지지는 않습니다."}
          </p>
        </div>
      )}
      <Graph m={m} />
      <Grid
        heads={["앞의 두 값에 맞춘 예", "시작 크기", "첫 평균", "둘째 평균", "셋째 평균"]}
        rows={curves.map((q, i) => [
          i ? "상한" : "하한",
          fmt(q.initial),
          fmt(q.first),
          fmt(q.second),
          fmt(signal(q.parts, t, m.width)),
        ])}
      />
      <p className={s.quiet}>
        단위는 모두 pC입니다. 부호를 고정한 뒤 크기를 표시합니다. 각 시각의 전하가 두 곡선 사이에만 있어야
        하는 것은 아닙니다.{" "}
        {upper && upper.parts.length === 2 && (
          <>
            상한 예의 시작 성분은 빨리 사라지는 {fmt(upper.parts[0].charge)} pC와 일정한{" "}
            {fmt(upper.parts[1].charge)} pC입니다.
          </>
        )}
      </p>
      {!conflicts && (
        <button className={s.chip} onClick={() => saveText("timing-result.csv", record(m))}>
          범위 CSV 저장
        </button>
      )}
    </>
  );
}
const presets = {
  same: "같은 두 평균",
  tolerant: "오차와 셋째 값",
  reverse: "음전하",
  jump: "갑작스러운 감소",
  null: "늦은 미검출",
  early: "이른 미검출",
};
type Sample = keyof typeof presets;
export function Recorder() {
  const [raw, setRaw] = useState(example());
  const [bound, setBound] = useState("0.25");
  const [sign, setSign] = useState<1 | -1>(1);
  const [note, setNote] = useState("");
  const id = useId();
  function load(text: string) {
    setRaw(text);
    setNote("");
  }
  function sample(key: Sample) {
    load(example(key));
    setSign(key === "reverse" ? -1 : 1);
    setBound("0.25");
  }
  let m: Model | undefined;
  let error = "";
  try {
    const gates: Gate[] = parse(raw);
    if (bound !== "" && !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(bound))
      throw Error("시정수는 ms 단위의 양수입니다. 모르면 칸을 비워 두세요.");
    m = bounds(gates, bound === "" ? null : Number(bound), sign);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <div className={s.plot}>
      <h3>두 구간으로 시작값의 범위 찾기</h3>
      <div className={s.toolbar}>
        {(Object.keys(presets) as Sample[]).map((key) => (
          <button key={key} onClick={() => sample(key)}>
            {presets[key]}
          </button>
        ))}
      </div>
      <p className={s.quiet}>
        예제 버튼을 누르면 입력이 합성 자료로 바뀝니다. 셋째 줄 다음에 구간 하나를 더 넣으면 예상과
        대조합니다.
      </p>
      <label htmlFor={id}>시작 ms, 평균 길이 ms, 하한 pC, 상한 pC</label>
      <textarea
        id={id}
        rows={5}
        value={raw}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => load(e.target.value)}
      />
      <div className={s.toolbar}>
        <button onClick={() => saveText("timing-input.csv", raw)}>입력 저장</button>
        <button onClick={() => load(header + "\n")}>비우기</button>
      </div>
      <label className={s.file}>
        기기에서 CSV 읽기
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            if (!file) return;
            e.currentTarget.value = "";
            if (file.size > 8192) {
              setNote("8 KB 이하의 CSV를 사용하세요. 기존 입력을 유지했습니다.");
              return;
            }
            try {
              load(await file.text());
            } catch {
              setNote("파일을 읽지 못했습니다. 기존 입력을 유지했습니다.");
            }
          }}
        />
      </label>
      {note && (
        <p role="alert" className={s.warn}>
          {note}
        </p>
      )}
      <div className={s.panes}>
        <Choice
          name="신호 방향"
          value={String(sign)}
          options={{ "1": "양전하 쪽", "-1": "음전하 쪽" }}
          onChange={(v) => setSign(v === "1" ? 1 : -1)}
        />
        <label>
          가장 짧은 시정수 가정 (ms)
          <input
            type="text"
            inputMode="decimal"
            value={bound}
            placeholder="근거 없음"
            style={{
              gridColumn: "1/-1",
              padding: 9,
              borderRadius: 7,
              background: "#0d1013",
              color: "#e9ebee",
              border: "1px solid #393d44",
            }}
            onChange={(e) => setBound(e.target.value.trim())}
          />
        </label>
      </div>
      <div className={s.toolbar}>
        <button onClick={() => setBound("")}>시정수를 모를 때</button>
        <button onClick={() => setBound("0.125")}>0.125 ms</button>
        <button onClick={() => setBound("0.25")}>0.25 ms</button>
        <button onClick={() => setBound("1")}>1 ms</button>
      </div>
      {error ? (
        <p role="alert" className={s.warn}>
          {error}
        </p>
      ) : (
        m && <Result m={m} />
      )}
    </div>
  );
}
export function Planner() {
  const [goal, target] = useState(100),
    [lim, cap] = useState(1),
    [w, duration] = useState(0.25),
    [fast, adjust] = useState(0.25);
  const { maximum, atZero } = plan(goal, lim, w, fast);
  return (
    <div className={s.plot}>
      <h3>기다려도 되는 시간</h3>
      <div className={s.panes}>
        <Range
          name="배제하고 싶은 시작 크기"
          min={5}
          max={300}
          step={5}
          unit="pC"
          value={goal}
          onChange={target}
        />
        <Range name="미검출 구간 상한" min={0.25} max={10} step={0.25} unit="pC" value={lim} onChange={cap} />
        <Range name="평균 길이" min={0.025} max={2.5} step={0.025} unit="ms" value={w} onChange={duration} />
        <Range
          name="가장 빠른 감쇠의 시정수"
          min={0.025}
          max={2}
          step={0.025}
          unit="ms"
          value={fast}
          onChange={adjust}
        />
      </div>
      <Metrics
        items={[
          ["시작 시각 경계", maximum > 0 ? fmt(maximum) : "해당 없음", maximum > 0 ? "ms" : undefined],
          ["즉시 잰 최소 평균", fmt(atZero), "pC"],
        ]}
      />
      <p className={s.status} aria-live="polite">
        {maximum > 0 ? (
          <>
            첫 평균은 <b>{fmt(maximum)} ms보다 일찍</b> 시작해야 미검출로 {goal} pC 이상을 배제할 수 있습니다.
            경계에서는 두 값이 같아 제외할 수 없습니다.
          </>
        ) : (
          "기준점에서 바로 평균을 내도 목표 크기를 배제하기 어렵습니다. 평균 길이를 줄인 뒤 잡음에 따른 미검출 상한을 다시 측정하세요."
        )}
      </p>
      <p className={s.quiet}>
        시계 동기 오차와 검출기의 응답 지연도 이 시간 안에 포함합니다. 평균을 짧게 하면 잡음 상한이 커질 수
        있습니다. 두 입력을 함께 조정하세요.
      </p>
    </div>
  );
}
