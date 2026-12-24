"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Plot, Switch, f, cool, warm, purple } from "../tilt/Chart";
import fold from "./fold.json";
import s from "./shell.module.css";
export default function Pull() {
  const [scope, zoom] = useState<"all" | "tip">("tip"),
    [at, step] = useState(25);
  const data = fold.curves,
    start = scope === "all" ? 0 : data.findIndex((r) => r.nominal === 38),
    list = data.slice(start),
    x = list.map((r) => r.nominal);
  const r = data[at],
    i = at - start;
  const low = r.e <= 0;
  const domain: [string, string] = [scope === "tip" ? "38 µm" : "0 µm", "43 µm"];
  return (
    <div className={s.card} data-shell="pull">
      <div className={s.top}>
        <span>고정한 중심 · 300 µm 유리</span>
        <span>{low ? "불안정" : "대칭 변형에 복원력 있음"}</span>
      </div>
      <div className={s.panel}>
        <Switch
          value={scope}
          change={(v) => {
            if (v === "tip")
              step(
                Math.max(
                  at,
                  data.findIndex((r) => r.nominal === 38),
                ),
              );
            zoom(v);
          }}
          options={{ all: "전 구간", tip: "끝 5 µm 확대" }}
          name="한계 근처 확대"
        />
        <Plot
          title="아랫면이 더 늘어난 모양을 유지하는 데 필요한 전하"
          lines={[["금속 전하", warm, list.map((t) => t.q)]]}
          unit="pC"
          x={x}
          index={i}
          range={scope === "tip" ? [68.62, 68.83] : [0, 72]}
          digits={scope === "tip" ? 2 : 1}
          domain={domain}
          markers
        />
        <Range
          name="유리 쪽으로 늘어난 길이"
          min={start}
          max={data.length - 1}
          value={at}
          onChange={step}
          format={(k) => f(data[k].nominal, 1)}
          unit="µm"
        />
        <div className={s.row}>
          {[38, 40.6, 40.7, 42].map((h) => (
            <button
              aria-pressed={h === r.nominal}
              key={h}
              onClick={() => step(data.findIndex((t) => t.nominal === h))}
            >
              {h} µm
            </button>
          ))}
        </div>
        <Metrics
          items={[
            ["필요한 전하", f(r.q, 4), "pC"],
            ["남은 틈", f(r.room, 1), "µm"],
            ["끝 압력", f(r.peak, 1), "Pa"],
            ["느린 강성 비율", low ? "불안정" : f(100 * r.eta, 3), low ? "" : "%"],
          ]}
        />
        <p className={s.emph} data-issue={low ? "yes" : "no"}>
          {low
            ? "대칭 변형을 더 키우는 쪽이 유리해졌습니다. 계산상 힘은 균형을 이루지만 작은 교란에서 모양이 더 멀어집니다."
            : "대칭 변형에 맞서는 가장 약한 힘이 처음의 " +
              f(100 * r.e, 2) +
              "% 남았습니다. 모양에 대한 값이며 중심을 지지하는 힘은 따로 필요합니다."}
        </p>
        <Plot
          title="기준 구에 대한 복원력의 최솟값"
          unit="배"
          lines={[
            ["좌우 대칭", cool, list.map((t) => t.e)],
            ["좌우 비대칭", purple, list.map((t) => t.odd)],
          ]}
          x={x}
          index={i}
          digits={3}
          domain={domain}
        />
        <p className={s.tip}>
          빛깔이 다른 두 선은 중앙을 누르는 경우와 한쪽으로 기우는 경우입니다. 이 중 0을 지나가는 선을 보세요.
          계산점 사이 선은 눈으로 따라가기 위해 이었습니다. 위치, 체적과 전하량을 고정한 작은 변형을
          비교합니다.
        </p>
      </div>
    </div>
  );
}
