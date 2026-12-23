"use client";
import { useState } from "react";
import { Cut } from "./SectionView";
import { Switch, cool, warm, f, Plot } from "../tilt/Chart";
import { Metrics, Range } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import ui from "./rail.module.css";
import data from "./load.json";

const surfaces = { soda: "소다석회 유리", af: "Teflon AF" };
export function Hold() {
  const [j, set] = useState(3),
    [i, select] = useState(4),
    [kind, pick] = useState("af"),
    [circle, show] = useState("yes");
  const p = [3.4, 3.6, 3.8, 4][j];
  const rows = data.branches
    .filter((d) => d.material === kind && d.pitch === p)
    .slice()
    .reverse();
  const peak = data.peaks.find((a) => a.material === kind && a.pitch === p)!;
  const d = rows[i],
    a = rows[Math.max(0, i - 1)],
    b = rows[Math.min(8, i + 1)];
  const diff = ((b.load - a.load) / (a.height - b.height)) * 0.22 * 9.80665;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>무게중심을 정해 두고 필요한 하중 찾기</b>
        <span>0.22 g</span>
      </div>
      <Switch name="지지력의 표면 조건" value={kind} options={surfaces} change={pick} />
      <Range
        name="지지력 계산 간격"
        min={0}
        max={3}
        value={j}
        onChange={set}
        format={(x) => [3.4, 3.6, 3.8, 4][x].toFixed(1)}
        unit="mm"
      />
      <Switch name="단면 비교" value={circle} change={show} options={{ yes: "지름 4 mm 공 겹치기", no: "방울만" }} />
      <Cut data={d} rigid={circle === "yes"} />
      <Range
        name="아래로 누르는 단계"
        min={0}
        max={8}
        value={i}
        onChange={select}
        format={(x) => "높이 " + rows[x].height.toFixed(3)}
        unit="mm"
      />
      <Plot
        title="지지력 ÷ 방울 무게"
        unit="배"
        range={[0, 2]}
        digits={1}
        index={i}
        x={rows.map((r) => 180 + (rows[4].height - r.height) * 1000)}
        domain={["처음", "360 µm 아래"]}
        lines={[
          ["계산한 지지력", cool, rows.map((r) => r.load)],
          ["무게", warm, rows.map(() => 1)],
        ]}
        markers
      />
      <Metrics
        items={[
          ["이 위치의 힘", f(d.load, 3), "배"],
          ["최댓값 추정", f(peak.maxLoad, 3), "배"],
          ["국소 힘 변화", f(diff, 2), "mN/mm"],
        ]}
      />
      <p className={s.note} aria-live="polite">
        {Math.abs(d.height - peak.height) < 0.019
          ? "지지력이 가장 큰 부근입니다. 양쪽 한 단계의 힘을 비교해 보세요."
          : diff > 0
            ? "아래로 더 내리면 지지력이 커집니다. 같은 하중에서 원래 위치로 되돌리는 방향입니다."
            : "아래로 더 내리면 지지력이 줄어듭니다. 조금 내려간 방울을 더 아래로 보내는 방향입니다."}{" "}
        {peak.maxLoad < 1
          ? "조사한 구간에서는 무게와 맞는 점이 없습니다."
          : "지지력의 최댓값은 무게보다 큽니다. 가운데 한 구간만 보고 있으므로 무게와 만나는 점은 그래프 바깥일 수도 있습니다."}
      </p>
      <p className={s.small}>
        단계마다 방울 모양을 다시 풀었습니다. 단계 사이 거리는 30 µm 또는 60 µm입니다. 힘의 변화는 이웃 두 점의 차이로
        구했고 양 끝은 한쪽 차이를 썼습니다.
      </p>
    </div>
  );
}

export function Boundary() {
  const [idx, pick] = useState(3),
    [gamma, adjust] = useState(534.6);
  const rows = data.peaks.filter((d) => d.material === "soda");
  const p = rows[idx].pitch;
  const values = (kind: string) =>
    data.peaks.filter((d) => d.material === kind).map((r) => (r.maxLoad * gamma) / 534.6);
  const a = values("af"),
    b = values("soda");
  const bracket = (v: number[]) => {
    const start = v.findIndex((x) => x < 1);
    return start <= 0 ? "계산 범위 바깥" : f(rows[start - 1].pitch) + " ~ " + f(rows[start].pitch) + " mm";
  };
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>표면장력과 중심 간격</b>
        <span>두 관의 바깥 지름 2 mm</span>
      </div>
      <Plot
        title="최대 지지력 ÷ 무게"
        lines={[
          ["AF", cool, a],
          ["유리", warm, b],
          ["무게", "#a8b5c9", a.map(() => 1)],
        ]}
        unit="배"
        digits={1}
        x={rows.map((r) => r.pitch)}
        index={idx}
        domain={["3.40 mm", "4.00 mm"]}
        range={[0.45, 1.85]}
        markers
      />
      <Range
        name="경계 부근의 간격"
        value={idx}
        min={0}
        max={rows.length - 1}
        format={(i) => f(rows[i].pitch)}
        unit="mm"
        onChange={pick}
      />
      <Range name="합금의 표면장력" min={523.9} max={545.3} step={0.1} unit="mN/m" value={gamma} onChange={adjust} />
      <div className="picks">
        {[523.9, 534.6, 545.3].map((v) => (
          <button key={v} aria-pressed={v === gamma} onClick={() => adjust(v)}>
            {f(v, 1)} mN/m
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["빈틈", f(p - 2), "mm"],
          ["유리", f(b[idx], 4), "배"],
          ["AF", f(a[idx], 4), "배"],
        ]}
      />
      <div className={ui.ratio} aria-live="polite">
        <strong>1배를 가로지르는 인접한 두 간격</strong>
        <span style={{ color: warm }}>유리　{bracket(b)}</span>
        <span style={{ color: cool }}>AF　{bracket(a)}</span>
      </div>
      <p className={s.note}>
        부피와 접촉각, 무게중심을 고정하면 형상 자체는 그대로이고 그 형상을 유지하는 힘이 표면장력에 비례합니다. 각
        표면에서 각도까지 바뀌는 효과는 <b>포함하지 않았습니다.</b>
      </p>
    </div>
  );
}
