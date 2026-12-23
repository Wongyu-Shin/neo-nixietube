"use client";
import { useState, useMemo, useRef } from "react";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Trace } from "../../charts";
import { small, z } from "../model";
import { geometry, requirements } from "../decision";
import { read, csv, template } from "./records";
import { save } from "../files";
import plate from "../head-plate.json";
import v from "../../orbit/drum.module.css";
import c from "../force.module.css";
const gain = plate.fresh.slope;
const names: Record<string, string> = { contact: "시료 기록", model: "가상 입력", dry: "교정판" };
export function Readback() {
  const [data, set] = useState(template),
    [fileError, fail] = useState(""),
    [pick, select] = useState(0);
  const version = useRef(0);
  const items = useMemo(() => {
    try {
      return { out: read(data), error: "" };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "입력을 확인하세요." };
    }
  }, [data]);
  const r = items.out?.[pick] ?? items.out?.[0];
  function update(body: string, message = "") {
    version.current++;
    set(body);
    fail(message);
    select(0);
  }
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>감지기를 두 거리에서 읽은 기록</h3>
      <p className={v.caption}>
        기본값은 계산으로 만든 네 시행입니다. 아래 표는 현재 입력만 사용합니다. 파일 내용은 이 브라우저에서 처리합니다.
      </p>
      <div className={c.list}>
        <button className="btn" onClick={() => update(template)}>
          네 예시 복원
        </button>
        <button className="btn" onClick={() => save("detector-trials.csv", template + "\n")}>
          양식 저장
        </button>
      </div>
      <label className={c.list}>
        원시 기록 불러오기
        <input
          type="file"
          accept=".csv,text/csv"
          style={{ maxWidth: "100%", width: 230, height: 32 }}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const serial = ++version.current;
            e.target.value = "";
            if (file.size > 65536) {
              update("", "64 KiB 이하의 CSV를 사용하세요.");
              return;
            }
            try {
              const value = await file.text();
              if (version.current === serial) update(value);
            } catch {
              if (version.current === serial) update("", "파일을 읽지 못했습니다.");
            }
          }}
        />
      </label>
      <textarea
        className={c.box}
        aria-label="검출기 24비트 기록"
        rows={8}
        wrap="off"
        spellCheck={false}
        value={data}
        onChange={(e) => update(e.target.value)}
      />

      {items.error || fileError ? (
        <p className={v.note} role="alert" data-bad="true">
          {fileError || items.error}
        </p>
      ) : (
        items.out &&
        r && (
          <>
            <Grid
              heads={["시행", "입력", "먼 곳 / 가까운 곳 (코드)", "결과"]}
              rows={items.out.map((k, i) => [
                <button key={k.id} className="btn" onClick={() => select(i)} aria-pressed={pick === i}>
                  {k.id}
                </button>,
                names[k.kind],
                k.F.d + " / " + k.N.d,
                k.label,
              ])}
            />
            <h3>
              {r.id} · {names[r.kind]}
            </h3>
            <Metrics
              items={[
                ["전체 시간", z(r.elapsed, 1), "ms"],
                ["중간 대기", z(r.pause, 1), "ms"],
                ["한 부호의 상한", z(r.ratio, 5), "배"],
              ]}
            />
            {r.result ? (
              <>
                <Metrics
                  items={[
                    ["먼 힘 상한", z(r.result.far.high, 2), "코드"],
                    ["가까운 힘 하한", z(r.result.near.low, 2), "코드"],
                    ["한계 초과분", z(r.result.margin, 2), "코드"],
                  ]}
                />
                <p className={v.note} data-bad={!r.result.exceeds}>
                  {z(r.result.near.low, 2)} − {z(r.ratio, 5)} × {z(r.result.far.high, 2)} ≈ {z(r.result.margin, 2)}{" "}
                  코드.{" "}
                  {r.result.exceeds
                    ? "기록한 전제들이 유지되면 고정된 한 부호로 설명할 수 없습니다."
                    : "한 부호일 가능성이 남습니다. 전하가 없다는 뜻은 아닙니다."}
                </p>
              </>
            ) : (
              <p className={v.note} data-bad="true">
                판정을 보류합니다. {r.gaps.join(" · ")}
              </p>
            )}
            {r.target !== null && (
              <p className={v.caption}>
                {r.target === 0
                  ? "초기 전기력이 0이어도 이 기록과 오차로 한 부호를 배제할 수 없습니다."
                  : "나머지 조건을 모두 만족한다면 두 위치에 공통으로 둘 수 있는 초기 전기력 상한은 약 " +
                    small(r.target, 4) +
                    " 코드 미만입니다. 별도 측정에서 이보다 낮음을 확인해야 합니다."}
              </p>
            )}
            <button className="btn" onClick={() => save("detector-decision.csv", csv(items.out!))}>
              코드별 판정 저장
            </button>
          </>
        )
      )}
    </div>
  );
}
export function Influence() {
  const [u, set] = useState("0"),
    [q, pick] = useState("1.37447"),
    [x, tilt] = useState("0");
  const r = plate.read.find((a) => a.u === +u && a.force === +q && a.lever === +x)!;
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>읽는 회로가 막을 뒤에서 당기면</h3>
      <div className={c.controls}>
        <Choice
          name="앞에서 당기는 힘 (mg 상당)"
          value={q}
          onChange={pick}
          options={{ 0: "0", "0.05": "0.05", 1: "1", "1.37447": "1.37447", 5: "5", 15: "15" }}
        />
        <Choice name="뒤 고리 시험 전압 (V)" value={u} onChange={set} options={{ 0: "0", "3.3": "3.3", 5: "5" }} />
        <Choice name="중심에서 힘의 위치 (mm)" value={x} onChange={tilt} options={{ "-4": "−4", 0: "0", 4: "+4" }} />
      </div>
      <Metrics
        items={[
          ["기계 영점에서 이동", z(r.x * 1000, 3), "nm"],
          ["보강판 기울기", z(r.angle, 2), "µrad"],
          ["기준보다 줄어든 용량", z(r.offset, 4), "fF"],
          ["정수 변화 예상", z(Math.round(r.offset * 1024), 0), "코드"],
          ["공칭 감도로 환산", z(r.apparent, 5), "mg 상당"],
          ["입력과 차이", z(r.apparent - r.force, 5), "mg 상당"],
        ]}
      />
      <p className={v.note} data-bad={+u > 0}>
        기준은 읽기 회로를 켜고 고리를 0 V로 둔 빈 상태입니다.{" "}
        {+u
          ? "고리까지 켰으므로 변화에 고리가 만든 힘이 섞입니다."
          : "막이 기울고 간격이 달라지므로 같은 감도로 단순히 나누면 작은 차이가 납니다."}
      </p>
      <div className="picks">
        <button
          onClick={() => {
            pick("0.05");
            set("0");
            tilt("0");
          }}
        >
          먼 신호
        </button>
        <button
          onClick={() => {
            pick("0");
            set("5");
            tilt("0");
          }}
        >
          뒤 고리만 켜기
        </button>
        <button
          onClick={() => {
            pick("1.37447");
            set("0");
            tilt("4");
          }}
        >
          가까운 힘이 한쪽에 몰리면
        </button>
      </div>
    </div>
  );
}

export function Noise() {
  const [m, set] = useState("4"),
    [budget, change] = useState(0.0132),
    [extra, add] = useState(0);
  const rows = plate.samples.map(([ms, rms, range]) => {
    const dt = (432 + 2 * ms + extra) / 1000;
    const sigma = (Math.sqrt(2) * rms) / 1000 / gain;
    const estimate = budget + 3 * sigma;
    const life = requirements(1.3744725882185294, 0.04957434129010534, geometry().ceiling, dt, estimate, 0.0001, 0.02);
    return { ms, rms, range, dt, sigma, estimate, ...life };
  });
  const r = rows[+m];
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>더 오래 읽을 때 줄어드는 잡음과 사라지는 전하</h3>
      <div className={c.controls}>
        <Choice
          name="변환 시간 (ms)"
          value={m}
          options={Object.fromEntries(rows.map((r, i) => [i, String(r.ms)]))}
          onChange={set}
        />
        <Range
          name="잡음 외의 차이 예산"
          min={0}
          max={0.05}
          step={0.0001}
          value={budget}
          onChange={change}
          unit="mg 상당"
        />
        <Range name="변환 외 추가 지연" min={0} max={500} step={10} value={extra} onChange={add} unit="ms" />
      </div>
      <Trace
        x={rows.map((r) => r.ms)}
        marker={+m}
        cursor={(i) => set(String(i))}
        label="변환 한 번"
        unit="ms"
        series={[{ name: "두 값 차이의 3σ와 추가 예산 (mg 상당)", values: rows.map((r) => r.estimate) }]}
      />
      <Metrics
        items={[
          ["단일 변환 RMS", r.rms, "aF"],
          ["차이의 표준편차", z(r.sigma, 5), "mg 상당"],
          ["시험용 오차 예산", z(r.estimate, 5), "mg 상당"],
          ["두 기록의 총 시간", z(1000 * r.dt, 1), "ms"],
          ["전하 시정수 목표", r.worst === null ? "불충분" : z(r.worst, 3) + " s"],
          ["데이터시트 전폭", r.range, "aF"],
        ]}
      />
      <Grid
        heads={["한 번 (ms)", "두 기록 (ms)", "오차 예산 (mg)", "필요한 시정수 (s)"]}
        rows={rows.map((k) => [k.ms, z(k.dt * 1000, 1), z(k.estimate, 4), k.worst === null ? "불충분" : z(k.worst, 2)])}
      />
      <p className={v.note}>
        회로만의 대표 잡음에서 출발한 설계 비교입니다. 3σ를 실제 상한으로 보장할 수 없습니다. 장착·배선·진동과 변환
        필터의 이력까지 측정한 뒤 아래 기록에 별도 한계를 넣습니다.
      </p>
    </div>
  );
}
