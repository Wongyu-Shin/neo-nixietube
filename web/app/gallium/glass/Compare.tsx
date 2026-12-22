"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { short, f, pct } from "../charts";
import { saveText } from "../../study/Controls";
import { metals, query } from "./evidence";
import { current, start, trials, type Material, upper, stress } from "./model";
const modes = { mix: "상온 갈륨계 합금", ...metals, all: "모든 도체" };
const sources = { all: "모든 접촉면", glass: "맨유리 포함" };
const readings = {
  all: "모든 근거",
  charge: "전하 측정",
  potential: "전위 측정",
  light: "발광 관찰",
  surface: "젖음·자국",
  method: "측정법",
};
const moves = { all: "모든 방식", slide: "옆으로 이동·흐름", lift: "시편과 액체를 떼는 시험" };
export function Evidence() {
  const [metal, m] = useState("mix"),
    [surface, su] = useState("glass"),
    [read, r] = useState("all"),
    [travel, u] = useState("all");
  const list = query(metal, surface, read, travel);
  const choose = (a: string, b: string, c: string, d = "all") => {
    m(a);
    su(b);
    r(c);
    u(d);
  };
  const target = metal === "mix" && surface === "glass" && read === "charge" && travel === "slide";
  const save = () =>
    saveText(
      "liquid-metal-evidence.csv",
      [
        "source,url,metal,includes_glass,measurement,motion,contact,result,limitation",
        ...list.map((t) =>
          [
            t.who,
            t.url,
            t.metals.map((k) => metals[k]).join(" · "),
            t.glass ? 1 : 0,
            readings[t.read],
            t.move === "other" ? "기타·미확인" : moves[t.move],
            t.pair,
            t.result,
            t.limit,
          ]
            .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
            .join(","),
        ),
      ].join("\n"),
    );
  return (
    <div className={s.plot}>
      <h3>자료에서 조건이 겹치는 행 찾기</h3>
      <div className="picks">
        <button onClick={() => choose("mix", "glass", "charge", "slide")}>목표 조건</button>
        <button onClick={() => choose("mix", "glass", "surface")}>유리 위 자국</button>
        <button onClick={() => choose("mix", "all", "charge")}>합금과 고분자</button>
        <button onClick={() => choose("hg", "glass", "charge")}>수은과 유리</button>
        <button onClick={() => choose("all", "all", "all")}>전체 근거</button>
      </div>
      <div className={p.two}>
        <Choice name="액체 금속 또는 도체" value={metal} options={modes} onChange={m} />
        <Choice name="접촉면" value={surface} options={sources} onChange={su} />
        <Choice name="확인한 결과" value={read} options={readings} onChange={r} />
        <Choice name="움직임" value={travel} options={moves} onChange={u} />
      </div>
      <div className={p.result} aria-live="polite">
        <strong>조건을 함께 만족하는 자료</strong>
        <output>{list.length}건</output>
        <span>
          {target
            ? "이 목록에는 합금이 유리를 따라 흐를 때 전하를 정량화한 행이 없습니다. 전하가 0이라는 뜻도, 모든 문헌에 없다는 뜻도 아닙니다."
            : "한 행에 여러 재료가 나올 수 있습니다. 같은 실험의 논문과 특허가 겹칠 수 있어 행 수를 독립된 실험 수로 쓰지 않습니다."}
        </span>
      </div>
      {list.length ? (
        <>
          <Grid
            heads={["문헌·관찰", "접촉한 조합", "무엇을 확인했나", "적용 한계"]}
            rows={list.map((v) => [
              <a key={v.id} href={v.url}>
                {v.who}
              </a>,
              v.pair,
              v.result,
              v.limit,
            ])}
          />
          <button className="btn" onClick={save}>
            선택한 근거 CSV
          </button>
        </>
      ) : (
        <p>‘확인한 결과’를 ‘모든 근거’로 바꾸거나 접촉면 조건을 풀어 비교할 수 있습니다.</p>
      )}
      <p className="hint">
        맨유리 포함은 한 실험에 유리 자체와 닿는 조건이 있는 경우입니다. 유리에만 막을 씌워 그 막과 접촉시키는
        경우는 제외합니다. 본문이 공개되지 않은 항목에서 유리를 확인할 수 없는 경우도 이 필터에서 제외합니다.
      </p>
    </div>
  );
}
const options = {
  weak: "생성 밀도가 작음",
  film: "새로 드러난 면적이 작음",
  mixed: "서로 다른 부호가 섞임",
  slow: "측정까지 빠르게 감소",
  hidden: "센서가 일부만 읽음",
};
export function Ambiguity() {
  const [v, set] = useState(start),
    [mode, change] = useState("slow");
  const adjust = (a: Partial<Material>) => {
    change("user");
    set({ ...v, ...a });
  };
  const result = current(v);
  return (
    <div className={s.plot}>
      <h3>다섯 가지 상황에서 모두 20 pC를 읽을 수 있습니다</h3>
      <p>각 버튼은 가상의 입력 한 세트를 불러옵니다. 유리나 갈륨의 실측 물성은 사용하지 않았습니다.</p>
      <div className="picks">
        {Object.entries(options).map(([k, t]) => (
          <button
            aria-pressed={mode === k}
            key={k}
            onClick={() => {
              change(k);
              set({ ...start, ...trials[k] });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className={p.two}>
        <Range
          name="국소 전하 밀도의 크기"
          value={v.rho}
          min={0}
          max={220}
          unit="µC/m²"
          onChange={(rho) => adjust({ rho })}
        />
        <Range
          name="겉보기 면적"
          value={v.area}
          min={1}
          max={40}
          unit="mm²"
          onChange={(area) => adjust({ area })}
        />
        <Range
          name="새로 드러난 비율"
          value={v.release}
          min={0}
          max={1}
          step={0.01}
          onChange={(release) => adjust({ release })}
          format={(x) => pct(x, 0)}
        />
        <Range
          name="음전하를 띤 면적 비율"
          value={v.opposite}
          min={0}
          max={1}
          step={0.01}
          onChange={(opposite) => adjust({ opposite })}
          format={(x) => pct(x, 0)}
        />
        <Range
          name="분리 후 읽는 시각"
          value={v.age}
          min={0}
          max={10}
          step={0.01}
          unit="ms"
          onChange={(age) => adjust({ age })}
        />
        <Range
          name="감쇠 시간 상수"
          value={Math.log10(v.life)}
          min={-2}
          max={3}
          step={0.001}
          unit="ms"
          onChange={(x) => adjust({ life: 10 ** x })}
          format={(x) => short(10 ** x)}
        />
        <Range
          name="센서가 읽는 비율"
          value={v.gain}
          min={0}
          max={1}
          step={0.01}
          onChange={(gain) => adjust({ gain })}
          format={(x) => pct(x, 0)}
        />
      </div>
      <Metrics
        items={[
          ["양·음의 절댓값 합", short(result.created), "pC"],
          ["분리 직후 순전하", short(result.net), "pC"],
          ["측정 때 남은 양", short(result.survived), "pC"],
        ]}
      />
      <div className={p.result} aria-live="polite">
        <strong>센서가 읽는 값</strong>
        <output>{short(result.read)} pC</output>
        <span>겉면적으로만 나누면 {short(result.read / v.area)} µC/m²입니다.</span>
      </div>
      <Grid
        heads={["분리 후 ms", "선택 조건 pC", "처음부터 적음", "빠르게 사라짐"]}
        rows={stress.map((t) => [
          t,
          short(current(v, t).read),
          short(current({ ...start, ...trials.weak, life: 1000 }, t).read),
          short(current(start, t).read),
        ])}
      />
      <p>
        오른쪽 두 열은 시간 상수가 각각 1,000 ms와 0.4343 ms인 고정 예입니다. ‘처음부터 적음’의 시작 밀도는 2
        µC/m²입니다.
      </p>
    </div>
  );
}
export function Bound() {
  const [area, a] = useState(10),
    [k, g] = useState(0.6),
    [err, e] = useState(0.5),
    [age, u] = useState(0.1),
    [life, b] = useState(0.1);
  const z = upper(err, area, k, age, life);
  return (
    <div className={s.plot}>
      <h3>검출되지 않은 순전하의 상한</h3>
      <div className={p.two}>
        <Range name="전하의 검출 한도" value={err} min={0.01} max={5} step={0.01} onChange={e} unit="pC" />
        <Range
          name="독립 확인한 최소 면적"
          value={area}
          min={0}
          max={20}
          step={0.1}
          onChange={a}
          unit="mm²"
        />
        <Range
          name="최소 감도"
          min={0}
          max={1}
          step={0.01}
          value={k}
          onChange={g}
          format={(x) => pct(x, 0)}
        />
        <Range name="최대 지연" value={age} min={0} max={1} step={0.01} onChange={u} unit="ms" />
        <Range name="감쇠 시간의 하한" value={life} min={0} max={1} step={0.01} onChange={b} unit="ms" />
      </div>
      <div className={p.result} aria-live="polite">
        <strong>직후의 평균 순전하 밀도 크기</strong>
        <output style={{ fontSize: 19 }}>
          {z === null ? "유한한 상한 없음" : (z > 1e4 ? z.toExponential(3) : f(z, 4)) + " µC/m² 이하"}
        </output>
        <span>
          전 구간에서 부호가 하나이고, 초기값이 한 개의 시간 상수로 줄어든다고 가정합니다. 계기 오차와
          대조군의 신호는 검출 한도에 이미 포함해야 합니다.
        </span>
      </div>
      <div className="picks">
        <button onClick={() => b(0)}>감쇠 시간을 모를 때</button>
        <button
          onClick={() => {
            a(10);
            g(0.6);
            e(0.5);
            u(0.1);
            b(0.1);
          }}
        >
          예시로 복귀
        </button>
      </div>
    </div>
  );
}
