"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { base, Grid } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import { Plot, Switch, f, cool, warm } from "../tilt/Chart";
import { type Bounds, type Verdict, table, inspect, type Table, type Goal } from "./inverse";
import { Bands } from "./Bands";
import { type Key, eventWarning } from "./read";
import stations from "./columns.json";
import u from "./cups.module.css";
import c from "../peel/peel.module.css";
import s from "../loupe/loupe.module.css";
type Result = { runs?: Verdict[]; issue?: string };
const cases = { quiet: "왕복 · 안정한 막대", open: "왕복 · 큰 오염 허용" };
const title = {
  required: "필요한 최소 오차",
  low: "순전하 하한",
  high: "순전하 상한",
  pos: "양전하 하한",
  neg: "음전하 크기의 하한",
};
const fields: Goal[] = ["required", "low", "high", "pos", "neg"];
function certificateDownload(data: Verdict[], y: number[][]) {
  const lines = ["channel,goal,bound,gap,residual,x_mm,observed_fC,weight"];
  data.forEach((v, c) =>
    fields.forEach((key) => {
      const z = v[key];
      if (z)
        z.weights.forEach((w, i) =>
          lines.push(["GM"[c], key, z.bound, z.gap, z.residual, stations.x[i], y[i][c], w].join(",")),
        );
    }),
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  a.download = "cups-intervals.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Check({ pair, grid, runs }: { pair: boolean; grid: number[][]; runs: Verdict[] }) {
  const [which, set] = useState<"G" | "M">("G"),
    [goal, select] = useState<Goal>("low");
  const j = which === "G" ? 0 : 1;
  const current = runs[j];
  const certificate = current[goal] ?? current.required,
    lim = Boolean(current.low);
  return (
    <details className={c.expand}>
      <summary>이 구간이 나온 이유와 검산 자료</summary>
      <Switch name="검산할 쪽" value={which} options={{ G: "G · 유리 쪽", M: "M · 금속 쪽" }} change={set} />
      {lim && <Switch name="검산할 경계" value={goal} options={title} change={select} />}
      <p>
        {lim ? title[goal] : title.required}에 가장 가까운 전하 배치 한 가지와, 바깥쪽을 막는 가중치입니다. 두
        계산의 간격은 <b>{Math.abs(certificate.gap).toExponential(2)} fC</b>입니다. 이 배치가 실제 표면의
        유일한 모습이라는 뜻은 아닙니다.
      </p>
      <Metrics
        items={[
          ["시편 사용량", f(certificate.used[0], 1), "fC"],
          ["막대 사용량", f(certificate.used[1], 1), "fC"],
          ["홀더 사용량", f(certificate.used[2], 2), "mV"],
        ]}
      />
      <Plot
        x={stations.x}
        lines={[[which, cool, certificate.weights]]}
        unit="계수"
        digits={2}
        domain={["4 mm", "49 mm"]}
        title="관측값을 더하거나 빼는 가중치"
        markers
      />
      <Grid
        heads={["후보 위치", "모양 · 이동 오차", "크기"]}
        rows={certificate.sites.map((q) => {
          const item = stations.channels[j].blocks[q.caseIndex];
          const loc =
            q.group === 2
              ? "홀더"
              : q.group === 1
                ? "막대 " + q.location + " mm"
                : q.location < 0
                  ? "둘레와 뒷면 " + -q.location
                  : j === 1
                    ? "금속 방울"
                    : "유리 반경 " + f(q.location, 2) + " mm";
          return [loc, item.name + " · " + item.mm + " mm", f(q.amount, 3) + (q.group === 2 ? " mV" : " fC")];
        })}
      />
      {!certificate.sites.length && <p>전하와 전위차를 모두 0으로 놓아도 이 경계에 닿습니다.</p>}
      <p className={s.note}>
        각 경계는 서로 다른 전하 배치에서 얻을 수 있습니다. {pair ? "왕복에서 읽은 변화량입니다. " : ""}부호가
        다른 값은 크기를 따로 더합니다.{" "}
        <Link href="/gallium/cups/limits#verify">검산식과 후보 위치 번호</Link>
      </p>
      <div className={c.actions}>
        <button onClick={() => certificateDownload(runs, grid)}>전하와 가중치 CSV</button>
      </div>
    </details>
  );
}
function Report({
  runs,
  paired,
  grid,
  near,
}: {
  runs: Verdict[];
  paired: boolean;
  grid: number[][];
  near: number;
}) {
  const pass = runs.every((x) => x.low);
  return (
    <>
      <div className={u.read}>
        자료를 설명하려면 적어도 G <b>{f(runs[0].required.bound, 2)} fC</b>, M{" "}
        <b>{f(runs[1].required.bound, 2)} fC</b>까지 오차를 허용해야 합니다.
      </div>
      {pass ? (
        <>
          <Bands delta={paired} low={runs.map((v) => v.low!.bound)} high={runs.map((v) => v.high!.bound)} />
          <Grid
            heads={[
              near ? "시편과 막대 앞 " + near + " mm" : "시편만",
              "양의 성분 최소",
              "음의 성분 최소 크기",
            ]}
            rows={runs.map((v, j) => [
              j === 0 ? "G · 유리 쪽" : "M · 금속 쪽",
              f(Math.max(0, v.pos!.bound), 1) + " fC",
              f(Math.max(0, v.neg!.bound), 1) + " fC",
            ])}
          />
          <p className={s.note}>
            이 표는 {paired ? "두 상태의 차이를 양과 음으로 나눈 값" : "한쪽 부호의 양을 따로 더한 값"}입니다.
            막대 쪽 범위는 시작점을 포함하고 끝점을 제외합니다.
          </p>
        </>
      ) : (
        <p className={u.warn}>
          적어도 한 채널이 현재 한도 안에서 설명되지 않습니다. 시간, 위치, 누설과 파일 단위를 먼저 점검하세요.
          전하가 0이라는 판정은 내릴 수 없습니다.
        </p>
      )}
      <Check pair={paired} grid={grid} runs={runs} />
    </>
  );
}
export default function Solver({
  grid,
  paired = false,
  example = "custom",
}: {
  grid: number[][];
  paired?: boolean;
  example?: Key | "custom";
}) {
  const [binary, set] = useState<ArrayBuffer[]>(),
    [missing, fail] = useState(false),
    [scope, shape] = useState<"all" | "one">("all");
  const [noise, uncertain] = useState(paired ? 51 : 17),
    [shaft, allow] = useState(paired ? 50 : 200),
    [near, at] = useState(5);
  const [answer, save] = useState<{ config: object; result: Result }>();
  const bank = useMemo(() => {
    if (!binary) return;
    try {
      return [table(binary[0], 0, scope === "one"), table(binary[1], 1, scope === "one")];
    } catch {
      return null;
    }
  }, [binary, scope]);
  const config = useMemo(
    () => ({ bank, grid, noise, shaft, near, paired }),
    [bank, grid, noise, shaft, near, paired],
  );
  useEffect(() => {
    const ctl = new AbortController(),
      signal = ctl.signal;
    Promise.all(
      stations.channels.map(async (m) => {
        const res = await fetch(base + "/lab/" + m.file, { signal });
        if (!res.ok) throw Error();
        return res.arrayBuffer();
      }),
    )
      .then((b) => {
        if (!signal.aborted) set(b);
      })
      .catch(() => {
        if (!signal.aborted) fail(true);
      });
    return () => ctl.abort();
  }, []);
  useEffect(() => {
    if (!config.bank) return;
    const banks: Table[] = config.bank;
    const timer = setTimeout(() => {
      const limits: Bounds = paired ? [800, shaft, 200] : [400, shaft, 100];
      let result: Result;
      try {
        result = {
          runs: banks.map((m, j) =>
            inspect(
              m,
              grid.map((r) => r[j]),
              noise,
              near,
              limits,
            ),
          ),
        };
      } catch (e) {
        result = { issue: e instanceof Error ? e.message : "계산을 마치지 못했습니다." };
      }
      save({ config, result });
    }, 95);
    return () => clearTimeout(timer);
  }, [config, grid, near, noise, paired, shaft]);
  const result = answer?.config === config ? answer.result : null;
  const flag = eventWarning(example, "fit", shaft);
  return (
    <div className={u.boundary}>
      <div className={s.head}>
        <b>49곳의 {paired ? "변화량" : "한 방향 신호"}으로 좁힌 범위</b>
        <span>두 채널을 따로 계산</span>
      </div>
      <p>
        측정마다 전하{" "}
        {paired ? "변화가 시편 800 fC, 홀더 전위 변화가 200 mV" : "크기가 시편 400 fC, 홀더 전위차가 100 mV"}{" "}
        안이라고 가정합니다. 위치마다 양과 음을 절댓값으로 더합니다.
      </p>
      <Switch
        name="형상 오차"
        value={scope}
        change={shape}
        options={{ all: "모양과 위치 21가지", one: "설계 치수 한 가지" }}
      />
      <Range name="한 값에 허용할 오차" value={noise} min={1} max={100} unit="fC" onChange={uncertain} />
      <Range
        name={paired ? "막대 전하 변화 한도" : "막대 전하 한도"}
        value={shaft}
        min={0}
        max={paired ? 500 : 400}
        step={5}
        unit="fC"
        onChange={allow}
      />
      <Range
        name="시편과 묶어 볼 막대 길이"
        value={near}
        min={0}
        max={26}
        step={0.5}
        unit="mm"
        onChange={at}
      />
      <div className={c.actions}>
        {paired ? (
          <>
            <button
              onClick={() => {
                uncertain(51);
                allow(50);
                at(5);
                shape("all");
              }}
            >
              {cases.quiet}
            </button>
            <button
              onClick={() => {
                uncertain(51);
                allow(400);
                at(5);
                shape("all");
              }}
            >
              {cases.open}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                uncertain(17);
                allow(200);
                at(5);
                shape("all");
              }}
            >
              기본 17 fC
            </button>
            <button onClick={() => uncertain(5)}>정밀 비교 5 fC</button>
          </>
        )}
      </div>
      {flag && <p className={u.warn}>{flag}</p>}
      {scope === "one" && (
        <p className={s.note}>이 설정은 명목 치수와 정확한 위치가 확인된 경우에만 적용됩니다.</p>
      )}
      <Plot
        title={paired ? "같은 위치에서 나중과 처음을 비교한 신호" : "출발점을 기준으로 한 신호"}
        lines={[
          ["유리 쪽", cool, grid.map((row) => row[0])],
          ["금속 쪽", warm, grid.map((row) => row[1])],
        ]}
        x={stations.x}
        domain={["4 mm", "49 mm"]}
        unit="fC"
      />
      <div aria-live="polite">
        {missing || bank === null ? (
          <p className={u.warn}>
            전극 계수 파일을 불러오지 못했습니다. 새로고침하거나 Python 판독기를 이용하세요.
          </p>
        ) : result?.issue ? (
          <p className={u.warn}>{result.issue}</p>
        ) : result?.runs ? (
          <Report runs={result.runs} paired={paired} grid={grid} near={near} />
        ) : (
          <p role="status">두 채널의 가능한 전하 배치를 검사하고 있습니다.</p>
        )}
      </div>
    </div>
  );
}
