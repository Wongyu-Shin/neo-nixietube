"use client";
import { useState } from "react";
import Link from "next/link";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import cad from "../comb-cad.json";
import { address, crosses, fmt, pct, radiance, pointing, measured } from "./model";
import { Dial, Switch, Flow, FromSeat, Scale } from "./Charts";
import s from "../../study/study.module.css";
import b from "./comb.module.css";

export function Address() {
  const [d, select] = useState(6),
    [phase, change] = useState(1);
  const { row, column, x, y } = address(d);
  const active = phase === 1;
  const heat = phase === 0;
  return (
    <div className={s.plot}>
      <h3>어느 행과 열에서 만날까요?</h3>
      <p className={b.mute}>
        숫자를 누르면 실제 금속 도안의 연결을 따라갑니다. 주황은 선택한 행, 하늘색은 가열할 열입니다.
      </p>
      <Dial d={d} set={select} />
      <div className={b.chalk}>
        <svg viewBox="-36 -31 76 63" role="img" aria-label={"숫자 " + d + "의 열선과 금속판 연결"}>
          <rect x="-25" y="-22" width="50" height="44" rx="1.2" fill="#151e26" stroke="#455566" strokeWidth=".12" />
          <rect x={x - 4.4} y="-22" width="8.8" height="44" fill="#194057" opacity=".42" />
          {cad.rows.map((g, i) => (
            <g key={i}>
              <path d={g} fillRule="evenodd" fill={i === row && active ? "#bc7243" : "#4d5b68"} />
              <text x={31} y={i ? 19.65 : -17.95} fontSize="2.35" data-emphasis={i === row && active ? "" : undefined}>
                R{i}
              </text>
            </g>
          ))}
          <path d={cad.support} fill="#2a3643" fillRule="evenodd" opacity=".65" />
          <path
            d={cad.symbols[d]}
            fillRule="evenodd"
            opacity={active ? 1 : 0}
            fill="#ffc587"
            stroke="#ff9d56"
            strokeWidth=".35"
          />
          {cad.centers.map((pair, i) => (
            <g key={i}>
              {pair.map((px) => (
                <path
                  key={px}
                  d={"M" + px + " -22 V22"}
                  stroke={column === i ? "#8ce6f7" : "#748190"}
                  opacity={column === i ? (heat ? 1 : 0.73) : 0.64}
                  strokeWidth={column === i ? 0.2 : 0.08}
                />
              ))}
              <path
                d={"M" + pair[0] + " -22 h3.6 m-1.8 0 v-2.6"}
                strokeWidth=".52"
                fill="none"
                stroke={i === column ? "#8ad8ef" : "#7c8995"}
              />
              <text
                x={pair[0] + 1.8}
                y="-26.3"
                textAnchor="middle"
                fontSize="2.35"
                style={{ fill: i === column ? "#96e7ff" : "#98a0aa" }}
              >
                H{i}
              </text>
            </g>
          ))}
          <path d="M-21 22H21 M0 22v3.5 M-25 0h-4.5" stroke="#99acbc" strokeWidth=".45" />
          <text x="-33" y=".75" fontSize="2.5">
            G
          </text>
          <text x="0" y="28.9" textAnchor="middle" fontSize="2.4">
            K
          </text>
          <rect
            x={x - 4.4}
            y={y - 6.8}
            width="8.8"
            height="13.6"
            fill="none"
            stroke={active ? "#ffc6a1" : "#92dfff"}
            strokeWidth=".17"
            strokeDasharray=".66 .48"
          />
        </svg>
      </div>
      <Switch name="표시 시점" options={["열선 가열", "네온 발광", "전환 여유"]} value={phase} onChange={change} />
      <Metrics
        items={[
          [`행 R${row}`, active ? "24.0" : "3.8", "V"],
          [`열 H${column}`, heat ? "10.99" : "0", "V"],
          ["목표 숫자", String(d)],
        ]}
      />
      <p>
        {heat
          ? "열선의 위아래에 전압을 걸어 달굽니다. 열선 길이를 따라 전압이 다를 때는 두 금속판을 모두 낮은 전압에 둡니다."
          : active
            ? `열은 바로 식지 않습니다. 가열 전압을 끊고 양 끝을 0 V에 가깝게 맞춘 뒤 R${row}의 다섯 숫자에 전압을 겁니다. H${column}에서 나온 전자가 ${d} 근처에 모입니다.`
            : "가열 출력과 행 전압이 바뀔 때 양쪽을 동시에 켜지 않도록 비워 둡니다. 다른 열로 넘어갈 때는 더 긴 냉각 시간이 필요합니다."}
      </p>
      <p className={b.mute}>
        G는 가림판·뒷판·전도막을 잇는 단자이고 K는 열선 공통선입니다. G는 3.8 V, K는 0 V 기준입니다. 연결을 읽기 위해
        열선과 표시 상태를 강조했습니다. 실제 발광 계산은 아래에서 비교하세요.
      </p>
    </div>
  );
}
const ang = { "0": "정면", "-25": "−25°", "25": "+25°" };
export function Viewpoints() {
  const [d, set] = useState(4),
    [ax, X] = useState("0"),
    [ay, Y] = useState("0"),
    [tr, T] = useState(75);
  const v = pointing(d, +ax, +ay);
  const pass = measured(v);
  return (
    <div className={s.plot}>
      <h3>열 숫자의 밝기와 새는 빛</h3>
      <Dial d={d} set={set} />
      <div className={b.split}>
        <div>
          <FromSeat d={d} ax={+ax} ay={+ay} />
          <div className={b.mark}>
            숫자 {d} · 좌우 {ax}° / 상하 {ay}° · 판 위로 투영한 빛
          </div>
          <Scale />
        </div>
        <div>
          <div className={s.panes}>
            <Choice name="좌우 관찰각" value={ax} options={ang} onChange={X} />
            <Choice name="상하 관찰각" value={ay} options={ang} onChange={Y} />
          </div>
          <Range name="전면 광학계 투과율" value={tr} min={40} max={100} unit="%" onChange={T} />
          <p className={b.mute}>
            좌우와 상하의 각은 따로 정합니다. 양쪽이 모두 25°이면 실제 법선과의 각도는 약 33.4°입니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["획 평균 휘도", fmt(radiance(v.cd, tr / 100)), "cd/m²"],
          ["획 충족률", pct(v.covered, 2)],
          ["모양 일치도", pct(v.match, 2)],
          ["영역 밖", pct(v.spill, 3)],
        ]}
      />
      <p aria-live="polite">
        <b className={b.heat}>{pass ? "세 가지 모양 기준을 충족합니다." : "모양 기준 중 미달 항목이 있습니다."}</b> 다른
        획 가운데 가장 큰 몫은 숫자 {v.wrong}의 {pct(v.other, 3)}입니다. 한 주기 40 µs 중 18 µs 동안만 표시합니다.
      </p>
      <p className={b.mute}>
        유리 표면 반사와 흡수를 합한 투과율을 가정했습니다. 각도에 따른 실제 투과율이나 껍데기의 그림자는 별도 측정
        대상입니다. <Link href="/planar/comb/optics">실내광이 있을 때의 대비</Link>
      </p>
      <details>
        <summary>열 숫자를 정면에서 같은 조건으로 비교</summary>
        <Grid
          heads={["숫자", "휘도 (cd/m²)", "획 충족률", "모양 일치도", "영역 밖"]}
          rows={crosses.map((x) => [
            x.d,
            fmt(radiance(x.cd, tr / 100), 3),
            pct(x.coverage, 2),
            pct(x.match, 2),
            pct(x.spill, 3),
          ])}
        />
      </details>
    </div>
  );
}

export function Fate() {
  const [d, set] = useState(6),
    r = crosses[d];
  return (
    <div className={s.plot}>
      <h3>내보낸 전자를 끝까지 따라가면</h3>
      <Dial d={d} set={set} />
      <Flow
        items={[
          ["숫자 전극 두 장", r.hits[0], "#ffa363"],
          ["열선으로 돌아옴", r.hits[1], "#83cadb"],
          ["전면 유리 전도막", r.face, "#a197d9"],
          ["금속 뒷판", r.rear, "#a6c8a0"],
          ["가림판", r.hits[4], "#d6b978"],
          ["옆 경계", r.side, "#f57e91"],
          ["시간 제한", r.hits[3], "#eee"],
        ]}
      />
      <Metrics
        items={[
          ["방출 전류", "1,000", "µA"],
          ["두 행에 도달", fmt(r.ma * 1000, 1), "µA"],
          ["기체 속 전자 전하량", "−" + fmt(r.ne), "pC"],
        ]}
      />
      <p>
        방출 전류는 달궈진 열선 두 가닥의 모든 면에서 나온 전자를 합한 값입니다. 숫자판의 전류계로는 다른 곳에 도착한
        전자를 셀 수 없습니다.
      </p>
      <p className={b.mute}>
        마지막 반복에서 전자 {r.n.toLocaleString("ko-KR")}개로 시작했습니다. 그중 네온을 3p 상태까지 직접 들뜨게 한
        표본은 {r.actual.toLocaleString("ko-KR")}개입니다. 한 점에 머무르는 시간까지 합산해야 기체 속 전하량을 구할 수
        있습니다.
      </p>
    </div>
  );
}
