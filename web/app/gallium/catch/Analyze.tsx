"use client";
import { useRef, useMemo, useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { Download, Grid, base } from "../../lab/ui";
import {
  decode,
  exampleFloor,
  examples,
  names,
  sample,
  gates,
  setup,
  assessment,
  fileName,
  type Signal,
  type Calibration,
} from "./model";
import u from "../bounce/bounce.module.css";
import { screenRows } from "../loop/model";

const status: Record<string, string> = {
  match: "한 방울 · 두 위치에서 형상과 전하 조건을 확인함",
  none: "달라붙거나 목표 지점에 도달하지 않음",
  split: "분열·벽 접촉·도전성 잔류 경로가 의심됨",
  unknown: "영상·회로·오차를 아직 확인하지 않음",
};
const stamps = ["32 mm 낙하", "14 mm 낙하", "2 mm 낙하", "2 mm 반발"];
const err = (e: unknown) => (e instanceof Error ? e.message : "파일을 읽지 못했습니다.");
const pc = (v: number) => (Math.abs(v) < 5e-7 ? "0" : f(v, 6));
const defaults = () => gates.map((v) => String(v));
type Frame = { signal: Signal; name: string; example: string };

function Output({ data, at, h, state }: { data: Frame; at: string[]; h: Calibration; state: string }) {
  const r = useMemo(() => {
    try {
      return sample(
        data.signal,
        at.map((v) => (v === "" ? NaN : +v)),
        h,
      );
    } catch (e) {
      return err(e);
    }
  }, [data, at, h]);
  const { signal: a } = data;
  const ids = useMemo(
    () =>
      screenRows(
        a.t.map((_, i) => i),
        [a.v],
      ),
    [a],
  );
  if (typeof r === "string") return <p role="alert">{r}</p>;
  const { ref, impact: signal, result } = r;
  const w = result.answer;
  const minOther = data.example ? exampleFloor(data.example) : 0;
  const changed =
    !!data.example && (h.rf !== setup.rf || h.cf !== setup.cf || at.some((v, i) => +v !== gates[i]));
  const stop = state !== "match" || !w || changed || h.other < minOther;
  const why =
    state !== "match"
      ? status[state]
      : changed
        ? "합성 기록의 시각, 저항, 축전기 값이 발생 조건과 달라졌습니다. 예시를 다시 읽어 주세요."
        : h.other < minOther
          ? "이 예시의 표본 누락·회로 오차를 포함하려면 추가 오차를 구간당 최소 " +
            minOther +
            " fC로 설정하세요."
          : "반대 부호의 비율이 커서 순전하를 환산할 수 없습니다.";
  const y = ids.map((i) => a.t[i]);
  function csv() {
    const rows = [
      [
        "g1_ms",
        "g2_ms",
        "g3_ms",
        "g4_ms",
        ...Object.keys(h),
        "pre_pC",
        "pre_error_pC",
        "main_pC",
        "main_error_pC",
        "status",
        "example",
        "low_pC",
        "high_pC",
      ],
      [
        ...at.map(Number),
        ...Object.values(h),
        ref.value,
        ref.error,
        signal.value,
        signal.error,
        !w ? "mixed" : changed ? "changed" : h.other < minOther ? "sampling" : state,
        data.example || "user",
        stop ? "" : w.lo,
        stop ? "" : w.hi,
      ],
    ];
    const url = URL.createObjectURL(
      new Blob([rows.map((r) => r.join(",")).join("\n") + "\n"], { type: "text/csv;charset=utf-8" }),
    );
    const el = document.createElement("a");
    el.href = url;
    el.download = "four-times.csv";
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <>
      <h3>
        {data.example ? "계산 예시 · " : "내 파일 · "}
        {data.name}
      </h3>
      <Trace
        x={y}
        label="바탕을 뺀 전압"
        series={[{ name: "출력 · mV", values: ids.map((i) => a.v[i] * 1000) }]}
        unit="ms"
      />
      <p className={u.small}>
        {a.t.length.toLocaleString("ko-KR")}개 표본에서 가장 긴 간격은 {short(a.maxGap * 1000)} µs입니다.
        그림만 축약하며 적분은 전체 표본을 씁니다.
        {a.maxGap > 0.0625001
          ? " 예시의 16 kS/s보다 간격이 긴 지점이 있습니다. 표본 사이에 놓친 파형의 오차를 별도로 반영하세요."
          : ""}
      </p>
      <Grid
        heads={["부호 보정 후 · pC", "낙하 구간", "충돌 구간"]}
        rows={[
          ["축전기 양끝", pc(ref.cap), pc(signal.cap)],
          ["저항을 지난 양", pc(ref.leak), pc(signal.leak)],
          ["합계", pc(ref.value), pc(signal.value)],
          ["시각 오차", pc(ref.timing), pc(signal.timing)],
          ["전압 오차", pc(ref.voltage), pc(signal.voltage)],
          ["부품 오차", pc(ref.parts), pc(signal.parts)],
          ["추가 한도", pc(0.001 * h.other), pc(0.001 * h.other)],
          ["총 오차 한도", pc(ref.error), pc(signal.error)],
        ]}
      />
      <div className={u.result} data-stop={stop || (w.lo <= 0 && w.hi >= 0)} aria-live="polite">
        {stop ? (
          <>
            <strong>전하량 판정 보류</strong>
            {why}
          </>
        ) : (
          <>
            <b>
              {data.example ? "예시에서 " : "입력한 가정에서 "}
              {w.lo > 0
                ? "주 방울에 양전하가 더해짐"
                : w.hi < 0
                  ? "주 방울에 음전하가 더해짐"
                  : "0과 구별할 수 없음"}
            </b>
            <strong>
              {pc(w.lo)} ~ {pc(w.hi)} pC
            </strong>
            들어온 전하의 절댓값은 최대 {pc(result.prior)} pC입니다. 판독할 때 방울에 남은 전하 변화가{" "}
            {short(w.step)} pC를 넘는 크기라면 이 오차 한도에서 0과 구별됩니다.
          </>
        )}
      </div>
      {Math.max(signal.error, ref.error) > 0.01 && (
        <p>한 구간 이상에서 10 fC 목표를 넘었습니다. 표의 더 큰 오차를 사용합니다.</p>
      )}
      <p className="hint">
        지정한 시각·전압·교정 오차에 더해 표본 사이에 일어난 변화와 대역폭 오차까지 ‘추가 오차’로 포괄할 수
        있어야 합니다. 사진, 전하 손실, 회로 포화를 이 계산기가 직접 검사하지는 않습니다.
      </p>
      <div className={u.actions}>
        <button onClick={csv}>계산 조건과 판정 내보내기</button>
      </div>
    </>
  );
}

export function Analyze() {
  const [item, choose] = useState("pulse"),
    [text, setText] = useState(""),
    [at, times] = useState(defaults);
  const [h, settings] = useState(setup),
    [state, verdict] = useState("unknown");
  const [data, publish] = useState<Frame>(),
    [message, notify] = useState("");
  const ticket = useRef(0);
  const set = (name: keyof Calibration) => (v: number) => settings((h) => ({ ...h, [name]: v }));
  async function load(kind: "example" | "text" | "file", file?: File) {
    const id = ++ticket.current;
    publish(undefined);
    notify("파형 확인 중…");
    try {
      if (file && file.size > 8000000) throw Error("8 MB 이하의 파일을 선택하세요.");
      let csv = text;
      if (kind === "example") {
        const res = await fetch(base + "/lab/" + fileName(item));
        if (!res.ok) throw Error("예시를 불러오지 못했습니다.");
        csv = await res.text();
      } else if (file) csv = await file.text();
      if (id !== ticket.current) return;
      const signal = decode(csv);
      publish({
        signal,
        name: kind === "example" ? names[item] : (file?.name ?? "붙여 넣은 기록"),
        example: kind === "example" ? item : "",
      });
      notify("");
      verdict(kind === "example" ? "match" : "unknown");
      settings(setup);
      times(kind === "example" ? defaults() : ["", "", "", ""]);
    } catch (e) {
      if (id === ticket.current) notify(err(e));
    }
  }
  return (
    <div className={s.plot}>
      <Choice
        name="파형 예시"
        value={item}
        options={names}
        onChange={(v) => {
          ticket.current++;
          choose(v);
          publish(undefined);
          notify("");
        }}
      />
      <div className={u.actions}>
        <button onClick={() => load("example")}>선택한 예시 적분</button>
        <Download file={fileName(item)}>예시 CSV</Download>
      </div>
      <details>
        <summary>내 계측기에서 가져오기</summary>
        <p>
          파일을 고르거나 세 열을 붙여 넣으세요. 파일 내용은 이 브라우저 안에서 처리됩니다. 새 기록을 읽으면
          아래 조건이 초기화됩니다.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="관 통과 신호 파일"
          onChange={(e) => {
            const a = e.target.files?.[0];
            if (a) void load("file", a);
            e.target.value = "";
          }}
        />
        <textarea
          rows={4}
          className={p.samples}
          placeholder="t_ms,out_mV,blank_mV"
          aria-label="관 통과 신호 붙여넣기"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className={u.actions}>
          <button onClick={() => load("text")}>붙여 넣은 파형 읽기</button>
        </div>
      </details>
      {message && <p role="status">{message}</p>}
      {data && (
        <>
          <Choice name="영상과 대조 시험" options={status} value={state} onChange={verdict} />
          <p>
            중심이 통과한 시각을 ms 단위로 적습니다. 붙어서 올라오지 않은 경우에는 임의의 시각을 채우지
            않습니다.
          </p>
          <div className={u.inputs}>
            {stamps.map((label, i) => (
              <label key={label}>
                {label}
                <input
                  type="number"
                  aria-label={label + " 시각"}
                  min={0}
                  max={10000}
                  step="any"
                  value={at[i]}
                  onChange={(e) => times(at.map((v, j) => (j === i ? e.target.value : v)))}
                />
              </label>
            ))}
          </div>
          <div className={s.panes}>
            <Range
              name="유효 저항"
              min={0.1}
              max={1.5}
              step={0.001}
              unit="GΩ"
              value={h.rf}
              onChange={set("rf")}
            />
            <Range
              name="유효 정전용량"
              min={5}
              max={20}
              step={0.01}
              unit="pF"
              value={h.cf}
              onChange={set("cf")}
            />
            <Range
              name="통과 시각 오차"
              min={0}
              max={500}
              step={1}
              unit="µs"
              value={h.jitter}
              onChange={set("jitter")}
            />
            <Range
              name="뺄셈 후 전압 오차"
              min={0}
              max={1000}
              step={1}
              unit="µV"
              value={h.diffUV}
              onChange={set("diffUV")}
            />
            <Range
              name="각 부품 교정 오차"
              min={0}
              max={30}
              step={0.1}
              unit="%"
              value={h.cal}
              onChange={set("cal")}
            />
            <Range
              name="구간당 추가 오차"
              min={0}
              max={100}
              step={1}
              unit="fC"
              value={h.other}
              onChange={set("other")}
            />
            <Range
              name="바닥의 과거 전하 한도"
              min={0}
              max={10}
              step={0.1}
              unit="pC"
              value={h.old}
              onChange={set("old")}
            />
            <Range
              name="고정 전위차"
              min={0}
              max={30}
              step={0.1}
              unit="mV"
              value={h.bias}
              onChange={set("bias")}
            />
            <Range
              name="반대 전하 비율 한도"
              min={0}
              max={1}
              step={0.01}
              unit="배"
              value={h.reverse}
              onChange={set("reverse")}
            />
          </div>
          {state === "none" || state === "split" ? (
            <p role="status">전하량 판정 보류 · {status[state]}. 전체 시도 횟수와 해당 사유를 기록하세요.</p>
          ) : (
            <Output data={data} at={at} h={h} state={state} />
          )}
        </>
      )}
    </div>
  );
}

export function Examples() {
  const [name, choose] = useState("noStep");
  const [scope, setScope] = useState("around");
  const [rf, setRF] = useState("1");
  const [bits, setBits] = useState("16");
  const r = examples.find((r) => r.name === name)!;
  const win = scope === "around" ? [82, 96] : scope === "fast" ? [86.945, 87.08] : [0, 100];
  const ids = r.t.map((_, i) => i).filter((i) => r.t[i] >= win[0] && r.t[i] <= win[1]);
  const x = ids.map((i) => r.t[i]);
  const checks = assessment.filter((v) => v.name === name && v.rf === +rf && v.bits === +bits);
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice name="전하 이력" value={name} options={names} onChange={choose} />
        <Choice
          name="시간 구간"
          value={scope}
          options={{ all: "출발부터 · 100 ms", around: "충돌 전후 · 14 ms", fast: "교란 중심 · 135 µs" }}
          onChange={setScope}
        />
      </div>
      <Trace
        label="모의 파형 · 1 GΩ"
        unit="ms"
        x={x}
        series={[{ name: "증폭기 출력 · mV", values: ids.map((i) => r.out[i] * 1000) }]}
      />
      <Trace
        label="계산에 넣은 전하 이력"
        unit="ms"
        x={x}
        series={[
          { name: "주 방울의 추가 전하 · pC", values: ids.map((i) => r.q[i]) },
          { name: "전극의 변화 · pC", values: ids.map((i) => r.pad[i]) },
        ]}
      />
      <Metrics
        items={[
          ["전압 차이만", pc(r.endpoint[1]), "pC"],
          ["저항까지 적분", pc(r.obs[1]), "pC"],
          ["정답 · 전극 신호", pc(r.truth[1]), "pC"],
        ]}
      />
      <p>
        부호를 보정했습니다. 방울이 처음부터 가진 전하는 {f(r.incoming, 2)} pC입니다.{" "}
        {r.step !== 0
          ? "계산에 넣은 충돌 직후의 추가 전하는 " + f(r.step, 2) + " pC입니다."
          : "충돌로 더해진 전하는 0입니다."}{" "}
        {r.tau ? "그 뒤 " + r.tau + " ms마다 추가 전하가 약 37%로 줄어듭니다." : ""}{" "}
        {r.pulse ? "충돌 중 전극에 " + short(r.pulse) + " pC 크기의 일시적인 변화를 더했습니다." : ""}
      </p>
      <h3>같은 사건을 다른 회로로 읽으면</h3>
      <div className={s.panes}>
        <Choice
          name="비교할 되먹임 저항"
          value={rf}
          options={{ "0.1": "100 MΩ", "1": "1 GΩ" }}
          onChange={setRF}
        />
        <Choice
          name="전압 기록 분해능"
          value={bits}
          options={{ 12: "12비트", 16: "16비트" }}
          onChange={setBits}
        />
      </div>
      <Grid
        heads={["천 표본/초", "낙하 오차 · fC", "충돌 오차 · fC", "10 fC 이내"]}
        rows={checks.map((v) => [v.sps, f(v.pre * 1000, 3), f(v.local * 1000, 3), v.fits ? "충족" : "초과"])}
      />
      <p className="hint">
        위 그림은 원래 계산의 일부를 확대한 것입니다. 합계는 1 GΩ과 초당 16,000회로 고정하고 비교 표만
        바꿉니다. 허용 오차는 표본화 시작 시각을 달리한 계산에서 나온 최대값입니다. 실제 회로의 잡음과 광학
        동기화 오차는 별도입니다.
      </p>
    </div>
  );
}

export function Ledger() {
  const labels = [
    "부착·높이 부족",
    "분열·벽 접촉",
    "검증 조건 미충족",
    "검증했으나 0과 겹침",
    "양전하 쪽",
    "음전하 쪽",
  ];
  const [n, set] = useState([0, 0, 0, 0, 0, 0]);
  const total = n.reduce((a, b) => a + b),
    count = n[3] + n[4] + n[5],
    signs = n[4] + n[5];
  const share = (v: number, k: number) => (k ? f((100 * v) / k, 1) + "%" : "집계 전");
  return (
    <div className={s.plot}>
      <div className={u.inputs}>
        {labels.map((name, i) => (
          <label key={name}>
            {name}
            <input
              aria-label={name + " 횟수"}
              type="number"
              min={0}
              max={1000000}
              step={1}
              value={n[i] || ""}
              placeholder="0"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isInteger(v) && v >= 0 && v <= 1e6) set(n.map((t, j) => (j === i ? v : t)));
              }}
            />
          </label>
        ))}
      </div>
      <div className={u.actions}>
        <button onClick={() => set([12, 3, 1, 1, 3, 0])}>가상 20회 예시</button>
        <button onClick={() => set([0, 0, 0, 0, 0, 0])}>횟수 지우기</button>
      </div>
      <Metrics
        items={[
          ["판독 가능한 시도", count + " / " + total],
          ["판독 중 부호 확인", share(signs, count)],
          ["전체 중 부호 확인", share(signs, total)],
        ]}
      />
      <p>
        조건이 같은 시도만 모읍니다.{" "}
        {total ? total + "회 중 " + (total - count) + "회는 전하량을 판독하지 못했습니다." : ""} 부호를 확인한
        비율은 점등 성공률과 다릅니다. 여기 입력한 횟수는 새로고침하면 사라집니다.
      </p>
    </div>
  );
}
