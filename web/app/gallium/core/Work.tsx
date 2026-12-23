"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Plot, Switch, warm, cool, f } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";
import { work, type Setup } from "./budget";
import { surfaces, type Kind } from "./charge";
import energy from "./energy.json";
const choices = [
  [1, "단위 밀도"],
  [30, "끝에서 부족"],
  [40.2, "수은 · 평판 유리"],
  [133.24, "갈린스탄 · FEP"],
] as const;
const micro = (p: number) => f(p * 1e-6, Math.abs(p) < 1e5 ? 5 : 3);
export function Work() {
  const [kind, pick] = useState<Kind>("soda"),
    [setup, select] = useState<Setup>("nominal");
  const [sigma, change] = useState(30),
    [slope, tilt] = useState<number | null>(null),
    [loss, take] = useState(0),
    [step, stepSize] = useState(5);
  const data = energy[kind][setup],
    angle = slope ?? data.angle;
  const a = work(kind, setup, sigma, angle, step, loss / 100);
  const yes = a.lower > a.gravity,
    short = a.initial > 0.000001,
    late = a.speed > 0.000001;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>방울 0.22 g이 60 mm를 내려가는 동안</b>
        <span>처음에 중성 · 누설 없음</span>
      </div>
      <Switch
        name="중력과 접촉면"
        value={kind}
        options={surfaces}
        change={(k) => {
          pick(k);
          tilt(null);
        }}
      />
      <Switch
        name="에너지 계산에 쓸 구조"
        value={setup}
        options={{ nominal: "가운데 선", empty: "빈 관" }}
        change={select}
      />
      <div className="picks" role="group" aria-label="비교용 밀도">
        {choices.map(([v, name]) => (
          <button key={v} onClick={() => change(v)} aria-pressed={sigma === v}>
            {name} · {v}
          </button>
        ))}
      </div>
      <Range
        name="끝까지 유지할 밀도 크기"
        min={0}
        max={150}
        step={0.01}
        unit="µC/m²"
        value={sigma}
        onChange={change}
      />
      <Plot
        title="가로축은 지나간 거리(mm)"
        lines={[
          ["쓸 수 있는 중력", cool, a.supply.map((x) => x / 1e6)],
          ["전기장", warm, a.field.map((x) => x / 1e6)],
        ]}
        unit="µJ"
        digits={2}
        band={[a.span.start + 30, a.span.end + 30]}
      />
      <Metrics
        items={[
          ["쓸 수 있는 일", micro(a.gravity), "µJ"],
          ["계산한 전기장", micro(a.total), "µJ"],
          ["격자와 별개인 하한", micro(a.lower), "µJ"],
        ]}
      />
      <div className={s.two}>
        <Range
          name="기울기"
          value={Math.round(angle * 100) / 100}
          min={0}
          max={90}
          step={0.01}
          unit="°"
          onChange={tilt}
        />
        <Range name="다른 곳에 쓰는 비율" value={loss} min={0} max={100} unit="%" onChange={take} />
      </div>
      <div className="picks">
        <button
          onClick={() => {
            tilt(null);
            take(0);
          }}
        >
          처음 각도 {f(data.angle)}° · 손실 0%
        </button>
      </div>
      <p className={s.note}>
        각도를 바꾸면 중력이 하는 일만 바뀝니다. 접촉 모양은 각 표면의 기존 계산값으로 고정합니다. 마찰 등으로
        소모되는 몫은 거리에 비례한다고 가정합니다.
      </p>
      <div className="picks" aria-label="비교 거리" role="group">
        {data.intervals.map((r) => (
          <button key={r.step} aria-pressed={r.step === step} onClick={() => stepSize(r.step)}>
            {r.step} mm
          </button>
        ))}
      </div>
      <p>
        선택한 거리에서 전기장 에너지가 가장 크게 늘어나는 곳은{" "}
        <b>
          {a.span.start + 30}~{a.span.end + 30} mm
        </b>
        입니다. 이 구간에서 중력이 {micro(a.local)} µJ를 공급하고 전기장이 {micro(a.part)} µJ를 더 저장합니다.
      </p>
      <Metrics
        items={[
          ["구간 임계 밀도", f(a.limit), "µC/m²"],
          ["구간 진입 속도 환산", f(a.speed, 1), "mm/s"],
          ["첫 속도 환산", f(a.initial, 1), "mm/s"],
        ]}
      />
      <output className={css.result} data-alert={yes || short || late}>
        <strong>
          {yes
            ? "보수적인 하한도 공급량을 넘습니다"
            : short
              ? "출발부터 따지면 에너지가 부족한 지점이 있습니다"
              : late
                ? "이 구간에서는 앞서 모은 에너지가 필요합니다"
                : "검사한 구간에서 에너지 부족이 드러나지 않았습니다"}
        </strong>
        {yes
          ? "처음에 정지한 방울과 중력만으로 이 분포를 끝까지 유지할 수 없습니다."
          : short
            ? "주어진 전하가 그대로 유지된다면 초기에 더 많은 에너지가 필요합니다."
            : late
              ? "속도를 유지한 채 천천히만 간다는 가정이 맞지 않을 수 있습니다."
              : "다른 손실이나 전하 생성률 때문에 멈출 수 있습니다."}{" "}
        속도는 부족한 에너지를 전부 방울이 앞으로 움직이는 운동에너지로 공급할 때의 값입니다.
      </output>
    </div>
  );
}
