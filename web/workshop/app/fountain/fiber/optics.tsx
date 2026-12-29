"use client"

import { useState } from "react"
import { number as n, view } from "../../paths"
import { Choices, Figures, Notes, Plans, Plan } from "../../ui"
import sight from "../../data/fiberSight.json"
import calibration from "../../data/fiberCheck.json"

const pickup = ["유리 너머", "경계 표시", "봉만 남기기"] as const
const check = Math.max(...calibration.map((q) => q.delta))
type Shot = (typeof sight.runs)[number]

function Profile({ run, i }: { run: Shot; i: number }) {
  const h = sight.z[i]
  const r = run.rows[i]
  const bias = r.apparent - r.actual
  const start = 57,
    base = 168,
    scale = 516
  const x = (z: number) => start + scale * z,
    y = (z: number) => base - scale * z
  const trace = sight.x.map((p, j) => [x(p), y(h[j] - h[0])])
  const limit = sight.x[sight.x.length - 1]
  const slope = Math.tan((r.sight * Math.PI) / 180)
  const distance = Math.min(limit, (0.26 - bias) / slope)
  const end = distance * slope + bias
  const mask = r.index !== 0
  return (
    <div className="fPanel">
      <svg
        role="img"
        viewBox="0 0 378 218"
        aria-label="컵 가장자리에서 봉에 가까운 쪽으로 빛을 추적한 세로 단면"
      >
        <path d={"M" + trace.join("L") + "V192H57Z"} fill="#5a6c72" stroke="#acd0d3" />
        <rect x="19" y="16" width={start - 19} height={176} fill="#3f575b" />
        <text x="31" y="49">
          봉
        </text>
        <path
          d={"M" + start + " " + y(bias) + "L" + x(distance) + " " + y(end)}
          stroke="#ffc778"
          strokeWidth="2.2"
          fill="none"
        />
        <text x={Math.min(x(distance) + 9, 295)} y={y(end) - 8} fill="#ffda94">
          카메라 쪽
        </text>
        <path stroke="#e0ded8" strokeWidth="2" d="M57 207h51.6" />
        <text x="115" y="211">
          0.1 mm
        </text>
        {mask && <circle cx={trace[r.index][0]} cy={trace[r.index][1]} fill="#ffc778" r="4" />}
        <circle cx={start} cy={base} fill="#78ded0" r="5" />
        <circle cx={start} cy={y(bias)} stroke="#ffc778" fill="none" strokeWidth="2" r="6.2" />
        <text x={338} y={180} textAnchor="end">
          액체금속
        </text>
      </svg>
      <p>
        청록 점이 금속과 봉이 만나는 곳입니다. 황색 고리는 카메라에서 본 경계입니다.{" "}
        {mask
          ? "앞쪽의 금속이 시야를 막아 경계가 " + n(r.error, 1) + " µm 높게 보입니다."
          : r.margin < 0
            ? "격자에서는 두 점이 겹치지만, 실제 접촉각을 가정하면 시야가 일부 가려질 수 있습니다."
            : "이 단면에서 두 점이 겹칩니다."}
      </p>
    </div>
  )
}

export function Optics() {
  const [deg, set] = useState(8),
    [i, which] = useState(1)
  const [tone, change] = useState<(typeof pickup)[number]>(pickup[1])
  const q = sight.runs.find((t) => t.deg === deg)!
  const r = q.rows[i]
  const proof = calibration.find((c) => c.deg === deg && c.frame === r.frame)!
  const mono = tone === pickup[2]
  return (
    <div className="space stack" id="lens">
      <div>
        <h3>병 밖에서도 그 선을 볼 수 있을까요?</h3>
        <p className="fWide">
          위 확대 영상은 컵 안에 가상 카메라를 넣었습니다. 여기서는 카메라를 바깥으로 옮겨 유리벽을 통과한
          빛을 봅니다. 봉에서 카메라 쪽을 향한 한 점만 추적합니다. 이 점이 움직이는 폭은 봉 둘레의 평균과
          조금 다릅니다.
        </p>
      </div>
      <div className="fPicks">
        <Choices
          label="수평에서 내려다보는 각도"
          value={deg}
          items={sight.runs.map((a) => a.deg)}
          onChange={set}
          format={(v) => v + "°"}
        />
        <Choices
          label="카메라 앞쪽 접촉선"
          value={i}
          items={[0, 1]}
          onChange={which}
          format={(k) => (k === 0 ? "물결이 낮을 때" : "물결이 높을 때")}
        />
        <Choices label="봉을 확인하는 방법" value={tone} items={pickup} onChange={change} />
      </div>
      <div className="fTwin">
        <div className="stack">
          <div className={"fCamera" + (mono ? " mono" : "")}>
            <img
              loading="lazy"
              width={1360}
              height={840}
              src={view("fiber-" + (mono ? "check" : "scope") + q.deg + "-" + r.frame)}
              alt={
                (mono ? "가운데 줄에서 봉만 흰색으로 보이는 검사 화면" : "은빛 물결 사이의 봉") +
                " · 수평에서 " +
                q.deg +
                "도로 본 " +
                (i ? "높은" : "낮은") +
                " 접촉선"
              }
            />
            {tone !== pickup[0] && (
              <div className="fAim" style={{ top: (100 * r.edge) / sight.pixels + "%" }} />
            )}
          </div>
          <p className="fSmall">
            {mono
              ? "반사를 끄고 봉만 흰색으로 바꾼 검사 장면입니다. 화면 가운데 좁은 띠에서 흰색이 끝나는 곳을 찾습니다."
              : tone === pickup[1]
                ? "화면 가운데 황색 표시가 가리키는 높이가 굴절과 가림을 반영한 예상 경계입니다."
                : "선명하게 보이는 반사상의 끝이 실제 접촉선과 일치하는지 ‘경계 표시’로 비교하세요."}
          </p>
        </div>
        <Profile run={q} i={i} />
      </div>
      <Figures
        items={[
          ["앞면의 접촉 폭", n(q.stroke, 3) + " mm"],
          ["보이는 폭", n(q.span, 3) + " mm"],
          ["화면에서 이동", n(q.pixel, 1) + " px"],
          ["가림을 통과한 장면", q.clear + " / " + sight.frames],
        ]}
      />
      <p data-result="sight">
        수평에서 {deg}° 위에 두고 내려다본 장면입니다.{" "}
        {q.clear === 96
          ? "이 각도에서만 96장 모두 시야가 열렸습니다. 화면에서 판독해야 할 거리는 더 짧습니다."
          : "이때는 봉에 닿는 지점이 앞쪽 물결에 가려질 수 있습니다. 한 주기 중 " +
            n(q.maxError, 1) +
            " µm까지 높게 읽힙니다."}{" "}
        측정용이라면 먼저 62°를 검토하고, 같은 높이에 놓인 눈금으로 다시 보정합니다.
      </p>
      <Notes title="실제 치수와 카메라 화면을 대조한 방법">
        <p>
          컵 중심과 봉 중심을 지나는 단면에서 봉의 앞면은 중심에서 6.15 mm, 카메라 입사동공의 중심은 100 mm
          떨어져 있습니다. 입사동공은 카메라에 들어갈 빛이 통과하는 구멍을 물체 쪽에서 본 모습입니다. 지름은
          2.8 mm로 놓았습니다. 원통 옆벽에서만 빛이 지나도록 두께 1.5 mm와 굴절률 1.477을 가정했습니다.
        </p>
        <p>
          기체에서 수평을 기준으로 한 광선 각도를 a라 하면 이 단면 안에서 유리 속 각도 b는 sin b = sin a /
          1.477입니다. 광선이 올라가는 높이는 기체 구간의 수평 거리 × tan a와 유리 두께 × tan b를 더한
          값입니다. 이 식으로 봉에서부터 카메라까지 풀고, 중간에 더 높은 금속이 있으면 그 위를 스치는 선이
          봉에서 만나는 높이를 다시 구합니다.
        </p>
        <p>
          한 주기의 보이는 폭은 카메라 가운데를 통과하는 광선과 계산한 삼각형 표면으로 구합니다. 처음 두
          계산점의 수평 간격은 {n(sight.first, 1)} µm입니다. 두 점을 연결한 기울기는 그 사이의 휘어진 표면을
          놓칠 수 있습니다. 그래서 입사동공의 위·아래 끝에서 출발한 광선이 해당 구간의 접촉각과 삼각형의
          기울기를 모두 넘는지도 셌습니다. {deg}°에서는 단순히 중앙 광선으로만 본 {q.straight}장에서 더
          엄격하게 센 {q.clear}장으로 바뀝니다.
        </p>
        <p>
          카메라를 한 점으로 줄이고 굴절만 남긴 흑백 대조 장면에서도 확인했습니다. 화면 위에서부터{" "}
          {n(r.edge, 2)} px가 예상 위치입니다. 가운데 두 열의 밝기가 255 중 128 아래로 떨어진 지점은{" "}
          {proof.web[1]} px입니다. 네 각도와 두 시각에서 기준을 64·128·192로 바꿨을 때 원본과 웹 파일 모두
          위치 차이가 {n(Math.ceil(check * 100) / 100, 2)} px 이내였습니다. 이 오차는 광선 계산과 검사 장면
          사이의 차이입니다. 실물 렌즈의 해상도나 합금의 젖음 오차는 따로 재야 합니다.
        </p>
      </Notes>
      <Plans>
        <Plan file="fiber-visibility.csv">시야·가림·높이 오차 · 네 각도 96장씩</Plan>
      </Plans>
    </div>
  )
}
