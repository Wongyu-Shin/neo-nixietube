"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Plot, Switch, f, cool, warm, purple } from "../tilt/Chart";
import data from "./electrical.json";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";

const categories: Record<string, string> = {
  default: "기준",
  step2: "바이어스 +0.2 fA",
  step10: "바이어스 +1 fA",
  dc20: "일정한 20 fA",
  dc200: "일정한 200 fA",
  limit: "일정한 2 pA",
  leaky: "누설 0.1 TΩ로 증가",
  misread: "누설 보정 누락",
  cHigh: "용량을 5% 높게 입력",
  rare: "전체 초당 6회",
  large: "±2.048 V 범위",
};
export function Integrator() {
  const [i, set] = useState(1),
    a = data.analog[i],
    n = 100;
  const time = Array.from({ length: n + 1 }, (_, j) => (j * 198.666666667) / n);
  const accumulated = time.map((t) => a.bias * t);
  const drift = time.map((t) => (a.drift * t * t) / (2 * time[n]));
  const ohms = a.r * 100;
  const voltage = time.map(
    (t) =>
      0.01 *
      (a.bias * ohms * -Math.expm1(-t / ohms) +
        (a.drift / time[n]) * ohms * (t - ohms * -Math.expm1(-t / ohms))),
  );
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <div className={s.head}>
        <b>일정한 누설과 느리게 변하는 누설</b>
        <span>회로 모의시험 11개</span>
      </div>
      <label>
        회로와 판독 조건
        <select value={i} onChange={(e) => set(+e.target.value)}>
          {data.analog.map((v, j) => (
            <option key={v.test} value={j}>
              {categories[v.test]}
            </option>
          ))}
        </select>
      </label>
      <div className={c.metrics}>
        <div>
          <span>최대 출력 절댓값</span>
          <b>{f(a.peak * 1000, 2)} mV</b>
        </div>
        <div>
          <span>변환 범위</span>
          <b>±{f(a.adc * 1000, 0)} mV</b>
        </div>
        <div>
          <span>기록당 최대 오차</span>
          <b>{a.error_fc === null ? "범위 초과" : f(a.error_fc, 2) + " fC"}</b>
        </div>
      </div>
      <div className={d.result} data-alert={a.error_fc === null || a.error_fc > 5} data-testid="amp-output">
        <strong>
          {a.low === null || a.high === null
            ? "포화된 기록이 있어 복원 중단"
            : "입력 밀도 1 → " + f(a.low, 5) + " ~ " + f(a.high, 5)}
        </strong>
        {a.clips
          ? "출력 일부가 잘리면 교정식에 쓸 원래 전압을 잃습니다."
          : a.error_fc! > 5
            ? "평균값이 맞아 보여도 개별 기록은 ±5 fC를 벗어납니다."
            : "이 계산에서 측정당 ±5 fC 안에 듭니다. 배선 움직임과 실제 부품 잡음은 별도로 측정해야 합니다."}
      </div>
      <Plot
        x={time}
        title="금속을 움직이지 않을 때 바이어스 전류만으로 생기는 첫 전극 출력의 반전값"
        lines={[["바이어스만 있을 때의 −출력", warm, voltage]]}
        unit="mV"
        domain={["0초", "198.67초"]}
        digits={2}
      />
      <p className={s.note}>
        위 표의 최대 출력은 모의 금속까지 포함한 값입니다. 그래프는 원인을 분리하기 위해 금속이 없는 이상적인
        적분 회로에 바이어스만 넣었습니다. 피드백 용량 100 pF와 저항 {a.r} TΩ의 곱은 {ohms}초입니다.
      </p>
      <Plot
        title="전류를 적분한 전하"
        x={time}
        lines={[
          ["일정한 부분", cool, accumulated],
          ["느리게 늘어난 부분", purple, drift],
        ]}
        unit="fC"
        domain={["0초", "198.67초"]}
      />
      <div className={s.note}>
        A 전극에서 마지막까지 일정하게 쌓인 양은 {f(accumulated[n], 1)} fC, 전류가 일정한 속도로 변해 더해진
        양은 {f(drift[n], 2)} fC입니다. 기록에서 직선을 빼면 첫 항은 사라지고 두 번째 항의 휨은 남습니다.
      </div>
    </div>
  );
}

const money = (v: number) => Math.round(v).toLocaleString("ko-KR") + "원";
export function Package() {
  const [repeat, change] = useState(3),
    [x, loss] = useState(30),
    [batch, select] = useState<"slow" | "both">("both");
  const [seed, reshuffle] = useState(41);
  const rows = order(repeat, batch === "both", seed);
  const drops = rows.filter((o) => o[1] === "metal");
  const grams = drops.reduce((v, o) => v + (Number(o[3]) * 6.25) / 1000, 0) / (1 - x / 100);
  const buy = Math.ceil(grams / 5) * 213658;
  const download = () => {
    const a = document.createElement("a");
    a.download = "peel-plan-" + seed + ".csv";
    const header =
      "run,block,kind,grip_mm,volume_uL,speed_um_s,lot,glass_um,bond_um,temperature_C,humidity_pct,movie_front,movie_side,contact_video,force_file,adc_file,saturation,reattach,residue,reason";
    const lines = rows.map((r, i) => [i + 1, ...r, ...Array(14).fill("")].join(","));
    a.href = URL.createObjectURL(
      new Blob([[header, ...lines].join("\n") + "\n"], { type: "text/csv;charset=utf-8" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  };
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <div className={s.head}>
        <b>실험실 의뢰량 추정</b>
        <span>한 번마다 새 시편</span>
      </div>
      <Switch
        name="시험할 속도"
        value={batch}
        options={{ slow: "3 µm/s만", both: "3과 30 µm/s" }}
        change={select}
      />
      <label>
        조건별 독립 반복 수 · {repeat}회
        <input
          type="range"
          aria-label="독립 반복 수"
          step={1}
          min={1}
          max={20}
          value={repeat}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <label>
        분배·회수 중 쓰지 못하는 비율 가정 · {x}%
        <input
          type="range"
          aria-label="재료 손실률"
          step={5}
          min={0}
          max={70}
          value={x}
          onChange={(e) => loss(+e.target.value)}
        />
      </label>
      <div className={c.metrics}>
        <div>
          <span>합금 / 대조 기록</span>
          <b>
            {drops.length} / {rows.length - drops.length}개
          </b>
        </div>
        <div>
          <span>필요한 합금</span>
          <b>{f(grams, 3)} g</b>
        </div>
        <div>
          <span>5 g 포장만 살 때</span>
          <b>{money(buy)}</b>
        </div>
      </div>
      <div className={d.result} data-alert>
        <strong>이미 보유한 기관의 재료 비례액 {money((grams * 213658) / 5)}</strong>5 g 제품의 세전 가격을
        비례 배분한 값입니다. 새로 구입하면 첫 포장만으로도 가정 예산 5만 원을 넘습니다. 시편 처리, 인건비와
        계측 비용은 견적이 필요합니다.
      </div>
      <details className={c.expand}>
        <summary>첫 묶음에 배정된 시편 순서 · 순서 번호 {seed}</summary>
        <Grid
          heads={["구분", "고정부 지름", "부피", "인장 속도"]}
          rows={rows
            .filter((r) => r[0] === 1)
            .map((r) =>
              r[1] === "metal"
                ? ["합금", r[2] + " mm", r[3] + " µL", r[4] + " µm/s"]
                : [r[1] === "empty" ? "빈 장치" : "금속 모형", "—", "—", "—"],
            )}
        />
        <button type="button" className="btn" onClick={() => reshuffle(seed + 1)}>
          배정 순서 바꾸기
        </button>
      </details>
      <button type="button" className="btn" onClick={download}>
        의뢰 순서와 기록지 CSV 저장
      </button>
      <p className={s.note}>
        예비 비교용 배정표입니다. 각 묶음의 처음과 끝에 빈 장치와 접촉하지 않는 고체 모형을 둡니다. 중간의
        합금 조건만 순서를 섞습니다. 전기 교정과 세척 기록은 따로 보관합니다.
      </p>
    </div>
  );
}

function order(blocks: number, second: boolean, seed: number) {
  const rows: (number | string)[][] = [];
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 1; i <= blocks; i++) {
    const plan: (number | string)[][] = [];
    for (const grip of [1, 2.5])
      for (const volume of [2.5, 5.6])
        for (const rate of second ? [3, 30] : [3]) plan.push([i, "metal", grip, volume, rate]);
    for (let k = plan.length - 1; k > 0; k--) {
      const j = Math.floor(random() * (k + 1));
      const tmp = plan[k];
      plan[k] = plan[j];
      plan[j] = tmp;
    }
    const init = [i, "empty", "", "", ""],
      end = [i, "dummy", "", "", ""];
    rows.push(init, end, ...plan, end, init);
  }
  return rows;
}
