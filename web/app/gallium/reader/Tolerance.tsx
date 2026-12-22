"use client";

import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import dist from "../reader-distance.json";
import audit from "../reader-audit.json";

const f = (v: number, n = 3) => v.toFixed(n);
const opts = { "6": "5 mm", "3": "2 mm", "2": "1 mm", "1.4": "0.4 mm" };
const min = (a: number, b: number) => Math.min(a, b);
const modes = {
  three: "세 판 · 세 위치",
  all: "세 판 · 다섯 위치",
  two: "바깥 판만 · 세 위치",
  shift: "상대 판 위치 3가지",
};
const view: Record<string, string> = {
  "span0.4": "너비 0.4 mm 평균",
  "span0.8": "너비 0.8 mm 평균",
  "span1.6": "너비 1.6 mm 평균",
  "at-0.2": "0.2 mm 일찍 판독",
  "at0.2": "0.2 mm 늦게 판독",
  "-0.1": "틈 0.1 mm 감소",
  "0.1": "틈 0.1 mm 증가",
  "-refined": "0.125 mm 격자",
  "-expanded": "바깥 경계 확대",
};

export function Tolerance() {
  const [depth, setDepth] = useState(2),
    [charge, adjust] = useState(90),
    [e, limit] = useState(0.1);
  const [mode, choose] = useState("three"),
    [speed, rate] = useState(20);
  const d = dist.summary.find((r) => r.depth === depth && r.mode === mode)!;
  const factor = charge / 90;
  const q = dist.records.find((r) => r.depth === depth && r.e === 0.1)!;
  // The quoted base spec is shown only for ONE correctly zeroed reading.
  const peak =
    Math.max(
      ...q.observed
        .filter((v, x) => mode === "all" || x % 2 === 0)
        .flatMap((r) => r.filter((v, i) => mode !== "two" || i !== 1).map(Math.abs)),
    ) * factor;
  const theory = 0.004 * peak + 0.05;
  const threshold = d.reference.critical_pC * factor;
  const minimum = d.worst.critical_pC * factor;
  const chart = dist.summary.filter((r) => r.mode === mode);
  const top = Math.max(0.03, e, ...chart.map((r) => r.reference.critical_pC * factor)) * 1.07;
  const x = (v: number) => 122 + (v * 417) / top;
  return (
    <>
      <div className={s.plot}>
        <h3>어느 거리부터 원인을 가려낼 수 있나</h3>
        <div className={s.panes}>
          <Choice
            name="유리 밑 공기층"
            options={opts}
            value={String(depth)}
            onChange={(v) => setDepth(Number(v))}
          />
          <Choice name="비교할 채널과 위치" options={modes} value={mode} onChange={choose} />
          <Range
            name="첫 구역에 남긴 양의 기준"
            min={1}
            max={130}
            value={charge}
            onChange={adjust}
            unit="pC"
          />
          <Range
            name="판별 총오차 한도"
            min={0.001}
            max={0.4}
            step={0.001}
            value={e}
            onChange={limit}
            unit="pC"
            format={(v) => v.toFixed(3)}
          />
        </div>
        <div className={s.legend}>
          <span>
            <i style={{ background: "#ff975a" }} />
            기준 시간과 접촉 저항
          </span>
          <span>
            <i style={{ background: "#9cdbec" }} />
            33개 중 가장 어려운 경우
          </span>
          <span>세로선은 입력한 오차</span>
        </div>
        <svg viewBox="0 0 650 285" aria-label="거리 네 가지에서 두 가설이 겹치기 시작하는 오차" role="img">
          {chart.map((r, j) => {
            const y = 47 + j * 55,
              wide = r.reference.critical_pC * factor,
              slim = r.worst.critical_pC * factor;
            return (
              <g key={r.grid}>
                {r.depth === depth && <rect x="2" y={y - 22} width={646} height="53" rx="6" fill="#232931" />}
                <text x={100} y={y + 7} fontSize="22" textAnchor="end">
                  {opts[String(r.depth) as keyof typeof opts]}
                </text>
                <rect x={122} y={y - 9} width={x(wide) - 122} height="13" fill="#ff975a" />
                <rect x={122} y={y + 7} width={x(slim) - 122} height="9" fill="#9cdbec" />
                <text x={629} textAnchor="end" y={y + 8} fontSize={22}>
                  {f(wide, 4)}
                </text>
              </g>
            );
          })}
          <path stroke="#eee" strokeWidth={2} d={"M" + x(e) + " 20V240"} />
          <text x={min(550, Math.max(80, x(e)))} y="270" textAnchor="middle" fontSize={22}>
            ±{f(e)} pC
          </text>
        </svg>
        <Metrics
          items={[
            ["기준 한계", f(threshold, 4), "pC"],
            ["최소 한계", f(minimum, 4), "pC"],
            ["기준에서 남은 여유", f(threshold - e, 4), "pC"],
          ]}
        />
        <p className={e < minimum ? s.status : s.warn}>
          {e < minimum
            ? "33가지 기준 조건 모두에서 두 가설이 분리됩니다."
            : e < threshold
              ? "기준에서는 구분되지만 적어도 한 조건에서 겹칩니다."
              : "기준에서도 두 가설이 같은 기록을 만들 수 있습니다."}{" "}
          전하를 바꾸면 작은 비율 쪽의 초기 전하 허용 폭도 같은 배수로 조정합니다.
        </p>
        <p className={s.quiet}>
          밀도비 10%, 출발 전 전하 {f(8 * factor, 2)} pC일 때 선택한 채널의 최대 절댓값은 {f(peak, 2)}{" "}
          pC입니다. 제대로 영점을 잡은 단일 판독의 기본 사양만 적용해도 아래 기종의 오차 항은 약 ±
          {f(theory, 4)} pC입니다. 위의 오차 한도는 측정자가 아는 전체 오차를 입력하는 칸입니다. 기기 사양으로
          자동 대체하지 않습니다.
        </p>
      </div>
      <div className={s.plot}>
        <h3>움직임과 조립 오차도 넣어 보면</h3>
        <p>
          아래는 바로 위에서 고른 공기층 {f(depth - 1, 1)} mm에 대응합니다. 비교를 위해 M 90 pC, H 9 pC, D 8
          pC, 3판, 세 위치, 변화량당 ±0.10 pC로 다시 고정합니다. 각 행의 변화는 한 가지씩만 넣었습니다.
        </p>
        <Range name="기록된 이동 속도" min={1} max={80} value={speed} unit="mm/s" onChange={rate} />
        <p className={s.quiet}>
          0.2 mm는 {f(200 / speed, 2)} ms입니다. 속도 조절은 거리와 시간을 환산합니다. 같은 전기적 조건을
          유지하려면 면저항이 {f(20 / speed, 3)} × 10¹⁴ Ω/□로 바뀌어야 합니다. 한 시편의 속도만 바꾼 예측은
          아닙니다.
        </p>
        <Grid
          heads={["바꾼 조건", "신호 변화 pC", "최소 오차 pC", "10%를 포함하나"]}
          rows={audit
            .filter((r) => r.depth_mm === depth)
            .map((r) => [
              view[r.case] +
                (r.case.startsWith("span")
                  ? " (" + f((Number(r.case.slice(4)) * 1000) / speed, 1) + " ms)"
                  : ""),
              f(r.peak_pC, 4),
              f(r.min_error_pC, 4),
              !r.count ? "해당 없음" : r.has_truth ? "포함" : "잘못된 구간",
            ])}
        />
        <p className={s.quiet}>
          신호 변화는 원래 조건과 비교한 아홉 값 중 가장 큰 차이입니다. 최소 오차는 바뀐 신호를 원래 모형으로
          설명하기 위해 필요한 가장 작은 오차입니다. 이 값이 0.10 pC를 넘으면 맞는 조건이 없습니다. 타이밍과
          간격 오차가 동시에 생기면 다시 검증해야 합니다.
        </p>
      </div>
    </>
  );
}

import { nominal, infer, delayed, depths, type Mode, type Depth } from "./model";
export function Counterexample() {
  const [depth, select] = useState<Depth>("moving");
  const [sample, show] = useState("at0.2");
  const [mode, set] = useState<Mode>("three");
  const [err, deviate] = useState(0.1);
  const test = audit.find((r) => r.depth_mm === depths[depth] && r.case === sample)!;
  const data = delayed(depth, sample);
  const result = infer(data, err, { ...nominal, depth, mode });
  const valid = result.ranges.some(([l, r]) => l <= 0.1 && r >= 0.1);
  return (
    <div className={s.plot}>
      <h3>틀린 답이 정밀해 보이는 순간</h3>
      <p>
        숨겨 둔 값은 10%입니다. 계산기는 아래 조건이 바뀌었다는 사실을 모릅니다. 틈을 5 mm로 두고 0.2 mm 늦게
        읽은 뒤 사용하는 위치를 늘려 보세요.
      </p>
      <div className={s.panes}>
        <Choice
          name="기준 공기층"
          value={depth}
          options={{ moving: "5 mm", medium: "2 mm", near: "1 mm", thin: "0.4 mm" }}
          onChange={(v) => select(v as Depth)}
        />
        <Choice name="오차의 원인" options={view} value={sample} onChange={show} />
        <Choice
          name="검증 위치"
          options={{ three: "0, 2, 4 mm", all: "다섯 위치", fit: "0, 2 mm" }}
          value={mode}
          onChange={(v) => set(v as Mode)}
        />
        <Range
          name="허용할 오차"
          min={0.001}
          max={0.35}
          step={0.001}
          unit="pC"
          value={err}
          format={(v) => v.toFixed(3)}
          onChange={deviate}
        />
      </div>
      <p role="status" className={valid ? s.status : s.warn}>
        {!result.fits.length
          ? "조건 불일치. 원래 모형으로는 기록을 설명할 수 없습니다."
          : valid
            ? "계산 범위가 10%를 포함합니다."
            : "오판. 신호는 설명되지만 10%는 모든 구간에서 빠졌습니다."}
      </p>
      {result.fits.length > 0 && (
        <p>
          가능한 구간 {result.ranges.map(([a, b]) => f(a * 100, 2) + "~" + f(b * 100, 2) + "%").join(" / ")}
        </p>
      )}
      <Grid
        heads={["최소 오차 pC", "세 위치", "1 mm 추가", "3 mm 추가", "둘 다 추가"]}
        rows={[
          [
            "동시 판독",
            f(test.min_error_pC, 4),
            f(test.with1_pC, 4),
            f(test.with3_pC, 4),
            f(test.with13_pC, 4),
          ],
        ]}
      />
      <details>
        <summary>해당 시험의 다섯 위치를 모두 보기</summary>
        <Grid
          heads={["지점", "A (pC)", "B (pC)", "C (pC)"]}
          rows={data.map((r, j) => [j + " mm", ...r.map((v) => f(v, 5))])}
        />
      </details>
    </div>
  );
}
