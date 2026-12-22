"use client";
import { useState } from "react";
import s from "../../study/study.module.css";
import { Range, Metrics } from "../../study/Controls";
import { Download } from "../../lab/ui";
import gate from "../gate.json";

export default function WindowTest() {
  const [i, choose] = useState(0),
    [m, set] = useState(2);
  const xy = (i: number, v: number) => 56 + 13.3 * i + "," + (204 - 76 * v);
  const y = gate.robustCurve[m];
  return (
    <>
      <p>
        전하 1 pC가 40개 구간 중 한 곳에서만 생겼다고 놓습니다. 어느 구간에서 생겨도 1로 읽는 것이 총량 측정의
        목표입니다. 위치 잡음을 키우지 않는다는 조건을 독립 잡음 증폭 3배 이하로 정하고 전극 크기와 위치{" "}
        {gate.tested}가지를 다시 비교했습니다.
      </p>
      <p>
        기준의 일정한 대전률을 정확히 읽고 기존 전하를 지우면서 잡음 한도를 지킨 배치는 {gate.feasible}
        개입니다. 각 배치에서 가장 크게 틀리는 구간의 오차를 줄여 봤습니다. 최선도 {gate.geometry.length} ×{" "}
        {gate.geometry.width} mm, 간격 {2 * gate.geometry.inner} mm에서{" "}
        {(gate.geometry.error * 100).toFixed(1)}% 벗어났습니다. 아래 주황 곡선은 앞 절의 세 계산법, 점선은
        총량 목표입니다.
      </p>
      <div className={s.plot}>
        <h3>한 곳에서만 1 pC가 생긴다면</h3>
        <div className="picks">
          {["최소제곱", "좌우 대칭", "최대 오차 억제"].map((title, j) => (
            <button key={j} onClick={() => set(j)} aria-pressed={j === m}>
              {title}
            </button>
          ))}
        </div>
        <div className={s.plate}>
          <svg
            viewBox="0 0 624 273"
            role="img"
            aria-label="이동 구간에 따라 달라지는 전하계의 응답과 가운데를 더 많이 반영하는 비교법"
          >
            {[0, 1, 2].map((v) => (
              <g key={v}>
                <path
                  d={"M" + xy(0, v) + "H584"}
                  stroke={v === 1 ? "#b5bec7" : "#35404a"}
                  strokeDasharray={v === 1 ? "4 5" : ""}
                />
                <text x="38" y={210 - 76 * v} fontSize={17}>
                  {v}
                </text>
              </g>
            ))}
            {[0, 10, 20, 30, 39].map((t) => (
              <text key={t} x={56 + 13.3 * t} y={253} textAnchor="middle" fontSize={16}>
                {t + 1}
              </text>
            ))}
            <path d={"M" + xy(i, 2.35) + "V235"} stroke="#727985" />
            {[y, gate.target].map((data, j) => (
              <g key={j}>
                <path
                  d={"M" + data.map((v, l) => xy(l, v)).join("L")}
                  stroke={j ? "#99eafa" : "#ff8d49"}
                  strokeWidth={2.7}
                  fill="none"
                />
                <circle
                  cx={56 + 13.3 * i}
                  cy={204 - 76 * data[i]}
                  r={5.5}
                  stroke="#101216"
                  fill={j ? "#99eafa" : "#ff8d49"}
                />
              </g>
            ))}
          </svg>
        </div>
        <div className={s.legend}>
          <span>
            <i style={{ background: "#ff8d49" }} />
            총량 추정
          </span>
          <span>
            <i style={{ background: "#99eafa" }} />
            중앙부 비교 목표
          </span>
        </div>
        <Range
          name="대전 구간"
          min={1}
          max={40}
          value={i + 1}
          onChange={(v) => choose(v - 1)}
          format={(v) => v + " / 40"}
        />
        <Metrics
          items={[
            ["출발 좌표", (-10 + 0.5 * i).toFixed(1), "mm"],
            ["총량으로 추정", y[i].toFixed(3), "pC"],
            ["중앙부에 반영", gate.gain[0][i].toFixed(3), "pC"],
          ]}
        />
      </div>
      <p>
        <b>재료 선별</b>에는 같은 위치에서 얼마나 대전되는지만 비교할 수 있습니다. 중앙은 온전히 반영하고 양
        끝 각각 10구간은 코사인 곡선을 따라 가중치를 줄입니다. 1번과 40번의 기여도는 0입니다. 전 구간의 총량과
        구별해 Q<sub>중앙</sub>으로 부릅니다. 노출 면적이 고른 기준 격자에서 가중 면적은 {gate.area}{" "}
        mm²입니다.
      </p>
      <p>
        이 목표를 먼저 고정하고 그에 맞춰 82개 가중치를 구하면 기준 격자에서는 40개 구간의 응답이 계산 정밀도
        안에서 맞습니다. 다른 조건 12개에서는 한 구간에 대한 최대 응답 차이가 0.230, 기존 전하 혼입률이 최대
        11.2%입니다. 기존 전하까지 더 억제한 두 번째 가중치는 혼입률을 8.4%로 낮췄지만 구간 오차가 0.535까지
        커져 비교용으로 남겼습니다.
      </p>
      <p>
        같은 재료끼리도 방울이 다른 모양으로 움직인다면 영상을 이용해 계수를 다시 계산해야 합니다. 특히 이
        결과로 전하가 유리의 어느 작은 점에 얼마나 몰렸는지, 네온이 켜질지를 알아낼 수는 없습니다.
      </p>
      <div className="actions">
        <Download file="metal-geometry.csv">200개 배치</Download>
        <Download file="metal-positions.csv">위치별 응답</Download>
        <Download file="metal-window.csv">중앙부 계수</Download>
      </div>
    </>
  );
}
