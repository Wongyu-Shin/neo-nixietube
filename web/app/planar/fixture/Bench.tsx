"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Figure } from "../../lab/ui";
import s from "../../study/study.module.css";
import { budget, sweep, best, sagitta, curvature, gravity } from "./estimate";
import plate from "../p10.json";

const steps = [
  [
    "01 · 판을 기준 구멍에 맞추기",
    "숫자 열 개가 연결된 채입니다. 바깥 구멍 네 곳으로 위치를 정하고 받침 가운데가 모두 비는지 확인합니다.",
  ],
  [
    "02 · 위와 아래의 발 고정",
    "누름대 두 개가 전극의 넓은 발만 덮습니다. 끝 구멍 네 곳의 체결은 가공사와 결정합니다. 얇은 획을 직접 누르지 않습니다.",
  ],
  [
    "03 · 운반 테두리 분리",
    "발을 고정한 상태에서 가공사가 위아래 연결부만 분리합니다. 테두리를 수직으로 들어내고 열 숫자의 평탄도와 간격을 잽니다.",
  ],
  [
    "04 · 좌우 받침 배치",
    "좌우 받침이 원래의 바깥 구멍을 이어받습니다. 왼쪽에는 금속망의 접속부가 들어갈 얕은 홈이 있습니다.",
  ],
  [
    "05 · 공통망 얹기",
    "금속망의 양옆을 받침 턱 위에 놓습니다. 좌우 틈과 중심선, 가로 보강대가 숫자 사이에 있는지 확인합니다.",
  ],
  [
    "06 · 망 양옆만 잡기",
    "양쪽 덮개는 금속망 바깥쪽을 누릅니다. 실제로 눌리는지는 망 두께와 턱 높이 차이로 결정됩니다. 들뜸이 있으면 변위를 재기 전에 보정합니다.",
  ],
];
export function Steps() {
  const [index, set] = useState(0);
  return (
    <div className={s.paper}>
      <Figure name={"fixture-" + index} alt={steps[index][0]} />
      <div className={s.deck}>
        <div className={s.toolbar}>
          {steps.map(([k], i) => (
            <button key={k} onClick={() => set(i)} aria-label={k} aria-pressed={i === index}>
              {i + 1}
            </button>
          ))}
        </div>
        <h3>{steps[index][0]}</h3>
        <p>{steps[index][1]}</p>
        <div className={s.play}>
          <button disabled={!index} onClick={() => set(index - 1)}>
            ← 이전 공정
          </button>
          <span>{index + 1} / 6</span>
          <button disabled={index === 5} onClick={() => set(index + 1)}>
            다음 공정 →
          </button>
        </div>
      </div>
    </div>
  );
}

const um = (mm: number) => String(+(mm * 1000).toFixed(2));
export function Curl() {
  const [a, angle] = useState(90),
    [k, warp] = useState(1),
    [seat, shim] = useState(0.03),
    [tilt, tip] = useState(0.05),
    [g, pull] = useState(1);
  const calc = budget(a, k, g, seat, tilt);
  const pos = (v: number) => 48 + v * 3;
  const y = (value: number) => 182 - value * 755;
  const [sag, edit] = useState("0.1125");
  const measured =
    /^(?:\d+\.?\d*|\.\d+)$/.test(sag) && Number.isFinite(+sag) && +sag <= 0.33 ? curvature(+sag) : null;
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button onClick={() => angle(best)}>휘는 쪽 가로 · {best}°</button>
        <button onClick={() => angle(90)}>휘는 쪽 세로 · 90°</button>
        <button
          onClick={() => {
            angle(90);
            warp(1);
            shim(0.03);
            tip(0.05);
            pull(1);
          }}
        >
          처음 조건
        </button>
      </div>
      <svg
        viewBox="0 0 630 240"
        role="img"
        aria-label="가로축은 휘는 방향이며, 주황색 선은 반경 1미터일 때의 변위 합입니다."
      >
        {[0, 0.05, 0.1, 0.15, 0.2].map((d) => (
          <g key={d}>
            <path d={"M48 " + y(d) + "h540"} stroke="#39424d" />
            <text textAnchor="end" x={40} y={y(d) + 5} fontSize={15}>
              {um(d)}
            </text>
          </g>
        ))}
        <polyline
          points={[...sweep, sweep[0]].map((d, i) => pos(i) + "," + y(d).toFixed(2)).join(" ")}
          fill="none"
          stroke="#ff955c"
          strokeWidth="3"
        />
        <path d={"M" + pos(a) + " 24V182"} stroke="#73bfd5" strokeDasharray="3 4" />
        <circle cx={pos(a)} cy={y(sweep[a % 180])} r={5} fill="#b5edfa" />
        {[0, 30, 60, 90, 120, 150, 180].map((i) => (
          <text key={i} x={pos(i)} y="206" textAnchor="middle" fontSize="17">
            {i}°
          </text>
        ))}
        <text x="316" y="233" fontSize="16" textAnchor="middle">
          반경 1 m에서 방향별 변위 합 / µm
        </text>
      </svg>
      <div className={s.panes}>
        <Range name="판이 휘는 방향" value={a} min={0} max={180} unit="°" onChange={angle} />
        <Range name="원판의 곡률" value={k} min={0} max={3} step={0.01} unit="1/m" onChange={warp} />
        <Range name="발이 들리는 각도" min={0} max={0.5} step={0.01} unit="°" value={tilt} onChange={tip} />
        <Range
          name="층 높이 오차 합"
          min={0}
          max={0.2}
          unit="µm"
          step={0.005}
          format={um}
          value={seat}
          onChange={shim}
        />
        <Range name="판에 수직인 중력" min={0} max={1} unit="g" step={0.05} value={g} onChange={pull} />
      </div>
      <Metrics
        items={[
          ["오차의 보수적 합", um(calc.used), "µm"],
          ["150 µm까지 여유", um(calc.margin), "µm"],
          ["숫자의 말림", um(calc.limit), "µm"],
          ["망의 말림", um(calc.anode), "µm"],
          ["발의 기울기", um(calc.alignment), "µm"],
          ["자체 무게", um(gravity * g), "µm"],
        ]}
      />
      <p className={s.status}>
        {calc.margin >= 0
          ? "지정한 오차의 합은 가정한 허용 범위 안입니다."
          : "설정한 범위에서 간격이 벗어날 가능성을 배제할 수 없습니다."}{" "}
        이 합은 각 부품에서 따로 찾은 최댓값입니다. 실제로 가장 좁은 위치의 간격은 조립 후 따로 잽니다.
      </p>
      <p className={s.quiet}>
        마주 보는 양면을 고려해 오차를 절댓값으로 더했습니다. 영구 휨이 없고 완전히 고정된 기준과 비교한 선형
        추정입니다. 큰 변형, 미끄러짐과 금속 간 접촉이 나타나면 식의 범위를 벗어납니다.
      </p>
      <h3>가공사에서 30 mm 구간의 휨을 받았다면</h3>
      <label className={s.range}>
        가운데 높이 차이 (mm)
        <input
          aria-label="가운데 높이 차이"
          type="number"
          min="0"
          max=".33"
          step=".0001"
          value={sag}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <p>
        {measured === null
          ? "0~0.33 mm의 높이 차이를 넣어 주세요."
          : "원호로 보면 약 " + measured.toFixed(3) + " /m입니다. 두 방향의 값을 각각 변환합니다."}
      </p>
      <button
        className={s.chip}
        disabled={measured === null}
        onClick={() => {
          if (measured !== null) warp(Math.round(measured * 100) / 100);
        }}
      >
        이 곡률을 계산에 적용
      </button>
      <p className={s.quiet}>
        현재 곡률 {k.toFixed(2)} /m는 30 mm 양 끝을 잇는 선과 중앙의 차이가 약 {sagitta(k).toFixed(4)} mm일
        때입니다. 그래프는 방향만 비교하도록 항상 1 /m를 기준으로 그립니다.
      </p>
    </div>
  );
}
export function Witness() {
  return (
    <div className={s.plot}>
      <svg
        viewBox="0 0 590 478"
        role="img"
        aria-label="84×100 mm 절단 도면에서 위쪽 망 왼편과 아래 숫자 두 줄 사이에 시험편을 넣은 위치"
      >
        <g transform="translate(20 448) scale(4.25)">
          <rect y={-100} width={84} height={100} stroke="#474f58" strokeWidth={0.3} fill="#0d1013" />
          <path d={plate.carrier} transform="translate(42 -31)" fillRule="evenodd" fill="#a1acbb" />
          <path d={plate.screen} transform="translate(44 -81)" fillRule="evenodd" fill="#a1acbb" />
          <rect x="3" y="-97" width="2.4" height="32" fill="#ff9a5b" />
          <rect x="26" y="-32.2" width="32" height="2.4" fill="#ff9a5b" />
          <path d="M4 -97V-102H61L87 -95 M58 -31H86L89 -38" fill="none" stroke="#ff9a5b" strokeWidth=".35" />
        </g>
        <g fontSize={18}>
          <text x="405" y="53" data-emphasis="true">
            Y · 세로
          </text>
          <text x="405" y="80">
            32 × 2.4 mm
          </text>
          <text x="405" y="291" data-emphasis="true">
            X · 가로
          </text>
          <text x="405" y="318">
            32 × 2.4 mm
          </text>
          <text x="405" y="397">
            같은 원판
          </text>
          <text x="405" y="424">
            84 × 100 mm
          </text>
        </g>
      </svg>
    </div>
  );
}
