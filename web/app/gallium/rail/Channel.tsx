"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Figure, Grid } from "../../lab/ui";
import { Plot, Switch, f, warm, cool } from "../tilt/Chart";
import { positions, widths, choices, rank } from "./channels";
import ui from "./rail.module.css";
import s from "../loupe/loupe.module.css";
const colors = ["#6eafff", "#ff9e57", "#57ddb6"],
  names = ["파랑", "주황", "청록"];
const fmt = (n: number) => (n === 0 ? "없음" : n + " mm");
export function Triplet() {
  const [v, pick] = useState("mid");
  const index = ["low", "mid", "high"].indexOf(v);
  return (
    <div className={s.lab}>
      <Switch
        name="반사광 확대"
        value={v}
        change={pick}
        options={{ low: "왼쪽 −26 mm", mid: "가운데", high: "오른쪽 +26 mm" }}
      />
      <Figure
        name={"rail-detail-" + [-26, 0, 26][index]}
        alt={"방울의 윗면 가장자리에 맺힌 " + names[index] + " 조명"}
      />
      <p className={s.note}>
        카메라를 같은 거리만큼 따라 옮겼습니다. 이 장면은 수평의 방울과 최종 차광판을 함께 넣었습니다. 아래의 첫 계산은
        세로 칸막이의 효과만 비교합니다.
      </p>
    </div>
  );
}
export function Channel() {
  const [i, pick] = useState(5),
    [pos, move] = useState(-19);
  const p = widths[i],
    scan = positions[i],
    index = 60 + 2 * pos;
  const r = scan[index];
  const X = (x: number) => +(300 + 6 * x).toFixed(3);
  const curve = (a: number, b: number) => "M" + X(a) + " 108 L" + X(b) + " 38";
  const targets = p ? Array.from({ length: 90 / p + 1 }, (_, j) => X(-45 + p * j)) : [];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>방울에서 보이는 뒤판</b>
        <span>높이 20° · 정면</span>
      </div>
      <div className={s.two}>
        <Range name="세로 칸막이 간격" min={0} max={9} value={i} onChange={pick} format={(j) => fmt(widths[j])} />
        <Range name="뒤판 아래 방울 위치" min={-30} max={30} step={0.5} value={pos} onChange={move} unit="mm" />
      </div>
      <div className="picks" role="group" aria-label="간격 바로 가기">
        {[0, 1, 5, 9].map((j) => (
          <button key={j} type="button" aria-pressed={i === j} onClick={() => pick(j)}>
            {fmt(widths[j])}
          </button>
        ))}
      </div>
      <svg
        className={ui.diagram}
        role="img"
        aria-label="위에서 본 뒤판 세 구역과 칸막이, 위치별 목표 구역과 실제 기여 중심"
        viewBox="0 0 600 235"
      >
        {colors.map((color, j) => (
          <rect key={color} x={X(-45 + 30 * j)} y={19} width={180} height={19} fill={color} />
        ))}
        <rect x={30} width={540} height={70} y={38} fill="#172631" />
        {targets.map((x) => (
          <line key={x} x1={x} x2={x} y1={38} y2={108} stroke="#8495a3" strokeWidth={1.68} />
        ))}
        <path d={curve(pos, pos)} stroke="#ccc" strokeDasharray="4 5" />
        <path d={"M" + X(pos) + " 160V108"} stroke="#ccc" strokeDasharray="4 5" />
        <path d={"M" + X(r.m) + " 6v41"} stroke="white" strokeWidth="3" />
        <path d="M28 140H572 M28 158H572" stroke="#42596b" strokeWidth="11" />
        <circle cx={X(pos)} cy={149} r={13} fill="#273442" stroke="#9aa8b9" />
        <circle cx={X(pos)} cy={146} r={7} fill={colors[r.index]} />
        {[-30, -15, 0, 15, 30].map((x) => (
          <text key={x} x={X(x)} y={191} textAnchor="middle">
            {x}
          </text>
        ))}
        <text x={300} y={221} textAnchor="middle">
          관의 길이 방향 · mm
        </text>
      </svg>
      <p className={s.note}>
        점선은 방울 위치, 흰색 실선은 각 광선의 기여도로 평균한 광원 위치입니다. 두 위치의 차이는 {f(r.m - pos)}{" "}
        mm입니다. 원의 색은 위치로 정한 목표입니다.
      </p>
      <div className={ui.scale}>
        {r.fractions.map((v, j) => (
          <span key={j} style={{ background: colors[j], width: 100 * v + "%" }} />
        ))}
      </div>
      <div className={ui.legend}>
        {names.map((n, j) => (
          <span key={n}>
            <i style={{ color: colors[j] }} />
            {n} {f(r.fractions[j] * 100, 1)}%
          </span>
        ))}
      </div>
      <Metrics
        items={[
          ["목표 구역 몫", f(100 * r.match, 1), "%"],
          ["유효 면적", f(r.area, 4), "mm²"],
          ["칸막이 없을 때 대비", f((100 * r.area) / positions[0][index].area, 1), "%"],
        ]}
      />
      <Plot
        unit="%"
        title="방울이 지나가는 동안 뒤판 세 구역의 비율"
        lines={names.map((n, j) => [n, colors[j], scan.map((d) => d.fractions[j] * 100)])}
        range={[0, 100]}
        index={index}
        domain={["−30 mm", "+30 mm"]}
      />
      <Plot
        unit="mm²"
        title="한 번 반사된 빛의 유효 면적"
        lines={[
          ["선택", cool, scan.map((d) => d.area)],
          ["칸막이 없음", warm, positions[0].map((d) => d.area)],
        ]}
        index={index}
        domain={["−30 mm", "+30 mm"]}
        digits={4}
      />
      <p className={s.note}>
        가중 중심이 방울과 같아도 양옆에서 같은 양의 다른 빛이 섞일 수 있습니다. 광원이 방울 위치에서 얼마나 떨어졌는지
        제곱해 가중평균한 뒤 제곱근을 구하면 {f(r.r)} mm입니다.
      </p>
    </div>
  );
}
export function Select() {
  const [match, set] = useState(90),
    [core, goal] = useState(95);
  const allowed = rank(match, core),
    best = allowed[0];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>시선 아홉 곳 모두 통과해야 합니다</b>
        <span>{allowed.length} / 10</span>
      </div>
      <div className={s.two}>
        <Range name="전체 위치 평균 기준" min={50} max={100} value={match} onChange={set} unit="%" />
        <Range name="경계에서 먼 위치의 하한" min={50} max={100} value={core} onChange={goal} unit="%" />
      </div>
      <Metrics
        items={[
          ["통과 후보 중 가장 밝은 간격", best ? fmt(best.pitch) : "없음"],
          ["가장 어두운 위치의 유효 면적", best ? f(best.area, 4) : "—", "mm²"],
        ]}
      />
      <Grid
        heads={["폭", "평균 중 최저", "안쪽 최저", "최소 mm²", "선택"]}
        rows={choices.map((v) => [
          fmt(v.pitch),
          f(100 * v.match, 2) + "%",
          f(100 * v.core, 2) + "%",
          f(v.area, 4),
          v === best ? "택함" : allowed.includes(v) ? "통과" : "제외",
        ])}
      />
      <p className={s.note}>
        어느 시선에서도 전체 평균이 기준보다 작으면 제외합니다. 경계에서 6 mm 이상 떨어진 위치는 한 곳이라도 하한에 못
        미치면 제외합니다. 남은 후보는 1,089개 조합 중 가장 어두운 곳의 면적이 큰 순서로 고릅니다.
      </p>
      <div className="picks">
        <button
          onClick={() => {
            set(90);
            goal(95);
          }}
        >
          기본 기준으로
        </button>
      </div>
    </div>
  );
}
