"use client";
import { useState } from "react";
import data from "./mechanics.json";
import sheet from "./evidence.json";
import { Grid } from "../../lab/ui";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";
import { Plot, Switch, f, cool, warm, purple } from "../tilt/Chart";
import { Cross, movies, trace, type Movie } from "./Gallery";
import { profile } from "./solid";

export function Equilibrium() {
  const [movie, setM] = useState<Movie>("2"),
    [index, setI] = useState(5),
    [gamma, setG] = useState(0.624);
  const seq = data.filter((z) => z.movie === Number(movie)),
    row = seq[index],
    model = row.model;
  const p = profile(trace(movie, row.i), false);
  p.x = p.x.map(() => 0);
  const q = model ? { r: model.r, z: model.z, b: model.r, x: model.r.map(() => 0) } : undefined;
  const modes = row.weight.map((v, i) => v + gamma * row.surface[i]);
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <Switch
        name="평형을 검사할 영상"
        value={movie}
        options={movies}
        change={(m) => {
          setM(m);
          setI(0);
        }}
      />
      <div className={c.actions}>
        {seq.map((x, i) => (
          <button key={x.i} aria-pressed={i === index} onClick={() => setI(i)}>
            {x.i}번
          </button>
        ))}
      </div>
      <Cross p={p} other={q} compare scale={Math.min(116, 250 / p.z[p.z.length - 1])} />
      <div className={s.note}>
        한 축에 정렬한 측정 반지름은 청록색입니다.{" "}
        {model
          ? "주황 점선은 0.624 N/m에서 계산한 액체의 평형입니다."
          : "세 가지 초기 모양에서 높이별 반지름을 하나씩 비교할 수 있는 평형을 찾지 못했습니다."}
      </div>
      {model && (
        <div className={c.metrics}>
          <div>
            <span>반지름 RMS 차이</span>
            <b>{f(model.rms, 1)} µm</b>
          </div>
          <div>
            <span>가장 큰 차이</span>
            <b>{f(model.peak, 1)} µm</b>
          </div>
          <div>
            <span>모형의 윗면 힘</span>
            <b>{f(model.load, 2)} mN</b>
          </div>
        </div>
      )}
      <details className={c.expand}>
        <summary>관찰된 윤곽 자체가 힘의 균형을 이루는지 시험</summary>
        <label>
          균일하다고 놓은 표면장력 {f(gamma, 3)} N/m
          <input
            type="range"
            aria-label="표면장력 가정"
            value={gamma}
            min={0.3}
            max={0.8}
            step={0.001}
            onChange={(e) => setG(+e.target.value)}
          />
        </label>
        <Grid
          heads={["높이 방향 반파 수", "남은 일반화 힘"]}
          rows={modes.map((v, j) => [j + 1, f(v, 3) + " mN"])}
        />
        <div className={d.result}>
          <strong>네 성분의 제곱합 제곱근 {f(Math.hypot(...modes), 3)} mN</strong>0.3~0.8 N/m 범위에서 이 값을
          가장 작게 해도 {f(row.bounded, 3)} mN이 남습니다. 이 조절은 위의 고정된 점선과 별개로 측정 윤곽을
          검사합니다.
        </div>
      </details>
    </div>
  );
}

export function Bending() {
  const [name, setName] = useState("glass"),
    [deg, setD] = useState(40);
  const { rows, scale } = sheet.angle;
  const factors = (a: number) => {
    const t = (a * Math.PI) / 180;
    return Math.sqrt((1 + Math.cos(t)) / (1 - Math.sin(t)));
  };
  const keep = rows.filter((v) => v.material === name);
  const coeff = keep[0].held_nm / keep[0].factor;
  const x = Array.from({ length: 61 }, (_, i) => i);
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <label>
        예측할 때 제외한 재료
        <select value={name} onChange={(e) => setName(e.target.value)}>
          {[
            ["glass", "유리"],
            ["pmma", "아크릴"],
            ["SiO2", "이산화규소"],
            ["PVC", "폴리염화비닐"],
            ["PTFE", "폴리테트라플루오로에틸렌"],
          ].map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <Plot
        x={x}
        index={deg}
        unit="nm"
        title="파단 전 곡면의 반경을 가정한 모델"
        domain={["0°", "60°"]}
        lines={[
          ["모든 재료", cool, x.map((v) => scale * factors(v))],
          ["한 재료 제외", purple, x.map((v) => coeff * factors(v))],
          ["논문의 추정 기준", warm, x.map(() => 60)],
        ]}
      />
      <label>
        접촉선 부근 각도 · {deg}°
        <input
          type="range"
          aria-label="굽힘 각도"
          min={0}
          max={60}
          value={deg}
          onChange={(e) => setD(+e.target.value)}
        />
      </label>
      <div className={d.result} data-alert={deg < 35}>
        <strong>남은 네 재료의 식으로 {f(coeff * factors(deg), 1)} nm</strong>
        {deg < 35
          ? "수치표에서 곡면이 측정된 각도 밖입니다. 파단 시점으로 해석하지 않습니다."
          : "같은 재료에서 얻은 반경을 학습에서 모두 빼고 예측했습니다."}
      </div>
      <Grid
        heads={["각도", "측정 평균 ± 표준편차", "각도식", "직선 예측"]}
        rows={keep.map((r) => [
          r.angle + "°",
          f(r.radius, 1) + " ± " + f(r.sample_sd, 1) + " nm",
          f(r.held_nm, 1) + " nm",
          f(r.linear_nm, 1) + " nm",
        ])}
      />
    </div>
  );
}
