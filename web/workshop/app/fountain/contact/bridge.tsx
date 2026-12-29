"use client"
import { useState } from "react"
import trials from "../../data/contactPath.json"
import { number as fmt, signed, repo } from "../../paths"
import { Choices, Range, Figures, Notes, Plate, Out } from "../../ui"

const names = ["1 g · 5 mm", "0.32 g · 5 mm", "0.32 g · 3 mm"]
const phases = ["위쪽 접촉면이 넓어질 때", "위쪽 둘레가 멈춘 채 벌릴 때", "위쪽 접촉면이 줄어들 때"]
const maxPress = (i: number) => trials[i].frames.findIndex((f) => f.stage === 1) - 1
export function Bridge() {
  const [which, W] = useState(0),
    [step, S] = useState(maxPress(0))
  const t = trials[which],
    f = t.frames[step]
  const ok = t.margin >= 0,
    inBand = f.beta >= t.last && f.beta <= t.first
  const z = (i: number) => 180 - f.h * (i / (f.shape.length - 1)) * 27,
    upper = z(f.shape.length - 1)
  const side = f.shape.map((r, i) => [210 + r * 27, z(i)])
  const path =
    "M" +
    [
      ...side,
      ...side
        .slice()
        .reverse()
        .map(([x, y]) => [420 - x, y]),
    ]
      .map((p) => p.join(" "))
      .join("L") +
    "Z"
  const x = (i: number) => 46 + (355 * i) / (t.frames.length - 1),
    y = (a: number) => 340 - (a - 100) * 1.26
  const curve = t.frames
    .map((d, i) => [x(i), y(d.beta)])
    .map((p) => p.join(" "))
    .join("L")
  return (
    <div className="stack space" id="path">
      <h3>누를 때보다 떼는 동안 확인할 것</h3>
      <p>
        유리·합금·기체가 만나는 둘레를 접촉선이라고 합니다. 위쪽이 떨어질 때 아래쪽까지 움직이면 아래
        유리에도 새로운 전하가 생길 수 있습니다. 그러면 위 유리와 합금만 미지수로 놓은 두 식을 풀 수
        없습니다. 아래 접촉선을 처음 자리에 고정했다고 가정하고, 그 상태에 필요한 각도를 역으로
        계산했습니다.
      </p>
      <div className="pair cbPictures">
        <Plate
          name="coupon-pressed"
          alt="두 유리판 사이에서 합금이 두 면에 넓게 닿은 단면"
          caption="1 g 기준에서 위쪽 접촉 지름이 5 mm일 때 두 유리의 간격은 약 3.75 mm입니다."
        />
        <Plate
          name="coupon-leaving"
          alt="윗면이 좁아지고 두 판 사이가 벌어진 마지막 정적 해의 액체 모양"
          caption="같은 양을 벌려 계산한 정지 모양입니다. 위쪽 접촉 지름이 1.8 mm일 때 판 간격은 약 5.22 mm입니다."
        />
      </div>
      <div className="board">
        <div className="stage pad">
          <div className="ctChartRow">
            <span>아래 접촉선 고정 가정</span>
            <strong>{phases[f.stage]}</strong>
          </div>
          <svg
            className="ctDrawing"
            viewBox="0 0 420 365"
            role="img"
            aria-label={"두 평판 사이의 계산 형상과 아래 각도 이력. 현재 " + fmt(f.beta) + "도"}
          >
            <defs>
              <linearGradient id="bridgeAlloy" x2=".94" y2=".4">
                <stop stopColor="#58636b" />
                <stop offset=".25" stopColor="#c3ced2" />
                <stop offset=".32" stopColor="#fff" />
                <stop offset=".57" stopColor="#626f78" />
                <stop offset=".91" stopColor="#d5dcdd" />
                <stop offset="1" stopColor="#78838c" />
              </linearGradient>
            </defs>
            {[upper - 17, 180].map((v) => (
              <rect key={v} x={18} y={v} width={384} height="17" rx="2" stroke="#95c4c2" fill="#355456" />
            ))}
            <path d={path} fill="url(#bridgeAlloy)" stroke="#f6f8f8" strokeWidth="1" />
            <path
              d={"M" + (210 - f.rt * 27) + " " + upper + "h" + f.rt * 54}
              stroke="#ff9c5d"
              strokeWidth="4"
            />
            <path
              d={"M" + (210 - t.bottom * 27) + " 180h" + t.bottom * 54}
              stroke={inBand ? "#88dfda" : "#ffa276"}
              strokeWidth="4"
            />
            <path d={"M44 " + upper + "h13m-6.5 0V180M44 180h13"} stroke="#ccd9d5" fill="none" />
            <text
              x="38"
              y={(upper + 180) / 2 + 4}
              fontSize={14}
              fill="#fff"
              textAnchor="middle"
              transform={"rotate(-90 38 " + (upper + 180) / 2 + ")"}
            >
              {fmt(f.h, 2)} mm
            </text>
            <text x="210" y="219" fill="#9dd9d3" fontSize="14" textAnchor="middle">
              아래 지름 {fmt(2 * t.bottom, 2)} mm 고정
            </text>
            <text x="46" y="245" fontSize="13" fill="#eee">
              아래 각도 (°)
            </text>
            <text x="401" y="245" fontSize="14" fill={inBand ? "#8cded9" : "#ffa071"} textAnchor="end">
              {fmt(f.beta, 1)}°　{inBand ? "범위 안" : "범위 밖"}
            </text>
            <rect
              x="46"
              y={y(t.first)}
              width="355"
              height={y(t.last) - y(t.first)}
              fill="#195a56"
              opacity=".77"
            />
            {[t.last, t.first].map((v) => (
              <g key={v}>
                <path d={"M46 " + y(v) + "H401"} stroke="#80c4bc" strokeDasharray="4 4" />
                <text x={39} y={y(v) + 5} fontSize="12" fill="#9dd9d3" textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            <path d={"M" + curve} stroke="#ff9859" strokeWidth="2.5" fill="none" />
            <path d={"M" + x(step) + " 253V338"} stroke="#eee" />
            <circle cx={x(step)} cy={y(f.beta)} r={5} fill="#fcf4e5" />
            <text x="46" y="359" fontSize="13" fill="#ddd">
              접촉 확대
            </text>
            <text x="401" y="359" fontSize="13" textAnchor="end" fill="#ddd">
              이탈 방향 →
            </text>
          </svg>
          <p className="small">
            초록 띠는 같은 유리에서 접촉선이 멈춰 있을 수 있다고 본 각도 범위입니다. 가로축은 계산
            순서입니다. 시간 간격이나 실제 이탈 속도를 나타내지 않습니다.
          </p>
        </div>
        <div className="pad">
          <h4>합금 질량과 최대 접촉 지름</h4>
          <Choices
            items={[0, 1, 2]}
            label="두 판 사이의 합금"
            value={which}
            onChange={(i) => {
              W(i)
              S(maxPress(i))
            }}
            format={(v) => names[v]}
          />
          <Range
            min={0}
            max={t.frames.length - 1}
            label="접촉에서 이탈까지"
            value={step}
            onChange={S}
            display={step + 1 + " / " + t.frames.length}
          />
          <div className="choices">
            {["닿은 뒤", "가장 눌렀을 때", "끝까지 벌리기"].map((k, i) => (
              <button
                type="button"
                key={k}
                aria-pressed={step === [0, maxPress(which), t.frames.length - 1][i]}
                onClick={() => S([0, maxPress(which), t.frames.length - 1][i])}
              >
                {k}
              </button>
            ))}
          </div>
          <Figures
            items={[
              ["위 접촉 지름", fmt(f.rt * 2, 2) + " mm"],
              ["위 각도", fmt(f.angle) + "°"],
              ["아래 각도", fmt(f.beta) + "°"],
              ["위판에 작용하는 힘", signed(f.force, 2) + " mN"],
            ]}
          />
          <p className="small">
            힘의 +는 위판을 밀어 올리는 쪽입니다. 액체가 두 판을 이을 때의 힘으로, 분리 뒤의 전기력과
            구분합니다.
          </p>
          <div role="status" className="note">
            <b>{ok ? "계산상 고정 가능" : "아래 접촉선 고정 가정이 깨집니다"}</b>
            <p>
              처음 {t.static}°로 둔 아래 각도가 {fmt(t.low)}~{fmt(t.high)}°로 변합니다.{" "}
              {ok
                ? "가까운 한계까지 여유가 " +
                  fmt(t.margin) +
                  "°입니다. 실제 고정 여부는 영상으로 확인합니다."
                : "한계를 벗어나는 구간의 그림은 고정을 강제한 계산입니다. 실물에서 같은 모양을 기대하지 않습니다."}
            </p>
          </div>
        </div>
      </div>
      <p>
        같은 1 g에서 시작 각도를 138°로 두면 여유가 0.04°까지 줄어듭니다. 142°로 시작해도 최대 접촉 지름을
        5.5 mm로 늘리면 한계를 약 1.5° 넘습니다. 0.32 g도 지름을 3 mm로 줄이고 142°로 시작하면 계산 범위에
        남습니다. 실제 접촉각은 유리의 상태와 이력에 따라 달라집니다.
      </p>
      <Notes title="접촉각을 재서 계산을 반박하는 방법">
        <p>
          먼저 같은 로트의 유리에서 합금이 퍼질 때와 줄 때의 접촉각을 옆 영상으로 잽니다. 위 그림은{" "}
          <Out href="https://escholarship.org/uc/item/1657f1dp">28°C, 저산소 질소에서의 유리 측정</Out>인
          전진 146.8°, 후퇴 121.5°를 위아래 양면에 대입한 예입니다. 이 각도를 산화막이 있는 EGaIn이나 특정
          등급의 유리에 그대로 적용하지 않습니다.
        </p>
        <p>
          <Out href="https://pubs.acs.org/langd5/article/39/37/13149/401404/Hysteretic-Behavior-of-Capillary-Bridges-between">
            판 사이 액체의 접촉각 이력
          </Out>
          을 참고해 위쪽이 전진하는 동안에는 위 각도를 고정하고 접촉 지름을 늘립니다. 들어 올릴 때는 위
          지름을 유지하며 각도를 낮추고, 후퇴 각도에 닿으면 지름을 줄입니다. 아래쪽은 처음 반지름을
          고정합니다.
        </p>
        <p>
          높이 z에서 반지름을 r, 수평에서 잰 접선의 기울기 각을 θ라 둡니다. 액체 안쪽에서 잰 아래 접촉각은
          180° − θ입니다. 압력은 높이에 따라 중력만큼 낮아지고, 단면적 πr²의 적분은 처음 부피와 같아야
          합니다.
        </p>
        <div className="ctFormula">
          dr/dz = cot θ<br />
          dθ/dz = (Δp₀ − ρgz) / (γ sin θ) − 1/r
        </div>
        <p>
          이 식에서 ρ는 밀도, g는 중력가속도, γ는 표면장력입니다. 판 간격과 바닥 압력 차 Δp₀를 함께 풉니다.
          위아래 힘의 차이는 합금의 무게와 맞아야 합니다. 기준 시료의 위 반지름 간격을 0.05에서 0.01 mm로
          줄이면 아래 최저 각도는 125.159°에서 125.156°로 바뀝니다.{" "}
          <Out href={repo + "/blob/main/workshop/contactpath.py"}>형상 계산 코드</Out>
        </p>
        <p>
          두 판이 평행하고 중력과 표면장력이 균형을 이룬 정지 해들입니다. 첫 접촉의 갑작스러운 퍼짐과 마지막
          파단, 산화막의 탄성, 경사·진동과 비대칭 불안정성은 계산하지 않았습니다. 후퇴 중 가장 큰 판 간격이
          나온 지점에서 멈춥니다. 이 값을 실제 파단 거리로 쓰지 않습니다.
        </p>
      </Notes>
    </div>
  )
}
