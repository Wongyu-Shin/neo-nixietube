"use client";
import { useState } from "react";
import { Grid, Figure, Download } from "./ui";
import { Picks } from "./Instruments";
import legacy from "./optical.json";
import comparison from "./comparison.json";
import refraction from "./refraction.json";
import strokes from "./strokes.json";
const pct = (x: number) => (100 * x).toFixed(1) + "%";
export function Sight() {
  const [digit, set] = useState(8);
  const [i, angle] = useState(1);
  const rows = [legacy.r2.original, legacy.r2.reordered, strokes.control, strokes.result];
  return (
    <div className="instrument">
      <Picks items={Array.from({ length: 10 }, (_, i) => String(i))} index={digit} set={set} />
      <div className="pair">
        <Figure name={"mask-" + digit + "-14"} alt={"R3 · 숫자 " + digit + "의 가림"} />
        <div>
          <span className="state">R3 · 숫자 {digit} · 면적 노출률</span>
          <div className="big">{pct(strokes.result[i][digit])}</div>
          <Picks items={["−15°", "정면", "+15°"]} index={i} set={angle} />
          <p className="hint">
            숫자를 고르면 14° 고정 시점의 입체 형상이 바뀝니다. 각도 단추는 아래 평행 투영 계산값을 바꿉니다.
            금속 획 둘레의 빛은 가정한 분포입니다.
          </p>
        </div>
      </div>
      <Grid
        heads={["적층 방식", "숫자 " + digit, "가장 가린 숫자", "최소 노출률"]}
        rows={rows.map((a, j) => [
          ["R2 기본", "R2 순서 변경", "가는 획 기본", "R3 위치 보정"][j],
          pct(a[i][digit]),
          a[i].indexOf(Math.min(...a[i])),
          pct(Math.min(...a[i])),
        ])}
      />
      <Download file="r3.svg">R3 투명 필름 도안 · A4</Download>
      <details>
        <summary>최적화에 쓰지 않은 각도와 조립 오차</summary>
        <Grid
          heads={["시야각", "최소 노출률"]}
          rows={strokes.holdout.map((r, j) => [[-22.5, -7.5, 7.5, 22.5][j] + "°", pct(Math.min(...r))])}
        />
        <p>
          각 숫자를 가로와 세로로 독립적으로 ±0.15 mm 범위에서 균등하게 옮겨 100회 계산했습니다. 회차별
          최솟값을 정렬했을 때 5번째는 {pct(strokes.stats[0])}, 50번째는 {pct(strokes.stats[1])}, 95번째는{" "}
          {pct(strokes.stats[2])}입니다. 뒤틀림과 유리 굴절은 제외했습니다.
        </p>
      </details>
    </div>
  );
}

export function Sleeve() {
  const [i, angle] = useState(4);
  const row = refraction.glass[i];
  const worst = row.indexOf(Math.min(...row));
  return (
    <div className="instrument">
      <div className="pair">
        <Figure name="r4-8-8" alt="검사용 유리 원통 속 R4 전극과 뒤에 놓인 8" />
        <div>
          <span className="state">유리 너머 최소 노출률 · 숫자 {worst}</span>
          <div className="big">{pct(row[worst])}</div>
          <p>같은 숫자를 유리 없이 보면 {pct(refraction.air[i][worst])}입니다.</p>
          <p className="hint">
            입체 형상은 8°에서 본 고정 시점입니다. 아래 단추로 시야각별 직진광과 굴절광의 차이를 비교하세요.
          </p>
        </div>
      </div>
      <Picks items={refraction.angles.map((x) => x + "°")} index={i} set={angle} />
      <svg viewBox="0 0 500 177" role="img" aria-label="R4 숫자별 유리 유무에 따른 노출률">
        {[0, 0.5, 1].map((y) => (
          <path key={y} stroke="#33363d" d={`M10 ${140 - y * 105}h475`} />
        ))}
        {row.map((v, j) => (
          <g key={j}>
            <rect
              x={15 + 48 * j}
              y={140 - refraction.air[i][j] * 105}
              width="15"
              height={refraction.air[i][j] * 105}
              fill="#8e99b6"
            />
            <rect x={31 + 48 * j} y={140 - v * 105} width="15" height={v * 105} fill="#ff8147" />
            <text
              x={30 + 48 * j}
              y={131 - Math.max(refraction.air[i][j], v) * 105}
              fill="#fff"
              textAnchor="middle"
              fontSize="12"
            >
              {pct(v)}
            </text>
            <text x={30 + 48 * j} y={161} fill="#ddd" textAnchor="middle" fontSize="13">
              {j}
            </text>
          </g>
        ))}
      </svg>
      <p className="hint">
        회청색은 유리를 뺀 경우, 주황색은 1.5 mm 두께의 유리벽 안에서 계산한 값입니다. 전체 숫자 획에 대한
        가려지지 않은 획의 비율입니다.
      </p>
      <div className="actions">
        {["step", "stl", "csv"].map((ext) => (
          <Download key={ext} file={"electrodes-r4." + ext}>
            R4 {ext.toUpperCase()}
          </Download>
        ))}
      </div>
    </div>
  );
}
export function Alternatives() {
  const [i, choose] = useState(2);
  const sets = [
    { angles: comparison.fit, a: comparison.fitA, b: comparison.fitB, c: comparison.fitC },
    { angles: comparison.holdout, a: comparison.testA, b: comparison.testB, c: comparison.testC },
    { angles: comparison.outOfSample, a: comparison.checkA, b: null, c: comparison.checkC },
  ];
  const { angles, a, b, c } = sets[i];
  const minimum = (v: number[][]) => pct(Math.min(...v.flat()));
  const worst = (r: number[]) => pct(Math.min(...r)) + " · " + r.indexOf(Math.min(...r));
  return (
    <div className="instrument">
      <div className="pair">
        <figure>
          <Figure name="r4-8-8" alt="R4 기준 망의 가로살 일곱 개" />
          <figcaption>A　기본 망 · 개구율 {pct(comparison.open[0])}</figcaption>
        </figure>
        <figure>
          <Figure name="r4c-8-8" alt="R4C 중앙 가로살 한 개" />
          <figcaption>C　가로살 축소 · 개구율 {pct(comparison.open[1])}</figcaption>
        </figure>
      </div>
      <div style={{ marginTop: 20 }}>
        <Picks items={["탐색 7개", "중간 6개", "추가 12개"]} index={i} set={choose} />
      </div>
      <Grid
        heads={["최소 노출률", "A · 기준", "B · 이동", "C · 축소"]}
        rows={[
          ["해당 각도 전체", minimum(a), b ? minimum(b) : "제외", minimum(c)],
          ...angles.map((v, k) => [v + "°", worst(a[k]), b ? worst(b[k]) : "—", worst(c[k])]),
        ]}
      />
      <p className="hint">
        각 칸에는 가장 낮은 노출률과 해당 숫자를 함께 적었습니다. 30 px/mm로 후보를 찾은 뒤 100 px/mm에서
        유리의 각도별 투과율을 넣어 다시 계산했습니다. B는 추가 비교에서 제외했습니다.
      </p>
      <div className="actions">
        <Download file="r4-ab.svg">A·B 도안</Download>
        <Download file="r4-ac.svg">A·C 도안</Download>
        <Download file="electrodes-r4c.step">R4C STEP</Download>
      </div>
    </div>
  );
}
