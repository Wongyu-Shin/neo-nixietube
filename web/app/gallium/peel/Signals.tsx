"use client";
import { useMemo, useState } from "react";
import { Continuous } from "./EnvelopePanel";
import { Grid } from "../../lab/ui";
import { Plot, cool, warm, purple, f, Switch } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import result from "../core/slate.module.css";
import c from "./peel.module.css";
import {
  series,
  cells,
  fit,
  interval,
  synth,
  csv,
  readCsv,
  limits,
  grid,
  timeLabel,
  type Cell,
} from "./charge";

function Keep({ options, value, change }: { options: Cell[]; value: Cell; change: (c: Cell) => void }) {
  return (
    <select value={value} onChange={(e) => change(e.target.value as Cell)}>
      {options.map((i) => (
        <option key={i} value={i}>
          {cells[i]}
        </option>
      ))}
    </select>
  );
}
const keys = Object.keys(cells) as Cell[];
const compatible = (current: Cell) => keys.filter((k) => series[current].i.join() === series[k].i.join());
const times = [1, 2, 5, 10, 20, 40, 80, 160, 320, Infinity];
const boundsText = (a: number, b: number) => f(a, 3) + " ~ " + f(b, 3) + " µC/m²";
const visible = (x: number) => Math.round(x * 1000) / 1000;
function exportFile(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const brief = {
  alive: "기준 신호",
  moving: "정지 생략",
  small: "약한 신호 · 이동",
  rest: "약한 신호 · 정지",
  later: "약한 신호 · 두 구역용",
  wrong: "유리 오독",
  cal: "두께 보정",
  flipped: "안팎이 반대",
  split: "두 구역 판독",
  thin: "접착 틈",
  none: "무대전 대조",
} as const;
export default function Signals() {
  const [cell, setCell] = useState<Cell>("hold"),
    [model, setModel] = useState<Cell>("hold");
  const [inner, setIn] = useState(0.2),
    [outer, setOut] = useState(0.2),
    [tau, setTau] = useState(20);
  const [fc, setFc] = useState(5),
    [two, setTwo] = useState(false),
    [noise, setNoise] = useState(true);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [clock, setClock] = useState<number>(20),
    [only, setOnly] = useState(false);
  function choose(k: keyof typeof brief) {
    const loss = k === "wrong" || k === "cal";
    const cross = k === "flipped" || k === "split";
    const weak = k === "small" || k === "rest" || k === "later";
    const q = k === "none" ? 0 : weak ? 0.05 : k === "alive" || k === "moving" ? 0.2 : 1;
    const current = k === "small" || k === "moving" ? "moving" : k === "later" ? "split" : "hold";
    setCell(loss ? "thick" : k === "thin" ? "void" : current);
    setModel(k === "cal" ? "thick" : current);
    setTau(20);
    setClock(20);
    setIn(q);
    setOut(cross ? -q : q);
    setNoise(!loss && !cross && k !== "thin");
    setFc(5);
    setFile(null);
    setOnly(loss || k === "thin");
    setTwo(k === "split");
  }
  const res = useMemo(() => {
    try {
      const raw = series[cell];
      const y = file ? readCsv(file.text, raw) : synth(raw, tau, inner, outer, noise);
      const s = series[model];
      const solution = fit(s, y, clock, two);
      const basis = only ? [clock] : grid;
      const allowed = limits(s, y, fc, two, basis);
      const direct = interval(s, y, clock, fc, two);
      return { y, s, solution, allowed, direct, basis };
    } catch (e) {
      return { error: String(e) };
    }
  }, [file, cell, inner, outer, tau, model, clock, fc, two, only, noise]);
  const options = (t: number, fn: (n: number) => void) => (
    <select value={String(t)} onChange={(e) => fn(Number(e.target.value))}>
      {times.map((x) => (
        <option key={x} value={String(x)}>
          {timeLabel(x)}
        </option>
      ))}
    </select>
  );
  const allowed = res.allowed,
    est = res.solution;
  return (
    <div className={s.lab + " " + c.labcontrol} id="readout">
      <div className={s.head}>
        <b>어느 조건이 측정값을 설명할까</b>
        <span>{file ? "불러온 전하" : "모의시험 · 3채널"}</span>
      </div>
      <div className="picks" aria-label="전하 예제">
        {(Object.keys(brief) as (keyof typeof brief)[]).map((k) => (
          <button type="button" key={k} onClick={() => choose(k)}>
            {brief[k]}
          </button>
        ))}
      </div>
      <div className={s.two}>
        <label>
          입력에 쓴 유리와 동작
          <Keep
            options={keys}
            value={cell}
            change={(k) => {
              setCell(k);
              setModel(k);
            }}
          />
        </label>
        <label>
          판독기가 가정한 조건
          <Keep options={compatible(cell)} value={model} change={setModel} />
        </label>
      </div>
      {!file ? (
        <>
          <div className={s.two}>
            <label>
              안쪽 밀도 <b>{f(inner)} µC/m²</b>
              <input
                aria-label="안쪽 밀도"
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={inner}
                onChange={(e) => setIn(+e.target.value)}
              />
            </label>
            <label>
              바깥쪽 밀도 <b>{f(outer)} µC/m²</b>
              <input
                aria-label="바깥쪽 밀도"
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={outer}
                onChange={(e) => setOut(+e.target.value)}
              />
            </label>
          </div>
          <div className={s.two}>
            <label>입력에서 전하가 37%로 줄 때까지{options(tau, setTau)}</label>
            <label>
              방울 전압과 작은 오차
              <select value={noise ? "on" : "off"} onChange={(e) => setNoise(e.target.value === "on")}>
                <option value="on">전압 변화와 2 fC 오차 추가</option>
                <option value="off">유리에 남는 전하만</option>
              </select>
            </label>
          </div>
          <div className={s.note}>
            두 구역은 처음 넓이가 같습니다. 입력한 평균은 <b>{f((inner + outer) / 2, 3)} µC/m²</b>입니다.
          </div>
        </>
      ) : (
        <div className={c.file}>
          자료 · {file.name}{" "}
          <button className="btn" onClick={() => setFile(null)}>
            모의시험 복귀
          </button>
        </div>
      )}
      <details className={c.expand}>
        <summary>이 기기에서 전하 CSV 판독</summary>
        <p>
          예제와 같은 형식으로 앰프 출력을 전하로 환산한 뒤 불러옵니다. 각 채널의 값은 pC입니다. 선택한 동작의
          시계와 방울 모양이 맞는 기록에만 적용하세요. 파일은 서버로 보내지 않습니다.
        </p>
        <label>
          파일 선택
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const input = e.currentTarget,
                pick = input.files?.[0];
              if (!pick) return;
              input.value = "";
              if (pick.size > 65536) {
                setFile({ name: "64 kB 초과", text: "" });
                return;
              }
              try {
                setFile({ name: pick.name, text: await pick.text() });
              } catch {
                setFile({ name: "파일 열기 실패", text: "" });
              }
            }}
          />
        </label>
        {res.y && (
          <button
            type="button"
            className="btn"
            onClick={() => exportFile("peel-" + cell + ".csv", csv(res.y!, series[cell]))}
          >
            지금 입력한 전하 CSV 저장
          </button>
        )}
      </details>
      <div className={s.head}>
        <b>어떤 전하 분포를 허용할까요?</b>
      </div>
      <Switch
        name="밀도 가정"
        value={two ? "two" : "one"}
        change={(k) => setTwo(k === "two")}
        options={{ one: "전체가 균일", two: "안과 밖을 분리" }}
      />
      <div className={s.two}>
        <label>비교할 소실 시간{options(clock, setClock)}</label>
        <label>
          계산에 넣는 시간 후보
          <select value={only ? "one" : "grid"} onChange={(e) => setOnly(e.target.value === "one")}>
            <option value="grid">57개 모두</option>
            <option value="one">선택한 한 가지</option>
          </select>
        </label>
      </div>
      <label>
        측정 한 번당 허용 오차 <b>±{fc} fC</b>
        <input
          type="range"
          min={0.5}
          max={30}
          step={0.5}
          value={fc}
          aria-label="허용 오차 fC"
          onChange={(e) => setFc(+e.target.value)}
        />
      </label>
      {res.error ? (
        <div role="alert" className={result.result} data-alert="true">
          {res.error}
        </div>
      ) : (
        est &&
        res.s &&
        res.y && (
          <>
            <div
              aria-live="polite"
              className={result.result}
              data-alert={!allowed || allowed.zero}
              data-testid="peel-limits"
            >
              <strong>
                {allowed
                  ? "허용한 평균 밀도의 양 끝 · " + boundsText(allowed.lo, allowed.hi)
                  : "고른 시간 후보로는 모든 관측값을 설명할 수 없습니다"}
              </strong>
              {allowed ? (
                <>
                  {res.basis.length}가지 시간 중 {allowed.valid.length}가지에서 맞습니다.{" "}
                  {allowed.zero
                    ? "평균 0도 관측값과 맞습니다."
                    : allowed.lo < 0 && allowed.hi > 0
                      ? "부호가 다른 후보가 있지만 평균 0은 맞지 않습니다."
                      : "허용한 조건에서 평균 0은 제외됩니다."}{" "}
                  양 끝 사이에 빠진 값은 아래 표로 확인하세요.
                </>
              ) : (
                <>
                  유리 두께, 측정 시각, 안팎의 차이, 기록 손실을 확인하세요. 여기서 ‘전하가 없다’는 결론을
                  내릴 수 없습니다.
                </>
              )}
            </div>
            <div className={s.note} data-testid="peel-fit">
              {timeLabel(clock)} 가정에서 오차 제곱합을 가장 작게 하는 평균은 <b>{f(est.mean, 3)} µC/m²</b>
              입니다.{" "}
              {two && (
                <>
                  안쪽 {f(est.inner, 3)}, 바깥쪽 {f(est.outer, 3)}입니다.{" "}
                </>
              )}
              {res.direct
                ? "이 시간에서 관측값을 모두 설명하는 평균은 " +
                  boundsText(res.direct.low, res.direct.high) +
                  "입니다."
                : "이 시간으로는 허용 오차를 지킬 수 없습니다."}
            </div>
            <Plot
              x={res.s.t}
              unit="pC"
              digits={3}
              title="세 전극에 유도된 전하"
              lines={[
                ["중앙", cool, res.y.map((q) => q[0])],
                ["가운데 고리", warm, res.y.map((q) => q[1])],
                ["바깥 고리", purple, res.y.map((q) => q[2])],
              ]}
              domain={["시작", f(res.s.t[res.s.t.length - 1], 1) + "초"]}
              markers
            />
            {allowed && (
              <>
                <Graph data={allowed.valid} left={allowed.lo} right={allowed.hi} />
                <details className={c.expand}>
                  <summary>가능한 시간과 평균 밀도 전부 보기</summary>
                  <Grid
                    heads={["소실 시간", "하한 µC/m²", "상한 µC/m²"]}
                    rows={allowed.valid.map((v) => [timeLabel(v.tau), f(v.low, 5), f(v.high, 5)])}
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      exportFile(
                        "peel-ranges.csv",
                        "tau_s,low_uC_m2,high_uC_m2\n" +
                          allowed.valid
                            .map((v) => [Number.isFinite(v.tau) ? v.tau : "inf", v.low, v.high].join(","))
                            .join("\n"),
                      )
                    }
                  >
                    가능한 구간 CSV 저장
                  </button>
                </details>
              </>
            )}
            <p className={s.note}>
              측정할 때마다 방울 전압이 달라도 되며 각 전극의 시작값과 일정한 속도로 변하는 값도 허용합니다.
              위 표는 선택한 시간만 검사합니다. 입력한 오차는 각 숫자에 대한 한도입니다. 통계적 신뢰구간과는
              다릅니다.
            </p>
            <Continuous
              key={JSON.stringify([cell, model, fc, two, res.y])}
              sample={res.s}
              y={res.y}
              fc={fc}
              two={two}
            />
          </>
        )
      )}
    </div>
  );
}
function Graph({
  data,
  left,
  right,
}: {
  data: { tau: number; low: number; high: number }[];
  left: number;
  right: number;
}) {
  const lo = Math.min(0, left),
    hi = Math.max(right, 0),
    x = (value: number) => +(90 + (510 * (value - lo)) / Math.max(hi - lo, 1e-9)).toFixed(4);
  return (
    <figure className={c.ranges}>
      <svg viewBox="0 0 628 228" role="img" aria-label="소실 시간별 허용 전하 밀도, 세로선이 평균 0">
        <text x="90" y="22">
          {visible(lo)} µC/m²
        </text>
        <text x="600" textAnchor="end" y="22">
          {visible(hi)}
        </text>
        <path d={"M" + x(0) + " 34 v174"} stroke="#96a89e" strokeDasharray="4 3" />
        {data.map((r, j) => {
          const y = data.length > 1 ? 45 + (j * 150) / (data.length - 1) : 120;
          return (
            <g key={r.tau}>
              {(j === 0 || j === data.length - 1) && (
                <text x={80} textAnchor="end" y={y + 5}>
                  {timeLabel(r.tau)}
                </text>
              )}
              <path
                d={"M" + x(r.low) + " " + y + " H" + x(r.high)}
                stroke={r.low <= 0 && r.high >= 0 ? warm : cool}
                strokeLinecap="round"
                strokeWidth={Math.min(7, 135 / data.length)}
              >
                <title>{timeLabel(r.tau) + " · " + boundsText(r.low, r.high)}</title>
              </path>
            </g>
          );
        })}
      </svg>
      <figcaption className={s.note}>
        한 줄은 조건에 맞는 소실 시간 하나입니다. 세로 점선은 평균 0, 주황색은 0을 포함하는 구간입니다.
      </figcaption>
    </figure>
  );
}
