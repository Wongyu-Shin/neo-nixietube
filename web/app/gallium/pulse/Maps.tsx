"use client";
import { useEffect, useRef, useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, f, pct } from "../charts";
import { fields, pulseHeat } from "./model";
import { tint } from "../facing/model";
import light from "../pulse-light.json";

const modes = {
  potential: "방울을 기준으로 한 전위",
  diff: "기체 전하가 만든 전위 변화",
  projected: "깊이 방향으로 더한 순전하",
};
type Name = keyof typeof modes;
function Patch({ mode, index }: { mode: Name; index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const full = mode === "potential" ? 440 : mode === "diff" ? 3 : 15;
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const src = pulseHeat(mode, index),
      W = 1320,
      H = 360,
      v = g.createImageData(W, H);
    for (let y = 0; y < H; ++y)
      for (let x = 0; x < W; ++x) {
        const u = Math.min(108.999999, Math.max(0, (x + 0.5) / 12 - 0.5)),
          j = 30 - (y + 0.5) / 12,
          i0 = Math.floor(u),
          j0 = Math.floor(j),
          a = u - i0,
          b = j - j0;
        const val =
          (src[j0][i0] * (1 - a) + src[j0][i0 + 1] * a) * (1 - b) +
          (src[j0 + 1][i0] * (1 - a) + src[j0 + 1][i0 + 1] * a) * b;
        const rgb = tint(val, full);
        const k = 4 * (y * W + x);
        v.data[k] = rgb[0];
        v.data[k + 1] = rgb[1];
        v.data[k + 2] = rgb[2];
        v.data[k + 3] = 255;
      }
    g.putImageData(v, 0, 0);
    g.lineWidth = 3;
    g.strokeStyle = "#e5f2fc";
    g.beginPath();
    g.moveTo(1100, 317);
    g.lineTo(1220, 317);
    g.stroke();
    g.fillStyle = "#dae3ea";
    g.font = "23px system-ui";
    g.fillText("2 mm", 1126, 298);
    g.fillText(fields[index].us + " µs", 28, 40);
    g.fillStyle = "#56cafa";
    g.fillRect(204, 352, 240, 8);
  }, [mode, index, full]);
  return (
    <>
      <canvas
        className={css.slice}
        role="img"
        aria-label={modes[mode] + "의 세로 단면"}
        width={1320}
        height={360}
        ref={ref}
      />
      <div className={css.scale}>
        <span>−{full}</span>
        <i style={{ background: "linear-gradient(90deg,#48baeb,#152028)" }} />
        <span>0</span>
        <i style={{ background: "linear-gradient(90deg,#152028,#fe9c52)" }} />
        <span>
          +{full} {mode === "projected" ? "fC" : "V"}
        </span>
      </div>
    </>
  );
}
export function Maps() {
  const [i, set] = useState(6),
    [mode, choose] = useState<Name>("diff"),
    z = fields[i];
  const prev = light[i - 1];
  return (
    <div className={s.plot}>
      <h3>기체 안의 전하를 잠시 빼 보면</h3>
      <Choice name="표시할 물리량" options={modes} value={mode} onChange={(v) => choose(v as Name)} />
      <Patch mode={mode} index={i} />
      <Range
        name="단면을 볼 때"
        value={i}
        onChange={set}
        min={0}
        max={16}
        format={(a) => String(fields[a].us)}
        unit="µs"
      />
      <p className={s.quiet}>
        가로 22 mm, 높이 6 mm입니다. 파란 선은 처음 대전된 바닥입니다.{" "}
        {mode === "diff"
          ? "바닥과 방울에 남은 전하는 그대로 두고, 기체 전하를 넣고 뺀 두 전위를 각각 방울 기준으로 비교했습니다."
          : mode === "projected"
            ? "각 칸은 가로와 높이 0.2 mm, 두께는 전체 공간입니다. 1 fC는 0.001 pC입니다. 색은 ±15 fC에서 포화됩니다."
            : "방울과 전위가 같은 곳이 어둡습니다. 판의 중앙 양옆 0.1 mm 두 단면의 평균입니다."}
      </p>
      <Metrics
        items={[
          ["전위 폭", f(z.volts, 2), "V"],
          ["기체 전하 제거 후", f(z.alone, 2), "V"],
          ["공간 최대 국소 차이", f(z.maximum, 3), "V"],
          ["기체 순전하", f(z.gas, 4), "pC"],
        ]}
      />
      <Trace
        x={fields.map((v) => v.us)}
        series={[
          { name: "바닥 전하 감소량 · pC", values: fields.map((d) => 95 + d.net) },
          { name: "기체 순전하 · pC", values: fields.map((d) => d.gas) },
        ]}
        label="시각별 전하"
        marker={i}
        cursor={set}
        unit="µs"
      />
      <Trace
        x={Array.from({ length: 110 }, (_, j) => +(j / 5 - 9.9).toFixed(1))}
        series={[
          { name: "처음", values: fields[0].trail },
          { name: "선택한 시각", values: z.trail },
        ]}
        label="가로 위치별 바닥 전하 · pC / 0.2 mm"
        unit="mm"
        baseline={0}
      />
      <p className={s.status}>
        처음 대비 바닥 순전하 크기는 {pct(Math.abs(z.net) / 95, 2)}입니다.{" "}
        {prev
          ? `앞선 20 µs 구간에서 직접 들뜸으로 계산한 평균 광속은 ${f(prev.micro_lm, 4)} µlm입니다.`
          : "첫 구간이 시작되기 전입니다."}{" "}
        3차원 장면에서는 같은 시간 동안의 들뜸 위치를 볼 수 있습니다.
      </p>
    </div>
  );
}
