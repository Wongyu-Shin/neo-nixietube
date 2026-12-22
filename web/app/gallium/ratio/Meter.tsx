"use client";
import { useState, useEffect, useMemo } from "react";
import { base, Grid } from "../../lab/ui";
import { Choice, Range, Metrics } from "../../study/Controls";
import {
  type Kind,
  type Setup,
  type Load,
  type Frame,
  decode,
  parse,
  toText,
  initial,
  names,
  sample,
  solve,
} from "./model";
import { Trace, f, short } from "../charts";
import p from "../rings/panel.module.css";
import s from "../../study/study.module.css";
import ui from "./Ratio.module.css";

function useRows() {
  const [table, save] = useState<Load[] | null>();
  useEffect(() => {
    const task = new AbortController();
    fetch(base + "/optics/ratio-load.bin", { signal: task.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        return decode(await response.arrayBuffer());
      })
      .then((v) => {
        if (!task.signal.aborted) save(v);
      })
      .catch(() => {
        if (!task.signal.aborted) save(null);
      });
    return () => task.abort();
  }, []);
  return table;
}
type Source = Kind | "custom";
const show = (v: number | null) => (v === null ? "판정 보류" : v >= 100 ? short(v) : f(v, 2));
function Table({
  read,
  setup,
  table,
  data,
  mode,
}: {
  read: ReturnType<typeof solve>;
  setup: Setup;
  table: Load[];
  data: Frame[];
  mode: Source;
}) {
  const w = read.frames;
  const [cursor, pick] = useState(1);
  const samples = w.map((f) => f.age);
  const active = cursor < w.length ? cursor : 0;
  const pass = read.e > setup.qerr;
  const mark = read.need !== null;
  const trueX = mode === "custom" ? null : sample(mode, setup.step).map((z) => z.x);
  const points = useMemo(() => {
    if (!mark) return null;
    const x = [10, 20, 25, 30, 40, 50, 60, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
    const rows = x.map((tau) => solve(table, data, { ...setup, tau }));
    return { x, rows };
  }, [table, data, mark, setup]);
  return (
    <>
      <div className={`${p.result} ${ui.result}`} aria-live="polite" data-side={+pass}>
        <strong>{pass ? "계산에서 구분 가능" : "구분을 보장할 수 없음"}</strong>
        <output>{read.e > 0 ? f(read.e, 5) + " pC" : "여유 없음"}</output>
        <span>
          단자당 허용 오차 한계 · {read.compatible.toLocaleString("ko-KR")}개 조건 · 현재 설정 ±
          {f(setup.qerr, 3)} pC
        </span>
      </div>
      <p className="hint">
        초기 밀도 0과 −6 µC/m²를 비교합니다. 기기와 접촉 상태가 아래 가정을 만족할 때의 예측입니다.
      </p>
      <div className={ui.readings}>
        <div>
          <span>두 단자가 모두 0이면</span>
          <strong>{show(read.nullLimit)}</strong>
          <small>
            {mark ? "약 이 값 이하 · 초기 밀도 크기 µC/m²" : "초기 밀도 상한을 정할 수 없습니다."}
          </small>
        </div>
        <div>
          <span>0과 구분하려면</span>
          <strong data-ok={pass}>{show(read.need)}</strong>
          <small>{mark ? "약 이 값 초과 · 초기 밀도 크기 µC/m²" : "현재 이동의 하한이 0입니다."}</small>
        </div>
      </div>
      <p className="hint">
        첫 값은 전하 판독이 정확히 0으로 나온 특수한 경우입니다. 다른 값은 비교할 두 실험 모두에 최대 오차가
        생겨도 범위가 겹치지 않는 기준입니다. 둘 다 초기 전하의 부호와 밀도가 일정하다고 가정합니다.
      </p>
      <Metrics
        items={[
          ["자료의 끝", w[w.length - 1].age, "µs"],
          ["후퇴 거리 하한", w[w.length - 1].at, "µm"],
          ["신호 하한", f(read.signal, 4), "pC"],
          ["가장 불리한 쌍", read.worst0 + " / " + read.worst1],
        ]}
      />
      <Trace
        x={samples}
        label="이동 거리(µm) · 경과 시간"
        unit="µs"
        marker={active}
        cursor={pick}
        series={[
          { name: "처음 환산값", values: w.map((u) => u.estimate) },
          { name: "오차를 뺀 하한", values: w.map((u) => u.at) },
          ...(trueX ? [{ name: "계산에 넣은 이동", values: trueX }] : []),
        ]}
      />
      {points ? (
        <details open>
          <summary>더 빨리 사라진다면</summary>
          <Trace
            x={points.x}
            logarithm
            floor={Math.min(0.1, ...points.rows.map((r) => r.nullLimit!))}
            unit="µs"
            label="밀도(µC/m²) · 전하가 약 37%로 줄어드는 시간"
            ticks={[10, 100, 200, 300, 400, 500]}
            baseline={6}
            series={[
              { name: "구분 기준", values: points.rows.map((v) => v.need!) },
              { name: "무신호일 때 상한", values: points.rows.map((v) => v.nullLimit!) },
            ]}
            marker={points.x.reduce(
              (j, x, i) => (Math.abs(x - setup.tau) < Math.abs(points.x[j] - setup.tau) ? i : j),
              0,
            )}
          />
          <p className="hint">
            세로는 로그 눈금입니다. 점선은 6 µC/m²입니다. 같은 기록에서 전하의 수명만 달라졌을 때 결론을
            읽으세요. 그래프는 표본 시간 중 가장 가까운 곳을 짚습니다.
          </p>
        </details>
      ) : (
        <div className={s.subtle}>
          <p>
            최소한 이만큼은 움직였다고 말할 수 있는 구간이 없습니다. 접촉선이 멈췄거나 이동량보다 불확실성이
            클 수 있습니다. 이 기록만으로 대전량이 작다고 결론낼 수 없습니다.
          </p>
        </div>
      )}
      <details>
        <summary>각 시점의 계산값 펼치기</summary>
        <div className={ui.scan}>
          <Grid
            heads={["경과 µs", "원판 Δ fF", "고리 Δ fF", "환산 µm", "하한 µm"]}
            rows={w.map((z) => [z.age, f(z.dr), f(z.dq), f(z.estimate), z.at])}
          />
        </div>
      </details>
    </>
  );
}
const spacing = Object.fromEntries([5, 10, 15, 20, 25, 50, 100].map((x) => [x, x + " µs"]));
export function Meter() {
  const table = useRows();
  const [setup, change] = useState(initial);
  const [mode, choose] = useState<Source>("free");
  const [raw, edit] = useState(() => toText(sample("free", 10)));
  function update(k: keyof Setup) {
    return (value: number) => change((prev) => ({ ...prev, [k]: value }));
  }
  function chooseMode(v: string) {
    if (v === "custom" && mode !== "custom") edit(mode === "excess" ? "" : toText(sample(mode, setup.step)));
    choose(v as Source);
  }
  const current = useMemo(() => {
    if (table === undefined) return { message: "기판 응답표를 읽고 있습니다." };
    if (!table) return { message: "기판 계산표를 불러오지 못했습니다. 온라인에서 새로 고침하세요." };
    if (mode === "excess")
      return { message: "기판이 움직인 거리가 가정의 5배입니다. 이 기록은 계산에 넣지 않습니다." };
    try {
      const data = mode === "custom" ? parse(raw) : sample(mode, setup.step);
      return { data, read: solve(table, data, setup) };
    } catch (e) {
      return { message: e instanceof Error ? e.message : "입력 오류" };
    }
  }, [table, mode, setup, raw]);
  return (
    <div className={s.plot}>
      <div className={s.deck}>
        <div className={ui.switch}>
          <strong>접촉선과 전하를 함께 읽기</strong>
          <button
            className="btn"
            onClick={() => {
              change(initial);
              choose("free");
            }}
          >
            기준 예시
          </button>
        </div>
        <Choice
          name="접촉 기록"
          value={mode}
          options={{ ...names, custom: "보정한 용량 직접 입력" }}
          onChange={chooseMode}
        />
        {mode === "custom" ? (
          <>
            <p className="hint">
              첫 줄은 현재입니다. 줄마다 과거로 간 시간(µs), 원판과 위 기판 사이의 용량(fF), 고리와 위 기판
              사이의 용량(fF)을 넣습니다. 배경과 배선 영향을 보정한 값이 필요합니다. 직접 입력한 자료는
              브라우저에만 남습니다.
            </p>
            <textarea
              aria-label="경과 시간과 두 용량"
              value={raw}
              spellCheck={false}
              rows={6}
              className={p.samples}
              onChange={(e) => edit(e.target.value)}
            />
            <p className="hint">
              접촉선과 기판의 속도, 모양, 막의 연결 상태는 자동으로 검증하지 못합니다. 아래 범위를 따로 확인한
              자료에만 적용하세요.
            </p>
          </>
        ) : (
          <Choice
            name="용량을 읽는 간격"
            options={spacing}
            value={String(setup.step)}
            onChange={(v) => update("step")(+v)}
          />
        )}
        <Choice
          name="기판 선별 범위"
          value={String(setup.window)}
          options={{
            "0.05": "원판과 고리 모두 ±5%",
            "0.1": "원판과 고리 모두 ±10%",
            "0": "전체 기판을 허용",
          }}
          onChange={(v) => update("window")(+v)}
        />
        <Range
          name="전하가 37%로 줄어드는 시간"
          unit="µs"
          value={setup.tau}
          min={10}
          max={500}
          step={5}
          onChange={update("tau")}
        />
        <Range
          name="전하 측정 시차"
          unit="µs"
          value={setup.sync}
          min={0}
          max={25}
          onChange={update("sync")}
        />
        <Range
          name="단자당 전하 오차"
          unit="pC"
          value={setup.qerr}
          format={(v) => "±" + f(v, 3)}
          min={0.005}
          max={0.15}
          step={0.005}
          onChange={update("qerr")}
        />
        <details>
          <summary>용량계와 시편의 오차 조정</summary>
          <Range
            name="두 시점의 용량 차이 오차"
            value={setup.err}
            min={0}
            max={5}
            step={0.1}
            unit="fF"
            onChange={update("err")}
          />
          <Range
            name="각 용량의 절대 오차"
            value={setup.gain}
            min={0}
            max={100}
            unit="fF"
            onChange={update("gain")}
          />
          <Range
            name="100 µs당 과대 추정 보정"
            value={setup.bias}
            min={7.1}
            max={12.1}
            step={0.1}
            unit="µm"
            onChange={update("bias")}
          />
          <Range
            name="허용하는 원판 전하 크기"
            value={setup.gate}
            min={0}
            max={1}
            step={0.05}
            unit="pC"
            onChange={update("gate")}
          />
          <Range
            name="젖은 면 전위 변화"
            value={setup.mv}
            min={0}
            max={10}
            step={0.5}
            unit="mV"
            onChange={update("mv")}
          />
        </details>
        {table && current.read && current.data ? (
          <Table table={table} setup={setup} data={current.data} read={current.read} mode={mode} />
        ) : (
          <p role="status" className={ui.error}>
            {current.message}
          </p>
        )}
      </div>
    </div>
  );
}
