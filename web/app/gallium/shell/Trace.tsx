"use client";
import { useMemo, useState } from "react";
import { Grid } from "../../lab/ui";
import { Range, Metrics, saveText } from "../../study/Controls";
import { Switch, Plot, cool, warm, purple, f } from "../tilt/Chart";
import { profile, type Scope } from "./contrast";
import { numbers, evaluate, output, nominal, sites, type Options } from "./diagnose";
import s from "./shell.module.css";
const examples = {
  sheet100: "늘어남 100",
  shift100: "같은 틈의 구 100",
  sheet60: "늘어남 60",
  shift60: "같은 틈의 구 60",
  sheet0: "원래 구",
  input: "직접 입력",
};
const scale = { set: "배율·초점 고정", loose: "배율·초점 허용", all: "개구수도 허용" };
const aperture = { "0.025": "0.025", "0.05": "0.050", "0.08": "0.080" };
const focus = { "-900": "−900 µm", "0": "초점 0", "900": "+900 µm" };
const note = {
  different:
    "이득 또는 검은 바탕 범위가 검산 조건과 달라 판정을 보류합니다. 계산한 거리는 아래에서 볼 수 있습니다.",
  apart: "선택한 구형 표본과의 차이가 비교 오차보다 큽니다. 물체 배율과 광원 조건을 따로 점검하세요.",
  unclear: "구가 높이만 바꾼 결과와 구분하기 어렵습니다. 방울이 늘어났을 가능성도 남습니다.",
};
type Example = keyof typeof examples;
export default function Trace() {
  const [name, select] = useState<Example>("sheet100"),
    [opt, edit] = useState<Options>(nominal);
  const [input, change] = useState(() =>
    profile("sheet100", nominal.stop, nominal.focus)
      .map((z) => f(z, 6))
      .join(", "),
  );
  function set(values: Partial<Options>) {
    edit((t) => ({ ...t, ...values }));
  }
  const run = useMemo(() => {
    try {
      const data = name === "input" ? numbers(input) : profile(name, opt.stop, opt.focus);
      return { ok: true as const, data, ...evaluate(data, opt) };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "관측값을 확인하세요." };
    }
  }, [name, input, opt]);
  const scope = (m: Scope) => set({ scope: m });
  function copy() {
    if (!run.ok) return;
    change(run.data.map((x) => f(x, 7)).join(", "));
    select("input");
  }
  return (
    <div className={s.card} data-shell="trace">
      <div className={s.top}>
        <span>회절 모형과 구형 대조군</span>
        <span>입력 단위 · 등가 폭 µm</span>
      </div>
      <div className={s.panel}>
        <div className={s.head}>
          여섯 곳의 밝기 <small>60과 100은 변형을 가정한 pC</small>
        </div>
        <Switch name="검사할 예시" value={name} options={examples} change={select} />
        {name === "input" ? (
          <label>
            중앙부터 바깥 순서 · {sites.join(" / ")} µm
            <textarea
              rows={3}
              value={input}
              onChange={(e) => change(e.target.value)}
              maxLength={600}
              spellCheck={false}
            />
          </label>
        ) : (
          <div className={s.row}>
            <button onClick={copy}>이 숫자를 직접 수정</button>
          </div>
        )}
        <div className={s.grid}>
          <div>
            <div className={s.head}>개구수</div>
            <Switch
              name="관찰 개구수"
              options={aperture}
              change={(m) => set({ stop: +m })}
              value={String(opt.stop) as keyof typeof aperture}
            />
          </div>
          <div>
            <div className={s.head}>초점 위치</div>
            <Switch
              name="관찰 초점"
              options={focus}
              change={(m) => set({ focus: +m })}
              value={String(opt.focus) as keyof typeof focus}
            />
          </div>
        </div>
        <div className={s.head}>통째로 움직인 구에 어디까지 허용할까</div>
        <Switch name="대조 범위" options={scale} value={opt.scope} change={scope} />
        <div className={s.grid}>
          <Range
            name="공통 이득 오차"
            min={0}
            max={15}
            value={Math.round(100 * opt.gain)}
            unit="%"
            onChange={(v) => set({ gain: v / 100 })}
          />
          <Range
            name="검은 바탕 오차"
            min={0}
            max={2}
            step={0.1}
            unit="µm"
            value={opt.black}
            onChange={(black) => set({ black })}
          />
        </div>
        <Range
          name="추가 판독 오차"
          min={0}
          max={5}
          step={0.05}
          value={opt.extra}
          onChange={(extra) => set({ extra })}
          unit="µm"
        />
        <div className={s.row}>
          <button onClick={() => edit(nominal)}>조건 초기화</button>
        </div>
        {!run.ok ? (
          <p role="alert">{run.message}</p>
        ) : (
          <>
            <Metrics
              items={[
                ["구형 표본 수", run.count],
                ["최소 차이", f(run.z.error, 5), "µm"],
                [
                  "비교 오차",
                  run.tolerance === null ? "보류" : f(run.tolerance, 4),
                  run.tolerance === null ? "" : "µm",
                ],
                ["사용한 높이·광학 조건", run.z.atoms.filter((x) => x.weight > 1e-7).length],
              ]}
            />
            <p className={s.emph} data-issue={run.result === "apart" ? "no" : "yes"}>
              {note[run.result]}
            </p>
            <Plot
              title="위치별 등가 폭"
              unit="µm"
              x={sites}
              domain={["중앙", "370 µm"]}
              markers
              lines={[
                ["입력", cool, run.data],
                ["가장 가까운 구의 조합", warm, run.z.values],
              ]}
            />
            <Plot
              title="입력에서 가장 가까운 조합 빼기"
              unit="µm"
              index={run.data.findIndex((v, i) => Math.abs(v - run.z.values[i]) >= run.z.error - 1e-7)}
              digits={3}
              x={sites}
              domain={["중앙", "370 µm"]}
              markers
              range={[-1.2 * Math.max(0.01, run.z.error), 1.2 * Math.max(0.01, run.z.error)]}
              lines={[["차이", purple, run.data.map((v, i) => v - run.z.values[i])]]}
            />
            <Grid
              heads={["거리 µm", "입력", "구 조합", "남은 차이", "판별 가중치"]}
              rows={sites.map((x, j) => [
                x,
                f(run.data[j], 4),
                f(run.z.values[j], 4),
                f(run.data[j] - run.z.values[j], 4),
                f(run.z.w[j], 5),
              ])}
            />
            <div className={s.head}>가깝게 따라오는 구형 대조군</div>
            <Grid
              heads={["중앙 틈 µm", "개구수", "초점 µm", "배율", "섞은 비중"]}
              rows={run.z.atoms
                .filter((x) => x.weight > 1e-7)
                .map((t) => [f(t.gap, 3), f(t.stop, 3), t.focus, f(t.scale), f(t.weight * 100, 3) + "%"])}
            />
            <p className={s.tip}>
              모든 열에 이득 {f(run.z.power, 5)}배와 검은 바탕 {f(run.z.offset, 5)} µm를 공통으로
              적용했습니다. 비중이 0.00001% 이하면 표에서는 숨깁니다. 구형 표본을 섞은 비중은 여섯 위치에
              동일하게 적용합니다.
            </p>
            <Metrics
              items={[
                ["입력에 가중치를 곱한 합", f(run.z.score, 5)],
                ["구가 낼 수 있는 최대", f(run.z.maximum, 5)],
                ["둘의 차이", f(run.z.score - run.z.maximum, 5), "µm"],
              ]}
            />
            <p className={s.tip}>
              해를 찾는 데 {run.z.iteration}번 기저를 바꿨습니다. 아래 파일에는 섞은 모든 비중, 관측값, 보정과
              검산용 가중치를 함께 기록합니다.
            </p>
            <div className={s.row}>
              <button onClick={() => saveText("shell-profile.csv", output(run.data, opt, run.z))}>
                조합과 검산 결과 저장
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
