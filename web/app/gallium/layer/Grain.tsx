"use client";
import { useEffect, useRef, useState } from "react";
import data from "./grains.json";
import { Metrics, Choice, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import { display } from "./model";

const options = (list: number[]) => Object.fromEntries(list.map((x) => [x, x + " µm"]));

export default function Grain() {
  const [period, setPeriod] = useState("200"),
    [cap, setCap] = useState("12.5");
  const [depth, setDepth] = useState(15);
  const slice = data.sections.find((r) => r.period_um === +period && r.cover_um === +cap)!;
  const fine = data.rows.find((r) => r.period_um === +period && r.cover_um === +cap && r.n === 48);
  const canvas = useRef<HTMLCanvasElement>(null);
  const w = slice.field[0].length,
    h = slice.n;
  const mid = Math.floor(w / 2);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const step = 12;
    slice.field.forEach((row, i) =>
      row.forEach((v, j) => {
        const a = Math.sqrt(Math.abs(v) / 1000);
        const [r, g, b] = v < 0 ? [95, 192, 245] : [255, 151, 80];
        ctx.fillStyle = "rgb(" + [r, g, b].map((x) => Math.floor(15 + a * (x - 15))).join(",") + ")";
        ctx.fillRect(step * j, step * i, step, step);
      }),
    );
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 6, h * 6, (6 * w * 25) / slice.pitch_um, 6 * h - 1, 0, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = "#feefac";
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 12 * depth + 6);
    ctx.lineTo(12 * w, 12 * depth + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fff";
    ctx.fillRect(12 * mid + 2, 12 * depth + 2, 8, 8);
  }, [slice, depth, h, w, mid]);
  const mean = (fine ?? slice).mean_MV_m,
    approx = slice.analytic_MV_m;
  return (
    <div className={s.plot}>
      <h3>25 µm 입자의 중심을 지나는 단면</h3>
      <div className={s.panes}>
        <Choice
          name="전하 무늬"
          value={period}
          options={options([50, 100, 200, 500, 2000])}
          onChange={setPeriod}
        />
        <Choice name="FEP 덮개" value={cap} options={options([0, 12.5, 25, 100])} onChange={setCap} />
      </div>
      <div className={s.plate}>
        <canvas
          width={w * 12}
          height={h * 12}
          ref={canvas}
          style={{ width: "100%", display: "block", aspectRatio: slice.pitch_um + "/25" }}
          role="img"
          aria-label="구형 입자 안과 바깥의 수직 전기장 단면. 위가 금속 방향입니다."
        />
      </div>
      <p className={s.quiet}>
        흰 원 안이 입자입니다. 주황은 아래 방향, 파랑은 위 방향입니다. 각 장면의 최대 절댓값{" "}
        {display(slice.peak)} MV/m에 맞춰 색을 조정합니다. 다른 조건의 크기는 아래 숫자로 비교합니다.
      </p>
      <Range
        name="중심축에서 읽을 깊이"
        min={0}
        max={h - 1}
        value={depth}
        format={(v) => (((v + 0.5) * 25) / h).toFixed(1)}
        unit="µm"
        onChange={setDepth}
      />
      <p className={s.quiet}>
        위쪽에서부터 잰 깊이입니다. 점선 가운데의 흰 점에서 수직 성분은 약{" "}
        {display((slice.field[depth][mid] / 1000) * slice.peak)} MV/m입니다. 표시용 단면은 입자 지름을
        32등분하고, 색과 값은 최대 절댓값의 1/1,000 단위로 반올림했습니다. 입자와 수지 경계 칸은 두 물질에
        걸칩니다.
      </p>
      <Metrics
        items={[
          ["구 안 평균", display(mean, 4), "MV/m"],
          ["균일층 근사", display(approx, 4), "MV/m"],
          ["근사와 차이", ((mean / approx - 1) * 100).toFixed(2), "%"],
        ]}
      />
      <p className={s.quiet}>
        입자 평균은 경계에 걸치지 않는 수직 구간만 모았습니다.{" "}
        {fine
          ? "지름을 32등분에서 48등분으로 바꿨을 때 평균 변화는 " +
            (100 * Math.abs(1 - slice.mean_MV_m / fine.mean_MV_m)).toFixed(2) +
            "%입니다."
          : "이 주기는 지름을 32등분한 결과입니다."}{" "}
        틈은 500 µm로 고정했습니다.
      </p>
    </div>
  );
}
