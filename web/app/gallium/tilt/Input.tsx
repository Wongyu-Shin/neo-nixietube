"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { Choice, Metrics, Range, saveText } from "../../study/Controls";
import { base } from "../../lab/ui";
import { reader, sheet, mean, rms } from "./decode";
import { lineSheet, basisTable, rowFit } from "./profile";
import { f, Switch, Strip, Plot, warm, cool } from "./Chart";
import s from "../loupe/loupe.module.css";
import inv from "./inverse.json";
import profiles from "./profiles.json";
import skin from "./skin.json";
const seeds = {
  truth: "아홉 점",
  free: "고립 금속 · 평균 +5",
  ions: "이온 2배",
  blank: "무전하",
  limit: "무전하 · 0.45 mm 잔막",
  alias: "무전하 · 0.36 mm 잔막",
};
const examples = {
  alias: "0.36 mm 잔막만",
  limit: "0.45 mm 잔막만",
  both: "0.36 mm 잔막과 전하",
  bare: "전하만",
  alias10: "두꺼운 잔막만",
};
function blankPair(key: string) {
  const p = inv.data;
  const trial =
    key === "limit" || key === "alias"
      ? skin.data.find((v) => v.key === "blank" && v.film === key)!.pair
      : p[key as keyof typeof p].pair;
  return sheet({ blank: p.blank.pair, plus: p.plus.pair, minus: p.minus.pair, trial });
}
function lineSample(key: string) {
  const rec = profiles.data.find(
    (v) =>
      v.key === (key === "bare" || key === "both" ? "line" : "blank") && v.film === (key === "both" ? "alias" : key),
  )!;
  return lineSheet(profiles.data[0].line, rec.line);
}
function Input({ raw, change, line }: { raw: string; change: (v: string) => void; line: boolean }) {
  const [error, report] = useState("");
  const order = useRef(0);
  const name = line ? "두 줄의 밝기" : "전극별 밝기";
  return (
    <>
      <div className={s.two}>
        <Choice
          name="예제 불러오기"
          value=""
          options={{ "": "예제 선택", ...(line ? examples : seeds) }}
          onChange={(k) => {
            if (k) {
              ++order.current;
              report("");
              change(line ? lineSample(k) : blankPair(k));
            }
          }}
        />
        <label className={s.note}>
          {name} CSV 열기
          <input
            type="file"
            accept="text/csv,.csv"
            aria-label={name + " CSV 열기"}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const i = ++order.current;
              try {
                if (file.size > 46000) throw Error();
                const text = await file.text();
                if (i === order.current) {
                  report("");
                  change(text);
                }
              } catch {
                if (i === order.current) report("46 kB 이내 UTF-8 파일을 확인하세요. 아래의 기존 입력은 유지했습니다.");
              }
            }}
          />
        </label>
      </div>
      <details>
        <summary>현재 CSV 펼쳐서 고치기</summary>
        <textarea
          aria-label={name + " CSV 본문"}
          style={{ fontFamily: "var(--mono)", fontSize: 13 }}
          value={raw}
          spellCheck={false}
          onChange={(e) => {
            ++order.current;
            report("");
            change(e.target.value);
          }}
          rows={7}
        />
      </details>
      {error && (
        <p role="alert" className={s.key}>
          {error}
        </p>
      )}
    </>
  );
}
function output(q: number[], film?: number[]) {
  return (
    [
      "quantity,index,value",
      ...q.map((v, i) => ["q_uC_m2", i, v].join(",")),
      ...(film ?? []).map((v, i) => ["film_nm", i, v].join(",")),
    ].join("\n") + "\n"
  );
}
function safe<T>(run: () => T) {
  try {
    return { out: run() };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "수치를 확인하세요." };
  }
}
export function PairReader() {
  const [raw, set] = useState(() => blankPair("truth")),
    [align, shift] = useState("off"),
    [mode, selectMode] = useState("all"),
    [step, size] = useState(0.3),
    [band, limit] = useState(4);
  const { out, error } = useMemo(
    () => safe(() => reader(raw, step, mode === "masked", band, align === "on")),
    [raw, step, mode, band, align],
  );
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>이미지에서 추출한 평균 밝기</b>
        <span>36행 · 로컬 계산</span>
      </div>
      <Input raw={raw} change={set} line={false} />
      <Switch
        name="평균 성분 처리"
        value={mode}
        change={selectMode}
        options={{ all: "접지 · 평균 포함", masked: "고립 · 평균 제외" }}
      />
      <Switch
        name="왼쪽과 오른쪽 위치"
        value={align}
        change={shift}
        options={{ off: "이웃끼리 빼기", on: "반 칸 맞추고 빼기" }}
      />
      <div className={s.two}>
        <Range name="교정 전하 크기" min={0.01} max={1} step={0.01} value={step} onChange={size} unit="µC/m²" />
        <Range name="남길 최고 차수" min={1} max={4} value={band} onChange={limit} />
      </div>
      {error && (
        <p role="alert" className={s.key}>
          {error}
        </p>
      )}
      {out && (
        <>
          <Strip
            q={out.q}
            note={mode === "masked" ? "평균을 뺀 값만 표시합니다." : "평균 " + f(mean(out.q), 3) + " µC/m²"}
          />
          <Metrics
            items={[
              ["가장 약한 이득", f(out.gain, 3)],
              ["두 극의 비대칭", f(100 * out.even, 2), "%"],
              ["밝기 잔차", f(out.both, 4), "%p"],
            ]}
          />
          <p className={s.note}>
            비대칭은 양·음 교정 신호의 합과 차의 RMS 비입니다. 작은 이득, 큰 비대칭이나 잔차가 나오면 교정부터 다시
            점검합니다. 이 세 값이 양호해도 평균 전하의 소실이나 이온 농도 오차를 배제할 수 없습니다.
          </p>
        </>
      )}
      <div className="actions">
        <button className="btn" onClick={() => saveText("pair-input.csv", raw)}>
          입력 CSV 저장
        </button>
        {out && (
          <button
            className="btn"
            onClick={() => saveText(mode === "masked" ? "relative.csv" : "charges.csv", output(out.q))}
          >
            아홉 추정값 저장
          </button>
        )}
      </div>
    </div>
  );
}
export function LineReader() {
  const [raw, set] = useState(() => lineSample("both")),
    [mode, select] = useState("together"),
    [penalty, change] = useState(50);
  const [table, load] = useState<number[][]>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch(base + "/lab/metal-tilt-basis.csv", { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((s) => {
        if (!c.signal.aborted) load(basisTable(s));
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, []);
  const { out, error } = useMemo(
    () => safe(() => (table ? rowFit(table, raw, mode === "together", penalty / 1000) : undefined)),
    [raw, mode, table, penalty],
  );
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>가로 한 줄씩 전부 사용</b>
        <span>360행 · 로컬 계산</span>
      </div>
      <Input raw={raw} change={set} line />
      <Switch
        name="맞출 미지수"
        value={mode}
        change={select}
        options={{ charge: "전하 9개", together: "전하 9개와 막 두께 27개" }}
      />
      <Range
        name="추정값의 크기에 주는 벌점 λ"
        min={0}
        max={500}
        step={10}
        value={penalty}
        onChange={change}
        format={(v) => f(v / 1000, 2)}
      />
      {!table && (
        <p role="status">
          {failed
            ? "교정표를 불러오지 못했습니다. 아래 교정표 파일과 연구 코드로 확인하세요."
            : "광학 교정표를 읽고 있습니다."}
        </p>
      )}
      {error && (
        <p role="alert" className={s.key}>
          {error}
        </p>
      )}
      {out && (
        <>
          <Strip q={out.q} note="사진의 밝기를 설명하는 전하 성분" />
          {out.film.length > 0 && (
            <Plot
              title="막 두께로 해석한 성분"
              unit="nm"
              lines={[["27곳", warm, out.film]]}
              markers
              domain={["0", "1.73 mm"]}
            />
          )}
          <Metrics
            items={[
              ["전하 RMS", f(rms(out.q), 3), "µC/m²"],
              ["잔차 RMS", f(out.residue, 3), "%p"],
              ["음의 두께", out.film.length ? out.film.filter((v) => v < 0).length : "—", "곳"],
            ]}
          />
          <details>
            <summary>사진에서 설명하지 못한 부분</summary>
            {["A", "B"].map((name, i) => {
              const diff = out.y.map((v, i) => v - out.pred[i]).slice(i * 180, (i + 1) * 180);
              return (
                <Plot
                  key={name}
                  title={name + " 잔차"}
                  unit="%p"
                  lines={[["관측 − 계산", i === 0 ? warm : cool, diff]]}
                  domain={["0", "1.79 mm"]}
                  digits={3}
                />
              );
            })}
          </details>
        </>
      )}
      <div className="actions">
        <button className="btn" onClick={() => saveText("rows-input.csv", raw)}>
          입력 CSV 저장
        </button>
        {out && (
          <button className="btn" onClick={() => saveText("row-fit.csv", output(out.q, out.film))}>
            추정값 CSV 저장
          </button>
        )}
      </div>
      <p className={s.note}>
        설계값으로 계산한 교정표를 읽습니다. 입력은 브라우저에서만 처리합니다. 음수 두께는 모형이 밝기를 설명하려고 만든
        값입니다. 막이 실제로 그 두께라는 근거가 되지 않습니다.
      </p>
    </div>
  );
}
