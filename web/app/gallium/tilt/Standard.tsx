"use client";
import { useState } from "react";
import s from "../loupe/loupe.module.css";
import { Choice, Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Plot, Switch, f, warm, cool } from "./Chart";
import { labels, repeats, bands } from "./decode";
import ref from "./voltages.json";
import dose from "./dose.json";
import paths from "./paths.json";
const sizes = { "32": "32점", "256": "256점", "900": "900점", "2700": "2,700점" };
export function Equivalent() {
  const [height, distance] = useState(140),
    [idx, pick] = useState(4),
    [q, amplitude] = useState(100);
  const k = (2 * Math.PI * idx) / 1800;
  const v = ((idx === 0 ? height : Math.sinh(k * height) / k) * q * 0.001) / 8.8541878128;
  const mean = (height * q * 0.001) / 8.8541878128;
  const curve = Array.from({ length: 141 }, (_, h) => h);
  const levels = (n: number) => curve.map((h) => ((n === 0 ? h : Math.sinh(n * h) / n) * q * 0.001) / 8.8541878128);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>전하 한 무늬와 같은 효과를 내는 이상 평판</b>
        <span>연속 전압 분포</span>
      </div>
      <Switch
        name="교정할 주기"
        options={Object.fromEntries(bands.map((n) => [n, labels(n)]))}
        value={String(idx)}
        change={(v) => pick(Number(v))}
      />
      <div className={s.two}>
        <Range name="유리와 판 사이 거리" min={0} max={140} value={height} onChange={distance} unit="µm" />
        <Range
          name="교정 전하의 진폭"
          min={10}
          max={180}
          step={1}
          value={q}
          onChange={amplitude}
          format={(v) => f(v / 1000, 3)}
          unit="µC/m²"
        />
      </div>
      <Plot
        title="높이마다 걸어야 할 전압"
        unit="V"
        lines={[
          ["선택 주기", warm, levels(k)],
          ["공간 평균", cool, levels(0)],
        ]}
        domain={["0", "140 µm"]}
        index={height}
        digits={3}
      />
      <Metrics
        items={[
          ["필요한 진폭", f(v, 3), "V"],
          ["평균 입력이면", f(mean, 3), "V"],
          ["±2.5 V 범위", v > 2.5 ? "초과" : "이내"],
        ]}
      />
      <p className={s.note}>
        한 가지 사인파에 필요한 최대 전압입니다. 여러 무늬를 더하거나 실제 전극 사이에 빈틈이 있을 때는 각 줄 전압을
        다시 계산합니다.
      </p>
    </div>
  );
}
const which = { raw: "9줄 · 그대로", matched: "9줄 · 보정", twice: "18줄 · 보정" };
export function Standard() {
  const [m, pick] = useState<keyof typeof which>("twice"),
    [idx, t] = useState(111);
  const n = m === "twice" ? 18 : 9;
  const row = ref.script.filter((a) => a.cal === m)[idx];
  const data = Array.from({ length: n }, (_, i) => Number(row[("V" + i) as "V0"]));
  const table = ref.summary.filter((r) => r.key === m);
  const test = ref.results[m];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>0번 한 점을 자극하는 전극별 전압</b>
        <span>δ = 0.10 µC/m²</span>
      </div>
      <Switch name="교정 전극 방식" value={m} change={pick} options={which} />
      <Range
        name="교정 파형 시각"
        min={0}
        max={111}
        value={idx}
        onChange={t}
        format={(i) => f((i + 0.5) / 8, 4)}
        unit="ms"
      />
      <svg
        viewBox="0 0 648 273"
        className={s.plot}
        role="img"
        aria-label={"줄별 전압 V " + data.map((v) => f(v, 3)).join(", ")}
      >
        {[-2, -1, 0, 1, 2].map((v) => (
          <g key={v}>
            <text x={46} textAnchor="end" y={132 - 42 * v}>
              {v} V
            </text>
            <line stroke={v ? "#2c3640" : "#899ba6"} x1={52} y1={126 - 42 * v} x2={633} y2={126 - 42 * v} />
          </g>
        ))}
        {data.map((v, i) => {
          const x = 54 + (576 * (i + 0.5)) / n;
          return (
            <g key={i}>
              <rect
                x={x - 0.5 * (576 / n - 16)}
                y={126 - Math.max(0, v * 42)}
                width={576 / n - 16}
                height={Math.max(0.5, 42 * Math.abs(v))}
                fill={v >= 0 ? warm : cool}
              />
              <text x={x} textAnchor="middle" y={256}>
                {i}
              </text>
            </g>
          );
        })}
      </svg>
      <Metrics
        items={[
          ["판의 높이", f(10 * row.ms, 3), "µm"],
          ["전압 최대 절댓값", f(Math.max(...data.map(Math.abs)), 3), "V"],
          ["아홉 점 전하 오차", f(test.rmse, 3), "µC/m²"],
        ]}
      />
      <details>
        <summary>지금 걸리는 전압과 주기별 교정 오차</summary>
        <Grid heads={["전극 번호", "V"]} rows={data.map((x, i) => [i, f(x, 6)])} />
        <Grid
          heads={["주기", "A 이득", "B 이득", "두 경로 오차"]}
          rows={table.map((r) => [labels(r.mode), f(r.A, 4), f(r.B, 4), f(100 * r.error, 3) + "%"])}
        />
      </details>
      <p className={s.note}>
        막대 너비는 전극 폭의 비율을 보여 줍니다. 전하 오차는 선택한 방식으로 전체 시각을 교정한 뒤 보류해 둔 아홉 점에
        적용한 값입니다. 한 시각의 전압만으로 추정할 수 있는 값은 아닙니다.
      </p>
    </div>
  );
}
const tests = {
  truth: "아홉 점",
  six: "0.60 mm",
  fold: "0.30 mm",
  blank: "무전하",
  ions: "이온 두 배",
  faint: "약한 전하",
  mix: "세 주기",
};
export function Dose() {
  const [px, sensor] = useState("900"),
    [band, cut] = useState(4),
    [target, goal] = useState(10),
    [mist, offset] = useState("0");
  const data = dose.counts.filter((v) => v.pixels === +px && v.k <= band);
  const count = data.map((v) => repeats(v.isolated, target / 100));
  const total = count.reduce((a, b) => a + b, 0);
  const max = Math.max(...data.map((v) => repeats(v.initial, target / 100)));
  const entries = dose.results.filter((v) => v.pixels === +px && v.mismatch === Number(mist));
  return (
    <>
      <div className={s.lab}>
        <div className={s.head}>
          <b>양과 음을 짝지어 몇 번 찍을까</b>
          <span>촬영 횟수 계산</span>
        </div>
        <Switch name="교정용 한 폭의 감광점 수" value={px} change={sensor} options={sizes} />
        <div className={s.two}>
          <Range name="교정 상대 오차 목표" min={3} max={30} value={target} onChange={goal} unit="%" />
          <Range
            name="교정할 최고 차수"
            min={0}
            max={4}
            value={band}
            onChange={cut}
            format={(i) => (i ? labels(i) + " 이상" : "평균만")}
          />
        </div>
        <Grid
          heads={["무늬", "전하 진폭", "최대 전압", "필요한 쌍"]}
          rows={data.map((v, i) => [labels(v.k), f(v.dose, 3), f(dose.volts[v.k], 3) + " V", count[i]])}
        />
        <Metrics
          items={[
            ["한 점 교정", max.toLocaleString("ko-KR"), "쌍"],
            ["주기별 합계", total.toLocaleString("ko-KR"), "쌍"],
            ["동시 노출 횟수", (2 * total).toLocaleString("ko-KR"), "회"],
          ]}
        />
        <p className={s.note}>
          전하 진폭은 µC/m²입니다. 주기별 교정으로 노출에만 최소 {f(total * 0.016, 3)}초가 듭니다. 양·음 두 장이 한
          쌍이고 카메라 두 대는 동시에 찍습니다. 위치 복귀와 액정의 회복, 영점 확인은 별도입니다.{" "}
          {band < 4
            ? "제외한 무늬는 정확도를 평가한 범위에서 빠집니다."
            : "최단 주기가 전체 촬영의 " + f((count[4] / total) * 100, 1) + "%입니다."}
        </p>
      </div>
      <div className={s.lab}>
        <div className={s.head}>
          <b>실제 판독 오차의 모의 분포</b>
          <span>각각 4,096회</span>
        </div>
        <p className={s.note}>
          위에서 선택한 감광점 {Number(px).toLocaleString("ko-KR")}개를 교정에 사용합니다. 비교를 위해 이 표는 항상 상대
          오차 목표 10%, 다섯 무늬 전부, 검증 시료는 32점입니다.
        </p>
        <Switch
          name="교정 이후의 감도 차이"
          value={mist}
          change={offset}
          options={{ "0": "변화 없음", "0.05": "경로별 표준편차 5%" }}
        />
        <Grid
          heads={["시험", "중앙값", "95백분위", "최댓값의 95백분위"]}
          rows={entries.map((r) => [tests[r.key as keyof typeof tests], f(r.median, 3), f(r.p95, 3), f(r.max95, 3)])}
        />
        <p className={s.note}>
          단위는 µC/m²입니다. 처음 두 열은 각 시험에서 아홉 위치의 RMSE를, 마지막 열은 그중 가장 크게 틀린 한 곳의 절대
          오차를 모은 것입니다.
        </p>
      </div>
    </>
  );
}
export function Flat() {
  const [k, set] = useState("3");
  const d = paths.cases[("cal/" + k) as "cal/3"];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>한 장의 금속판을 20 µm에서 고정</b>
        <span>실제 전하 0</span>
      </div>
      <Choice
        name="위 금속판 전압"
        value={k}
        options={Object.fromEntries([-5, -3, -1, 0, 1, 3, 5].map((v) => [v, v + " V"]))}
        onChange={set}
      />
      <Metrics
        items={[
          ["평균 등가 전하", f((8.8541878128 * Number(k)) / 20, 3), "µC/m²"],
          ["A 밝기 차", f(d.a, 3), "%p"],
          ["B 밝기 차", f(d.b, 3), "%p"],
        ]}
      />
      <p className={s.note}>
        아래 빗살 전극은 ±2.5 V입니다. 위쪽은 시료를 향한 면 전체가 한 전위인 별도 금속판입니다. 높이와 시작 이력이 달라
        이동 교정의 계수로 바로 쓸 수 없습니다.
      </p>
    </div>
  );
}
