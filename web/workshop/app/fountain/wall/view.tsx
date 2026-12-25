"use client"
import { useState } from "react"
import { Choices, Range, Figures, Plan, Plans, Notes } from "../../ui"
import { Model } from "../../model"
import { number as n, signed } from "../../paths"
import { polar, tubes, offsets, sample, gaps, modes, type Tube } from "./instrument"

const views = ["전체 배치", "관과 광원", "물과 눈금"] as const
const labels = tubes.map((t) => 2 * t.outer + " / " + 2 * t.inner + " mm")
const degrees = (x: number) => n(x, 1) + "°"
const percent = (x: number) => n(x * 100, x < 0.01 ? 3 : 1) + "%"
export function Rig() {
  const [step, select] = useState<(typeof views)[number]>("전체 배치")
  const [offset, shift] = useState(0)
  return (
    <div className="board">
      <div className="stage">
        <Model kind="scope" mode={step} amount={offset} />
      </div>
      <div className="pad">
        <Choices label="촬영대 관찰 위치" items={views} value={step} onChange={select} />
        <h3>유리와 닿지 않는 눈금판</h3>
        <p>
          바깥지름 22 mm, 안지름 20 mm를 가정한 장면입니다. 원통은 꽂이로 지지합니다. 검은 종이 앞에 세운 흰
          띠가 원통 표면에 비칩니다.
        </p>
        <p>
          눈금은 물이 닿는 벽과 비슷한 깊이에 오도록 관 중심보다 4 mm 앞에 세웁니다. 수평 눈금 두 개의
          중간이 물 가장자리와 같은 높이에 오도록 맞춥니다.
        </p>
        <Range
          label="원통 둘레에서 흰 띠의 위치"
          value={offset}
          min={-12}
          max={12}
          onChange={shift}
          display={degrees(tubes[1].angles[4] + offset)}
        />
        <p className="small">
          흰 띠 중심을 반지름 55 mm인 원을 따라 움직입니다. 휴대폰이 있는 쪽이 0°입니다. 확대하면 바깥
          가림막과 휴대폰을 숨깁니다. 3D에서 부품의 위치를 확인하고 아래 광선 계산에서 반사의 세기를
          비교하세요.
        </p>
        <button
          type="button"
          className="btn quiet"
          onClick={() => {
            shift(0)
            select("전체 배치")
          }}
        >
          처음 배치로
        </button>
      </div>
    </div>
  )
}

function Map({ t, offset }: { t: Tube; offset: number }) {
  const [o, i, e, outside, desired, double] = t.angles
  const outer = polar(t.outer, o),
    inner = polar(t.inner, i),
    exit = polar(t.outer, e)
  const d = ((desired + offset) * Math.PI) / 180
  const [x, y] = polar(t.lamp, desired + offset)
  const w = t.width / 2
  const lens = [(t.camera - 38) * Math.tan(Math.asin(t.aim / t.camera)), 38]
  const points = [lens, outer, inner, exit, polar(t.lamp, desired)]
  return (
    <svg
      className="wallMap"
      viewBox="0 0 490 382"
      role="img"
      aria-label={
        "위에서 본 원통의 광선. 바깥 반사는 " +
        degrees(outside) +
        "에서, 안쪽 반사는 " +
        degrees(desired) +
        "에서 옵니다."
      }
    >
      <g transform="translate(200,221) scale(3.45)">
        <circle r={55} stroke="#384047" strokeDasharray="1.2 1.4" fill="none" strokeWidth=".32" />
        <circle r={t.outer} fill="#2a424a" stroke="#879ea3" strokeWidth=".55" />
        <circle r={t.inner} fill="#111517" stroke="#9fbdc0" strokeWidth=".42" />
        <path d="M0 -55V38 M-55 0H55" stroke="#445154" strokeWidth=".25" strokeDasharray="1 1" />
        <polyline
          points={[lens, outer, polar(t.lamp, outside)].map((v) => v.join(",")).join(" ")}
          stroke="#9aabb7"
          fill="none"
          strokeDasharray="1.5 1.25"
          strokeWidth=".4"
        />
        <line x1="0" y1="0" x2={x} y2={y} stroke="#4c716d" strokeDasharray="1 1" strokeWidth=".35" />
        <polyline
          points={points.map((v) => v.join(",")).join(" ")}
          stroke="#ff985e"
          strokeWidth=".64"
          fill="none"
        />
        <circle cx={inner[0]} cy={inner[1]} r={1.45} fill="#ff985e" />
        <circle cx={polar(55, double)[0]} cy={polar(55, double)[1]} r={1.12} fill="#6b737b" />
        <line
          x1={x - w * Math.cos(d)}
          x2={x + w * Math.cos(d)}
          y1={y + w * Math.sin(d)}
          y2={y - w * Math.sin(d)}
          stroke="#8eead6"
          strokeWidth="2.35"
        />
        <circle cx={x} cy={y} r=".61" fill="#102326" />
      </g>
      <g fill="currentColor">
        <text x="23" y="47">
          위에서 본 원통
        </text>
        <text x="23" y="75" fill="#8eead6">
          흰 띠　{degrees(desired + offset)}
        </text>
        <text x="23" y="106" fill="#ff985e">
          안쪽　{degrees(desired)}
        </text>
        <text x="23" y="134" fill="#a5b9c6">
          바깥　{degrees(outside)}
        </text>
        <text x="210" y="377" textAnchor="middle">
          ↓ 카메라 방향
        </text>
        <text x="281" y="258">
          관 중심에서
        </text>
        <text x="281" y="288" fill="#ff985e">
          {n(t.aim, 2)} mm
        </text>
        <path d={"M200 282h" + 3.45 * t.aim} fill="none" stroke="#ff985e" strokeWidth="2" />
      </g>
    </svg>
  )
}

function chart(t: Tube, angle: number, gap: number, mode: (typeof modes)[number]) {
  const rows = sample(t, angle, gap, mode)
  const [dry, water, alloy] = rows
  const ratio = (u: number) => (Math.min(u, dry.total) < 1e-6 ? "빛 부족" : n(dry.total / u, 1) + "배")
  const scale = Math.max(...rows.map((a) => a.total), 0.005)
  return (
    <>
      <div className="wallBars">
        {rows.map((o) => (
          <div key={o.name}>
            <span>{o.name}</span>
            <div>
              {[o.wall, o.front, o.other].map((v, i) => (
                <i key={i} style={{ width: (v / scale) * 100 + "%" }} />
              ))}
            </div>
            <b>{percent(o.total)}</b>
          </div>
        ))}
      </div>
      <div className="wallKey">
        <span>안쪽 첫 반사</span>
        <span>바깥 반사</span>
        <span>다른 경로</span>
      </div>
      <div aria-live="polite">
        <Figures
          items={[
            ["마른 벽 ÷ 물", ratio(water.total)],
            ["마른 벽 ÷ 합금", ratio(alloy.total)],
          ]}
        />
      </div>
      <p>
        {dry.wall < 0.02
          ? "안쪽 벽에서 돌아온 빛이 약합니다. 흰 띠를 중앙으로 옮겨 보세요."
          : dry.total < alloy.total
            ? "이 방향에서는 금속 쪽이 더 밝습니다. 물의 경계를 읽는 아래 판독기에는 원래 방향을 사용하세요."
            : gap >= 150
              ? "틈이 크면 금속이 가까이 있어도 마른 벽과 비슷하게 보입니다."
              : mode === modes[0]
                ? "물은 쉽게 구분됩니다. 합금은 빛을 많이 반사하므로 두 편광판의 방향도 비교해 보세요."
                : "수치는 필름을 통과하기 전의 빛을 기준으로 합니다. 실제 필름이 흡수하는 빛은 별도로 측정해야 합니다."}
      </p>
    </>
  )
}

export function Scope() {
  const [tube, choose] = useState(labels[1])
  const [drift, set] = useState(4)
  const [mode, turn] = useState<(typeof modes)[number]>(modes[0])
  const [gap, select] = useState(0)
  const i = labels.indexOf(tube)
  const t = tubes[i]
  const angle = offsets[drift]
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <Map t={t} offset={angle} />
          <div className="wallFigure">
            <p>입사광 중 돌아오는 비율</p>
            {chart(t, angle, gap, mode)}
          </div>
        </div>
        <div className="pad">
          <h3>바깥지름 / 안지름</h3>
          <Choices label="촬영 원통 규격" items={labels} value={tube} onChange={choose} />
          <Figures
            items={[
              ["흰 띠 너비", t.width + " mm"],
              ["두 반사 방향의 차이", degrees(t.angles[4] - t.angles[3])],
            ]}
          />
          <Range
            label="흰 띠의 방향 오차"
            min={0}
            max={offsets.length - 1}
            value={drift}
            display={signed(angle, 0) + "°"}
            onChange={set}
          />
          <h3>편광판 두 장</h3>
          <Choices label="편광판 배치" items={modes} value={mode} onChange={turn} />
          <p>
            흰 띠 앞과 렌즈 앞에서 각각 원통을 바라봅니다. 마른 벽을 강조할 때는 흰 띠 쪽 필름의 축을
            세로에서 오른쪽으로 45°, 렌즈 쪽은 왼쪽으로 45° 기울입니다. 금속을 강조할 때는 흰 띠 쪽만 90°
            돌립니다.
          </p>
          <h3>벽과 합금 사이의 기체 두께</h3>
          <Choices
            label="금속과 유리 사이 틈"
            items={gaps}
            value={gap}
            onChange={select}
            format={(u) => u + " nm"}
          />
          <p className="small">
            물과 마른 벽에는 이 틈을 적용하지 않습니다. 1 nm는 1 mm의 100만분의 1입니다. 0 nm에도 합금 쪽에
            산화막 3 nm를 둡니다.
          </p>
          <div className="row">
            <button
              type="button"
              className="btn quiet"
              onClick={() => {
                set(4)
                turn(modes[0])
                select(0)
              }}
            >
              각도와 필름 초기화
            </button>
          </div>
          <Plans>
            <Plan file={"wall-" + (i + 1) + ".pdf"}>{tube} 촬영 도안</Plan>
          </Plans>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>왜 흰 띠를 이 너비로 잘랐을까요?</h3>
          <p>
            위에서 고른 {tube} 원통에서 안쪽 반지름을 −0.1, 0, +0.1 mm만큼 바꾸고, 흰 띠를 −3°, −1°, 0°,
            +1°, +3°씩 옮겨 15가지 조합을 비교했습니다. 표는 각 조건에서 마른 벽이 합금보다 몇 배 밝은지
            구하고, 그중 가장 작은 값을 보여 줍니다.
          </p>
          <table className="wallTable">
            <thead>
              <tr>
                <th scope="col">띠 너비</th>
                <th scope="col">고정된 줄</th>
                <th scope="col">물로 고른 줄</th>
              </tr>
            </thead>
            <tbody>
              {t.calibration.map(([w, , , center, best]) => (
                <tr key={w} className={w === t.width ? "picked" : ""}>
                  <th scope="row">{w} mm</th>
                  <td>{n(center, 1)}배</td>
                  <td>{n(best, 1)}배</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small">
            마른 벽 강조, 기체 틈 0 nm입니다. 물과 공기의 밝기 차이가 큰 줄을 필름 없이 먼저 구하고 그
            위치에 합금이 닿는다고 계산했습니다. 물을 넣은 관에서 합금으로 바꾸라는 작업 지시가 아닙니다.
          </p>
        </div>
        <div className="stack">
          <h3>밝은 세로줄이 여러 개 보일 때</h3>
          <p>
            유리 밖에서 바로 튕겨 나오는 빛은 물이 올라와도 거의 변하지 않습니다. 물 위에서 밝고 아래에서
            뚜렷이 어두워지는 줄을 찾습니다. 바깥면에서 한 번 더 반사된 빛도 섞일 수 있습니다.
          </p>
          <p>
            계산에서는 기준 위치 좌우로 0.35 mm를 0.05 mm씩 훑었습니다. 너비 0.18 mm로 빛을 모아 차이가
            최대의 99.5% 이상인 후보 중 가운데 줄을 골랐습니다. 두꺼운 관은 12 mm부터 위치를 고정해도 대비가
            높습니다. 얇은 관은 8 mm 띠에서 줄을 다시 찾는 효과가 큽니다.
          </p>
          <Notes title="실수하기 쉬운 편광판의 방향">
            <p>
              편광판은 특정 방향으로 진동하는 빛을 더 많이 통과시키는 필름입니다. 잘린 모서리가 그 방향과
              나란하다는 보장은 없습니다. 밝은 바탕 앞에서 두 조각을 겹치고 한 쪽을 돌려 가장 어두운 방향을
              찾습니다. 두 축의 상대 방향만 알 수 있으므로 시험관의 마른 부분과 젖은 부분을 보면서 각도도
              조금씩 바꿔 봅니다.
            </p>
            <p>
              마른 벽을 강조하는 화면에서는 처음 들어온 빛이 약 절반으로 줄고, 두 번째 필름에서 금속 쪽이 더
              많이 어두워집니다. 한 사진이 어둡다는 이유만으로 산화막이나 기체 틈의 두께를 결정할 수는
              없습니다.
            </p>
          </Notes>
        </div>
      </div>
    </>
  )
}
