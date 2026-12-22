"use client";
import { useState, useMemo } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, f } from "../charts";
import {
  type Coating,
  type Setting,
  types,
  start,
  judge,
  parse,
  sample,
  threshold,
  text,
} from "../edge/light";
import { num } from "../charts";
import ui from "./meter.module.css";
function select(nums: number[], suffix: string) {
  return Object.fromEntries(nums.map((n) => [String(n), n + suffix]));
}
const presets: Record<string, Partial<Setting>> = {
  "좁은 틈": {},
  "두께도 모를 때": { key: "skin" },
  "5 nm까지": { key: "five" },
  "광량이 적을 때": { trans: 0.5, eta: 0.4 },
  "25 µs 간격": { step: 25 },
};
export function Console() {
  const [s0, set] = useState<Setting>(start),
    [custom, C] = useState(false),
    [manual, M] = useState(() => text(start)),
    [target, goal] = useState(0.05);
  const change = (k: Partial<Setting>) => set((v) => ({ ...v, ...k }));
  const options = [1, 2, 5, 10, 20, 25].filter((a) => a <= s0.step);
  const raw = useMemo(() => sample(s0), [s0]);
  const answer = useMemo(() => {
    try {
      return judge({ ...s0, factor: custom ? 1 : s0.factor }, custom ? parse(manual) : undefined);
    } catch (e) {
      return (e as Error).message;
    }
  }, [s0, custom, manual]);
  const budget = useMemo(() => (custom ? null : threshold(s0, target)), [s0, custom, target]);
  const ok = typeof answer !== "string" && answer.compare.e > target;
  const line = typeof answer === "string" ? null : answer;
  const [j, J] = useState(7);
  const n = line?.frames.length ?? 1;
  const pos = Math.min(n - 1, j);
  const z = line?.frames[pos];
  return (
    <div className={s.plot}>
      <h3>전하가 남았는지 구별할 수 있을까</h3>
      <div className="picks">
        <button aria-pressed={!custom} onClick={() => C(false)}>
          가정 바꾸기
        </button>
        <button aria-pressed={custom} onClick={() => C(true)}>
          내 기록 넣기
        </button>
      </div>
      {!custom && (
        <div className="picks">
          {Object.entries(presets).map(([k, v]) => (
            <button
              key={k}
              onClick={() => {
                set({ ...start, ...v });
                goal(0.05);
              }}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      <div className={p.two}>
        <Choice
          name="틈과 산화막"
          value={s0.key}
          onChange={(x) => change({ key: x as Coating, angle: 20 })}
          options={types}
        />
        <Choice
          name="검출기 방향"
          value={String(s0.angle)}
          options={select(s0.key === "near" ? [17, 18, 19, 20, 21, 22] : [20], "°")}
          onChange={(x) => change({ angle: +x })}
        />
        {!custom && (
          <Choice
            name="기록 주기"
            value={String(s0.step)}
            options={select([5, 10, 15, 25], " µs")}
            onChange={(x) => change({ step: +x, exposure: Math.min(+x === 15 ? 10 : +x, s0.exposure) })}
          />
        )}
        <Choice
          name="노출 길이"
          options={select(options, " µs")}
          value={String(s0.exposure)}
          onChange={(x) => change({ exposure: +x })}
        />
        {!custom && (
          <>
            <Range
              name="추가 광학계 투과율"
              min={10}
              max={100}
              value={Math.round(s0.trans * 100)}
              unit="%"
              onChange={(n) => change({ trans: n / 100 })}
            />
            <Range
              name="광자 검출 효율"
              min={10}
              max={95}
              value={Math.round(s0.eta * 100)}
              unit="%"
              onChange={(n) => change({ eta: n / 100 })}
            />
            <Choice
              name="관측 오차"
              value={String(s0.factor)}
              options={{ 1: "기준값을 읽음", 2: "오차 한도 안의 모든 관측값" }}
              onChange={(x) => change({ factor: +x })}
            />
          </>
        )}
        <Range
          name="접촉 경계의 속도 상한"
          min={150}
          max={400}
          step={10}
          value={s0.speed}
          unit="mm/s"
          onChange={(n) => change({ speed: n })}
        />
        <Range
          name="광학계의 추가 오차"
          min={0}
          max={0.006}
          step={0.0001}
          value={s0.system}
          format={(v) => "±" + f(v, 4)}
          onChange={(n) => change({ system: n })}
        />
        <Range
          name="전하 측정이 늦는 시간"
          min={0}
          max={20}
          value={s0.lag}
          unit="µs"
          onChange={(n) => change({ lag: n })}
        />
        <Range
          name="허용하려는 단자 오차"
          min={0.005}
          max={0.08}
          step={0.001}
          value={target}
          format={(v) => "±" + f(v, 3)}
          unit="pC"
          onChange={goal}
        />
      </div>
      {custom ? (
        <>
          <p>
            <b>현재가 첫 줄입니다.</b> 한 줄에 과거로 거슬러 간 시간(µs), 기준광을 보정한 m, 주 검출 쌍의
            광전자 수, 기준 검출 쌍의 광전자 수를 쉼표로 넣으세요. 각각의 합을 써야 합니다. 전류나 기기
            표시값은 계측기 이득과 노출 길이를 이용해 검출 수로 환산해야 합니다.
          </p>
          <div className="picks">
            <button onClick={() => M(text(s0))}>선택 조건 예시로 덮어쓰기</button>
            <button onClick={() => M("")}>입력 지우기</button>
          </div>
          <textarea
            aria-label="시간별 편광 기록"
            className={p.samples}
            rows={6}
            value={manual}
            onChange={(e) => M(e.target.value)}
            spellCheck={false}
          />
          <p className="hint">
            데이터는 브라우저 안에서만 계산합니다. 실제 기록에는 오차 한도를 한 번 적용합니다. 두 검출 수는
            기록 전체에서 각각 최솟값을 택합니다. 간격을 바꾼 예시가 필요하면 가정 화면에서 선택하고 다시
            불러오세요.
          </p>
        </>
      ) : (
        <div className={ui.numbers}>
          <Grid
            heads={["기준 기록", "주 검출 쌍", "기준 검출 쌍"]}
            rows={[
              ["예상 광전자 수", num(raw.counts), num(raw.dry)],
              [
                "필요한 수의 근사",
                budget ? num(budget.counts) : "범위 밖",
                budget ? num(budget.dry) : "범위 밖",
              ],
            ]}
          />
        </div>
      )}
      <div aria-live="polite">
        {line ? (
          <>
            <div className={p.result + " " + ui.result} data-side={ok ? 1 : 0}>
              <strong>{ok ? "계산에서 구분" : "보류"}</strong>
              <output>{f(line.compare.e, 5)} pC</output>
              <span>
                단자당 허용 한계 · {line.compare.rows.length}가지 기판 · 실제 오차가 이보다 작아야 합니다
              </span>
            </div>
            <Metrics
              items={[
                ["광자 잡음", f(line.noise, 6)],
                ["적용한 m 오차", f(line.e * (custom ? 1 : s0.factor), 6)],
                ["최소 전하 신호", f(line.compare.lo, 4), "pC"],
              ]}
            />
          </>
        ) : (
          <p role="alert" className={s.warn}>
            {String(answer)} 시간과 허용한 틈, 검출 수를 함께 확인하세요.
          </p>
        )}
      </div>
      {line && z && (
        <>
          <Trace
            x={line.frames.map((t) => t.age)}
            series={[
              { name: "반지름 상한", values: line.frames.map((t) => t.hi) },
              { name: "반지름 하한", values: line.frames.map((t) => t.lo) },
            ]}
            marker={pos}
            cursor={J}
            floor={Math.floor(line.frames[0].lo - 1)}
            dots
            unit="µm"
            label="현재부터 과거 순으로 남은 반지름의 범위"
          />
          <Range
            name="한 시점 고르기"
            value={pos}
            min={0}
            max={n - 1}
            onChange={J}
            unit="µs 전"
            format={(i) => String(line.frames[i].age)}
          />
          <Metrics
            items={[
              ["보정한 m", f(z.q, 5)],
              ["가능한 폭", f(z.hi - z.lo), "µm"],
              ["최소 이동", pos ? line.compare.frames[pos - 1].at : 0, "µm"],
            ]}
          />
          <details>
            <summary>시점별 반지름과 최소 거리</summary>
            <Grid
              heads={["과거 µs", "m", "최소 µm", "최대 µm", "이동 하한 µm"]}
              rows={line.frames.map((v, i) => [
                v.age,
                f(v.q, 5),
                f(v.lo),
                f(v.hi),
                i ? line.compare.frames[i - 1].at : 0,
              ])}
            />
          </details>
        </>
      )}
      <p className="hint">
        선택한 표면 조건에 해당하는 검출기 방향만 열립니다. 구분에 필요한 수는 두 검출 쌍의 비를 유지하고 17번
        이분해 보수적으로 찾은 값입니다. 계산 범위 밖으로 나가거나 추가 오차만으로 목표를 못 맞추면 수를
        제시하지 않습니다.
      </p>
    </div>
  );
}
