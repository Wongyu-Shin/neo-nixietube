"use client";
import { useMemo, useRef, useState } from "react";
import { Choice, Range, Metrics, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import { Grid } from "../../lab/ui";
import {
  type Scenario,
  type Trace,
  positions,
  header,
  parse,
  predict,
  estimate,
  exportTrace,
  sensitivities,
} from "./estimate";
import paired from "../paired.json";
import layout from "../identify.json";

const conditions: Record<Scenario, string> = {
  nominal: "기준 · 0.50 g / 유리 1 mm",
  heavy: "방울 1.00 g",
  light: "방울 0.25 g",
  wall: "벽에 남은 반대 전하 −13 mm",
  remote: "반대 전하가 멀리 있는 경우",
  shift: "센서 기준점 +0.5 mm",
  reverseShift: "센서 기준점 −0.5 mm",
  patch: "이어진 꼬리 1 mm",
  longPatch: "이어진 꼬리 2 mm",
  early: "처음에 주로 대전",
  late: "끝에서 주로 대전",
  halfway: "후반 10 mm만 대전",
  leak: "전하 이완 길이 8 mm",
  gain: "채널 감도 +2% / −2%",
  thick: "유리 1.5 mm",
  film: "유리 위 0.1 mm 절연층",
  af: "AF 표면의 방울 모양",
  fine: "격자 0.25 mm",
  far: "옆 경계를 멀리",
  straight: "초기 설계 · 직선 자국",
  lighter: "검증 · 방울 0.375 g",
  heavier: "검증 · 방울 0.75 g",
  wall2: "검증 · 앞선 자국 −14 mm",
  wall3: "검증 · 앞선 자국 −20 mm",
  near: "검증 · 위치 +0.25 mm",
  nearBack: "검증 · 위치 −0.25 mm",
  finePatch: "검증 · 꼬리 0.5 mm",
  coat: "검증 · AF 모양과 절연층",
  glass2: "검증 · 유리 1.25 mm / εᵣ 6",
  mixA: "검증 A · 큰 방울과 꼬리",
  mixB: "검증 B · 작은 방울과 절연층",
  mixC: "검증 C · AF 모양과 긴 꼬리",
};
const methods = ["최소제곱", "좌우 대칭", "최대 오차 억제"];
const colors = ["#ff9459", "#94dce7"];
const fmt = (n: number, d = 2) => (Math.abs(n) < 0.5 * 10 ** -d ? 0 : n).toFixed(d);
const pct = (n: number) => fmt(n * 100, 2) + "%";

function Graph({
  measured,
  fitted,
  at,
  unit = "pC",
}: {
  measured: Trace;
  fitted?: Trace;
  at: number;
  unit?: string;
}) {
  const max = Math.max(0.001, ...[...measured, ...(fitted ?? [])].flat().map(Math.abs)) * 1.04;
  const X = (i: number) => 70 + i * 13;
  const Y = (a: number) => 125 - (94 * a) / max;
  const path = (p: number[]) => "M" + p.map((t, i) => X(i) + "," + Y(t).toFixed(3)).join("L");
  return (
    <div className={s.plate}>
      <svg viewBox="0 0 614 270" role="img" aria-label={"왼쪽 A와 오른쪽 B 채널의 위치별 " + unit}>
        {[-1, 0, 1].map((v) => (
          <g key={v}>
            <path d={"M70 " + Y(v * max) + "H590"} stroke={v ? "#242b35" : "#465361"} />
            <text x={61} y={Y(v * max) + 5} textAnchor="end" fontSize={15}>
              {fmt(v * max, max < 1 ? 2 : 1)}
            </text>
          </g>
        ))}
        {[0, 10, 20, 30, 40].map((i) => (
          <g key={i}>
            <path d={"M" + X(i) + " 31v188"} stroke="#222d35" />
            <text x={X(i)} y="244" textAnchor="middle" fontSize="16">
              {positions[i]}
            </text>
          </g>
        ))}
        <text x="12" y="18" fontSize="14">
          {unit}
        </text>
        <text x="508" y="263" fontSize="15">
          x / mm
        </text>
        <path d={"M" + X(at) + " 27v197"} stroke="#b7becb" strokeDasharray="3 4" />
        {measured.map((p, i) => (
          <g key={i}>
            <path d={path(p)} stroke={colors[i]} strokeWidth="2.6" fill="none" />
            {fitted && (
              <path
                d={path(fitted[i])}
                stroke={colors[i]}
                opacity=".75"
                strokeWidth="1.7"
                strokeDasharray="4 5"
                fill="none"
              />
            )}
            <circle cx={X(at)} cy={Y(p[at])} r="5" fill={colors[i]} stroke="#101519" strokeWidth="1" />
          </g>
        ))}
      </svg>
    </div>
  );
}
function Track({ at }: { at: number }) {
  const x = 300 + positions[at] * 17;
  return (
    <svg viewBox="0 0 600 162" role="img" aria-label="바닥에 붙인 두 센서와 방울의 겹침">
      <rect x="6" y="15" width="588" height="124" rx="60" fill="#0d0e12" stroke="#374450" />
      <path d="M50 77H550" stroke="#596676" strokeDasharray="4 5" />
      {[215, 308.5].map((v, i) => (
        <g key={v}>
          <rect
            x={v}
            y={26}
            width={76.5}
            height={102}
            rx={2}
            fill={colors[i]}
            fillOpacity=".25"
            stroke={colors[i]}
          />
          <text x={v + 38} y={88} textAnchor="middle" fontSize={26}>
            {"AB"[i]}
          </text>
        </g>
      ))}
      <circle cx={x} cy={77} r={51.35} fill="#aecde2" fillOpacity=".12" stroke="#f1f7fd" strokeWidth={1.6} />
      <circle cx={x} cy={77} r={43.9} fill="none" stroke="#b1ccde" strokeDasharray="3 3" />
      <circle cx={x} cy={77} r={4} fill="#ebf3ff" />
      <text x="130" y="157" textAnchor="middle" fontSize="16">
        −10 mm
      </text>
      <text x="470" y="157" textAnchor="middle" fontSize="16">
        +10 mm
      </text>
    </svg>
  );
}

export function Analyzer() {
  const [mode, switchMode] = useState<"demo" | "file">("demo");
  const [q, setQ] = useState(100),
    [fresh, setFresh] = useState(0);
  const [scenario, choose] = useState<Scenario>("mixA"),
    [at, move] = useState(20);
  const [csv, write] = useState(""),
    [problem, show] = useState("");
  const [noise, setNoise] = useState(1),
    [walk, toggle] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const result = useMemo(() => {
    if (mode === "demo") return { data: predict(q, fresh, scenario), error: "" };
    if (problem || !csv.trim()) return { data: null, error: problem };
    try {
      return { data: parse(csv), error: "" };
    } catch (e) {
      return { data: null, error: (e as Error).message };
    }
  }, [mode, q, fresh, scenario, csv, problem]);
  const fit = result.data ? estimate(result.data) : null;
  const scale = walk ? paired.randomWalk95 : paired.abs95;
  const example = mode === "demo";
  return (
    <div className={s.plot}>
      <div className="picks">
        <button aria-pressed={example} onClick={() => switchMode("demo")}>
          합성 신호
        </button>
        <button aria-pressed={!example} onClick={() => switchMode("file")}>
          내 CSV
        </button>
      </div>
      {example ? (
        <>
          <div className={s.panes}>
            <Choice
              name="실제 조건으로 가정할 상황"
              value={scenario}
              options={conditions}
              onChange={(v) => choose(v as Scenario)}
            />
          </div>
          <div className={s.panes} style={{ marginTop: 16 }}>
            <Range
              name="들어올 때 전하 Q₀"
              min={-300}
              max={300}
              step={5}
              value={q}
              onChange={setQ}
              unit="pC"
            />
            <Range
              name="이동하며 생긴 전하 ΔQ"
              min={-300}
              max={300}
              step={5}
              value={fresh}
              onChange={setFresh}
              unit="pC"
            />
          </div>
          <div className={s.toolbar}>
            <button
              onClick={() => {
                choose("nominal");
                setQ(0);
                setFresh(50);
              }}
            >
              새 전하만
            </button>
            <button
              onClick={() => {
                choose("mixA");
                setQ(100);
                setFresh(0);
              }}
            >
              오판 시험 A
            </button>
            <button
              onClick={() => {
                choose("early");
                setQ(0);
                setFresh(100);
              }}
            >
              초반 대전
            </button>
            <button onClick={() => saveText("synthetic-" + scenario + ".csv", exportTrace(result.data!))}>
              합성 CSV 저장
            </button>
          </div>
          <p className={s.quiet}>
            정답을 아는 모의 기록입니다. 추정에 쓰는 계수는 고른 대전을 가정한 기준 모형과 미리 정한 교란
            조건에서 계산했습니다. 아래의 잡음 설정은 원본 신호를 바꾸지 않습니다.
          </p>
        </>
      ) : (
        <div className={s.file}>
          <b>위치 동기화한 두 채널의 누적 전하</b>
          <p className={s.quiet}>
            첫 줄은 {header}입니다. −10.0부터 +10.0 mm까지 0.5 mm 간격으로 채널 A, B에 들어온 전하를 부호와
            함께 씁니다. 1행마다 위치가 증가해야 합니다. 64 KiB 이하 파일을 이 기기 안에서만 읽습니다.
          </p>
          <input
            type="file"
            aria-label="측정 CSV 열기"
            accept=".csv,text/csv"
            ref={file}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              show("");
              write("");
              try {
                if (f.size > 65536) throw Error("64 KiB 이하인 기록을 선택하세요.");
                const t = await f.text();
                if (file.current?.files?.[0] === f) write(t);
              } catch (e) {
                show((e as Error).message);
              }
            }}
          />
          <textarea
            aria-label="측정 기록 붙여넣기"
            maxLength={65536}
            rows={5}
            placeholder={header + "\n-10,0,0\n-9.5,0.2,-0.1"}
            value={csv}
            onChange={(e) => {
              if (file.current) file.current.value = "";
              show("");
              write(e.target.value);
            }}
          />
          <div className={s.toolbar}>
            <button onClick={() => saveText("metal-input.csv", exportTrace())}>빈 양식</button>
            <button
              onClick={() => {
                write("");
                show("");
                if (file.current) file.current.value = "";
              }}
            >
              기록 지우기
            </button>
          </div>
          {result.error && (
            <p className={s.warn} role="alert">
              {result.error}
            </p>
          )}
        </div>
      )}
      {fit && (
        <>
          <Track at={at} />
          <p className={s.quiet}>
            기준 셀의 평면도입니다. 바깥 원은 방울의 가장 넓은 부분, 점선은 바닥과 닿는 자리입니다.
          </p>
          <Graph measured={fit.channels} fitted={fit.fitted} at={at} />
          <div className={s.legend}>
            {colors.map((color, i) => (
              <span key={i}>
                <i style={{ background: color }} />
                {"AB"[i]} {fmt(fit.channels[i][at])} pC
              </span>
            ))}
            <span>점선은 기준 모형의 최소제곱 적합</span>
          </div>
          <Range
            name="방울 중심"
            value={at}
            min={0}
            max={40}
            onChange={move}
            format={(n) => positions[n].toFixed(1) + " mm"}
          />
          <Metrics
            items={[
              ["최소제곱 Q₀", fmt(fit.pre), "pC"],
              ["잔차의 제곱평균제곱근", fmt(fit.rms), "pC"],
              ["신호 대비 잔차", fit.relative == null ? "무신호" : pct(fit.relative)],
            ]}
          />
          <h3>새 전하 ΔQ 추정값 비교</h3>
          <div className="picks">
            <button aria-pressed={!walk} onClick={() => toggle(false)}>
              위치마다 독립 잡음
            </button>
            <button aria-pressed={walk} onClick={() => toggle(true)}>
              적분 오차 누적
            </button>
          </div>
          <Range
            name={walk ? "매 구간 오차의 표준편차" : "각 표본 오차의 표준편차"}
            value={noise}
            min={0}
            max={10}
            step={0.1}
            unit="pC"
            onChange={setNoise}
          />
          <Grid
            heads={["계산법", "추정 ΔQ", ...(example ? ["정답과 차이"] : []), "잡음의 95% 절댓값"]}
            rows={fit.estimates.map((v, i) => [
              methods[i],
              fmt(v) + " pC",
              ...(example ? [fmt(v - fresh) + " pC"] : []),
              fmt(noise * scale[i]) + " pC",
            ])}
          />
          <p className={s.status}>
            {fit.relative === null
              ? "위치에 따라 달라지는 신호가 없습니다. 단위와 배선을 확인하세요."
              : example
                ? "실제 입력으로 둔 ΔQ는 " +
                  fresh +
                  " pC입니다. " +
                  (fresh === 0
                    ? "표의 0에서 벗어난 값은 대전이 없는 상황에서 생긴 오판입니다."
                    : "차이에는 기준 모형과 합성 조건의 차이가 포함됩니다.")
                : "단위, 극성, 신호의 시간 정렬과 무이동 대조 기록을 함께 확인하세요. 이 표만으로 대전 여부를 확정할 수 없습니다."}
          </p>
          <p className={s.quiet}>
            가운데를 더 많이 반영한 Q<sub>중앙</sub>은 {fmt(fit.window)} pC입니다.{" "}
            <a href="#window">06절의 가중 범위</a>를 확인하세요.
          </p>
          <p className={s.quiet}>
            95% 열은 가정한 정규 잡음만 넣은 1만 회 계산에서 구했습니다. 형상·누설·채널 감도 오차를 포함한
            신뢰구간으로 쓰면 안 됩니다. 모든 채널은 자체 평균을 뺀 값입니다.
          </p>
          <div className={s.toolbar}>
            <button
              onClick={() =>
                saveText(
                  (example ? "demo-" + scenario : "local") + "-fit.csv",
                  "source,method,delta_pC,noise95_pC,noise_mode,sample_sd_pC\n" +
                    fit.estimates
                      .map((v, i) =>
                        [
                          example ? "synthetic-" + scenario : "input",
                          methods[i],
                          v,
                          noise * scale[i],
                          walk ? "increment" : "independent",
                          noise,
                        ].join(","),
                      )
                      .join("\n") +
                    "\n",
                )
              }
            >
              계산표 저장
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function Robustness() {
  const [held, select] = useState(true),
    [i, method] = useState(2);
  const group = held ? "held" : "train";
  const score = sensitivities(group);
  return (
    <div className={s.plot}>
      <h3>같은 센서, 다른 가중치</h3>
      <div className="picks">
        {methods.map((m, n) => (
          <button key={n} onClick={() => method(n)} aria-pressed={i === n}>
            {m}
          </button>
        ))}
      </div>
      <Graph measured={paired.weights[i] as Trace} at={20} unit="계수" />
      <p className={s.quiet}>
        가로축은 방울 위치, 세로축은 각 표본에 곱할 수입니다. 주황은 A, 하늘색은 B입니다. 82개 곱을 모두
        더하면 ΔQ 추정값이 됩니다.
      </p>
      <div className="picks" style={{ marginTop: 18 }}>
        <button aria-pressed={held} onClick={() => select(true)}>
          따로 둔 12개 조건
        </button>
        <button aria-pressed={!held} onClick={() => select(false)}>
          설계한 9개 조건
        </button>
      </div>
      <Grid
        heads={["조건", "기존 전하 혼입률", "새 전하 배율"]}
        rows={paired[group].map((key) => {
          const k = key as Scenario;
          const r = paired.cases[k][i];
          return [conditions[k], pct(r[0]), fmt(r[1], 3) + "배"];
        })}
      />
      <Metrics
        items={[
          ["최대 혼입 절댓값", pct(score[i].leak)],
          ["최소 배율", fmt(score[i].gainMin, 3)],
          ["최대 배율", fmt(score[i].gainMax, 3)],
        ]}
      />
    </div>
  );
}
export function Pads() {
  const [at, set] = useState(0);
  const p = layout.survey[at];
  return (
    <div className={s.plot}>
      <h3>평가한 전극 {layout.survey.length}쌍</h3>
      <Range
        name="후보 순위"
        min={1}
        max={layout.survey.length}
        value={at + 1}
        onChange={(v) => set(v - 1)}
      />
      <div className={s.plate}>
        <svg viewBox="0 0 580 304" role="img" aria-label="구리판의 길이와 폭, 오차 순위">
          <rect
            x={290 - 14 * p.extent}
            y={148 - 7 * p.width}
            width={14 * (p.extent - p.gap / 2)}
            height={14 * p.width}
            fill="#ba6e40"
          />
          <rect
            x={290 + 7 * p.gap}
            y={148 - 7 * p.width}
            width={14 * (p.extent - p.gap / 2)}
            height={14 * p.width}
            fill="#7499a6"
          />
          <path d="M150 148H430M290 20V272" stroke="#fff7" strokeDasharray="5 5" />
          <circle cx="290" cy="148" r="36.15" stroke="#f3efe0" fill="none" strokeWidth="2" />
          <text x="290" y="294" textAnchor="middle" fontSize="16">
            판 한 장 {p.extent - p.gap / 2} × {p.width} mm · 사이 {p.gap} mm
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["큰 쪽 표준편차", fmt(p.worst), "배"],
          ["열 사이 상관", fmt(p.corr, 3)],
          ["최대 차동 용량", fmt(p.cap, 3), "pF"],
        ]}
      />
      <p className={s.quiet}>
        처음 후보를 줄일 때는 1 mm마다 표본을 얻고 자국을 직선 띠로 놓았습니다. 원은 0.5 g 방울의
        접촉부입니다. 최종 분석기는 1위 한 쌍에만 맞습니다.
      </p>
    </div>
  );
}
