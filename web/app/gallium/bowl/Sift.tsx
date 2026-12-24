"use client";
import { useState, type ChangeEvent, useRef } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import c from "../peel/peel.module.css";
import { Grid } from "../../lab/ui";
import info from "./camera.json";
import { names, examples, example, parse, inspect, type Mode } from "./pairing";
const times = { "24": "24 ms", "36": "36 ms", "40": "40 ms" };
type Case = keyof typeof examples;
const pct = (v: number, d = 2) => f(v * 100, d) + "%";
function summarize(at: number, data: string) {
  try {
    return { report: inspect(at, parse(data)) };
  } catch (e) {
    return { reason: e instanceof Error ? e.message : "자료를 읽지 못했습니다." };
  }
}
export function Sift() {
  const [mode, select] = useState<Mode>("mix"),
    [which, change] = useState<Case | "own">("slow"),
    [at, pick] = useState("36"),
    [input, update] = useState(""),
    [i, mark] = useState(12),
    [pending, reading] = useState(false),
    [issue, show] = useState("");
  const token = useRef(0);
  const stamp = +at;
  const data = which === "own" ? input : example(stamp, which);
  const { report, reason } = pending ? { report: undefined, reason: "" } : summarize(stamp, data);
  const target = report?.results.find((q) => q.mode === mode);
  const timescale = info.offsets;
  function edit(str: string) {
    token.current++;
    reading(false);
    show("");
    change("own");
    update(str);
  }
  async function read(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const seq = ++token.current;
    show("");
    reading(true);
    try {
      if (file.size > 32000) throw Error();
      const raw = await file.text();
      if (seq === token.current) edit(raw);
    } catch {
      if (seq === token.current) {
        edit("");
        show("32 kB 이내의 작은 CSV를 선택하세요.");
      }
    }
  }
  function download() {
    if (!report || !target) return;
    const rows = ["mode,delay_ms,relative_ms,difference_px,weight_per_px,contribution,estimate"];
    timescale.forEach((t, k) =>
      rows.push([mode, at, t, report.diff[k], target.weight[k], target.contrib[k], target.eta].join(",")),
    );
    const link = document.createElement("a");
    link.download = "load-estimate-" + at + ".csv";
    link.href = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], { type: "text/csv;charset=utf-8" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1800);
  }
  return (
    <div className={s.lab} data-bowl="pairs" aria-busy={pending}>
      <div className={b.badge}>
        <span>연결 시각 · 꼭대기 이후</span>
        <strong>{which === "own" ? "내 입력" : examples[which]}</strong>
      </div>
      <Switch<string> name="두 촬영의 연결 시점" value={at} change={pick} options={times} />
      <label className={b.drop}>
        두 궤적의 차이가 생긴 이유
        <select
          aria-label="두 궤적 예제"
          value={which}
          onChange={(e) => {
            token.current++;
            reading(false);
            show("");
            const v = e.target.value as Case | "own";
            if (v === "own" && !input) update(data);
            change(v);
          }}
        >
          {Object.entries(examples).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="own">내 입력</option>
        </select>
      </label>
      <Switch<Mode> name="위치 차이 해석법" options={names} value={mode} change={select} />
      {pending && <p role="status">CSV 파일을 읽는 중입니다.</p>}
      {report && target && (
        <>
          <Metrics
            items={[
              [
                "강성의 전기 비율 추정",
                <span key="eta" data-estimate={target.eta}>
                  {pct(target.eta)}
                </span>,
              ],
              ["연결 전 차이¹", f(report.baseline, 3), "px"],
              ["기준 모양과 남는 차이¹", f(target.rms, 3), "px"],
            ]}
          />
          {target.eta < 0 || target.eta > 1 ? (
            <p className={u.warn}>
              추정값이 0~100% 밖에 있습니다. 부호·시각·기하와 반복 차이를 먼저 확인합니다. 범위 안으로 잘라
              쓰지 않습니다.
            </p>
          ) : (
            <p className={u.read}>
              같은 입력에서 마지막 한 장은 {pct(report.results[0].eta)}, 오차를 고려한 13장은{" "}
              <b>{pct(report.results.at(-1)!.eta)}</b>입니다. 수치는 채택한 운동식에 의존합니다.
            </p>
          )}
          <Plot
            title="저항을 연결한 쪽에서 기준 위치를 뺀 값 · 상대 시각(ms)"
            unit="px"
            lines={[
              ["두 궤적의 차이", cool, report.diff],
              ["추정값으로 만든 신호", warm, target.fit],
            ]}
            index={i}
            x={timescale}
            markers
            band={[0, 12]}
            digits={3}
          />
          <Range
            name="기여도를 볼 장면"
            min={0}
            max={12}
            value={i}
            onChange={mark}
            format={(v) => String(timescale[v])}
            unit="ms"
          />
          <Plot
            title="각 장면이 추정에 더해진 양 · 상대 시각(ms)"
            unit="%p"
            lines={[["장면별 기여", purple, target.contrib.map((v) => v * 100)]]}
            index={i}
            x={timescale}
            band={[0, 12]}
            markers
            digits={2}
          />
          <p className={s.note}>
            선택한 {timescale[i]} ms에서 위치 차이 {f(report.diff[i], 4)} px에 가중치 {f(target.weight[i], 6)}{" "}
            /px를 곱합니다. 비율에 {f(target.contrib[i] * 100, 3)}%p만큼 더합니다. ¹ 제곱평균제곱근입니다. 첫
            값은 연결 순간까지 7장, 두 번째는 원래 신호에서 추정된 전기 신호만 뺀 13장입니다.
          </p>
          <details>
            <summary>장면별 계산과 여섯 판독법 대조</summary>
            <Grid
              heads={["연결 기준 ms", "위치 차이 px", "가중치 /px", "기여 %p"]}
              rows={timescale.map((q, j) => [
                q,
                f(report.diff[j], 4),
                f(target.weight[j], 6),
                f(target.contrib[j] * 100, 3),
              ])}
            />
            <Grid
              heads={["해석법", "η 추정", "모형에서 예상한 오차¹"]}
              rows={report.results.map((r) => [names[r.mode], pct(r.eta), f(r.budget * 100, 2) + "%p"])}
            />
          </details>
          <div className={c.actions}>
            <button onClick={download}>장면별 기여 CSV</button>
          </div>
        </>
      )}
      <div className={b.pad}>
        <label className={b.drop}>
          아래 숫자를 직접 고치거나 CSV를 선택하세요
          <textarea
            aria-label="시간과 두 호 길이"
            rows={6}
            maxLength={17000}
            value={pending ? "" : data}
            onChange={(e) => edit(e.target.value)}
            spellCheck={false}
            wrap="off"
          />
        </label>
        <input type="file" aria-label="호 길이 CSV 선택" accept=".csv,text/csv,text/plain" onChange={read} />
      </div>
      {(issue || reason) && (
        <p role="alert" className={u.warn}>
          {issue || reason}
        </p>
      )}
      <p className={s.note}>
        입력 파일은 이 기기 안에서만 읽습니다. 내 입력에서 연결 시각을 바꾸면 같은 숫자에 다른 가중치를
        적용합니다. 파일의 시각은 상대값이므로 실제 연결 시각과 일치하는 버튼을 선택하세요.
      </p>
    </div>
  );
}
export function ErrorTable() {
  const [at, pick] = useState("36"),
    [test, set] = useState("2"),
    [mode, select] = useState<Mode>("mix");
  const rows = info.mc.filter((q) => q.at === +at),
    current = rows[+test];
  const list = info.results.map((q) => q.filters.find((r) => r.mode === mode)!);
  const filter = info.results[0].filters;
  const ranges = info.results.map((q) => q.at);
  return (
    <div className={s.lab} data-bowl="variance">
      <div className={b.badge}>
        <span>각 조건에서 독립적인 두 번의 운동</span>
        <strong>{current.n.toLocaleString("ko-KR")}쌍</strong>
      </div>
      <Switch<string> name="오차 시험 시각" value={at} change={pick} options={times} />
      <Switch<string>
        name="반복 운동의 전기 성분"
        value={test}
        change={set}
        options={{ "0": "0%", "1": "1%", "2": "10%", "3": "10% · 변동 2배" }}
      />
      <Grid
        heads={["해석법", "평균 오차", "제곱평균제곱근", "절대 오차 95백분위", "5% 초과"]}
        rows={current.stats.map((r, j) => [
          names[filter[j].mode as Mode],
          f(100 * r.bias, 2),
          f(100 * r.rms, 2),
          f(100 * r.p95, 2),
          pct(r.over, 2),
        ])}
      />
      <p className={s.note}>
        오차 세 열은 퍼센트포인트(%p)입니다. 마지막 열은 추정 비율이 5%보다 크게 나온 반복의 비중입니다. 변동
        2배에서는 픽셀 잡음의 크기만 그대로 둡니다.
      </p>
      <Switch<Mode> name="시각을 고르는 판독법" options={names} value={mode} change={select} />
      <Plot
        title="기본 변동에서 계산한 예상 오차 · 연결 시각(ms)"
        unit="%p"
        x={ranges}
        lines={[
          ["전체 오차", warm, list.map((q) => q.budget * 100)],
          ["픽셀만", cool, list.map((q) => q.norm * Math.sqrt(0.08) * 100)],
        ]}
        index={ranges.indexOf(+at)}
        digits={2}
      />
      <p className={s.note}>
        아래 그래프는 기본 오차 가정을 넣은 선형 계산입니다. 위의 반복 시험과 비교하세요. 전체 예상 오차가
        가장 작은 시각은 {ranges[list.indexOf(list.reduce((x, y) => (x.budget < y.budget ? x : y)))]}{" "}
        ms입니다.
      </p>
    </div>
  );
}
