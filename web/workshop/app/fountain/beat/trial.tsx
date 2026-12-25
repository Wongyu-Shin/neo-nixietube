"use client"

import { useState } from "react"
import { number as n, signed, view } from "../../paths"
import { Model } from "../../model"
import { Range, Figures, Choices, Plate } from "../../ui"
import data from "../../data/induction.json"
import pod from "../../data/pod.json"

const [short, plain, back, film, tuned] = data.cases
const mm = (v: number) => n(v, 2) + " mm"
const u = (v: number) => (Math.abs(v) < 0.0005 ? "0" : n(v, 1))
const views = ["외관", "단면", "액면"] as const
const drives = [plain, ...["up2", "up4"].map((tag) => data.cases.find((c) => c.tag === tag)!)]
const label = (step: number) => (step === 0 ? "기본" : "+" + 2 * step + " mm")

export function Appearance() {
  const [level, setLevel] = useState(2)
  const [mode, look] = useState<"광선 추적" | (typeof views)[number]>("광선 추적")
  const [phase, turn] = useState(48)
  const c = drives[level]
  const lift = level * 2
  const z = data.profiles[level][phase].map((d, i) => d + data.rest[i])
  return (
    <div className="board">
      <div className="stage">
        {mode === "광선 추적" ? (
          <img
            className="podFocus"
            src={view("beat-front-" + (60 * level + 48))}
            alt={
              "녹색 받침에 고정한 유리 원통. 아래 테두리 위로 은빛 띠가 " +
              mm(pod.wall + lift) +
              " 드러나는 조건."
            }
          />
        ) : (
          <Model
            kind="beat"
            mode={mode}
            lift={lift}
            surface={{ radii: data.Rmm, line: z.map((y) => y - 21) }}
          />
        )}
      </div>
      <div className="pad">
        <Choices
          label="비교할 모습"
          items={["광선 추적", ...views] as const}
          value={mode}
          onChange={look}
        />
        <Choices
          label="앰플을 올리는 높이"
          items={[0, 1, 2]}
          value={level}
          onChange={setLevel}
          format={label}
        />
        <h3>{["가장 크게 움직입니다", "한 장만 받칩니다", "은빛 띠를 넓게 보입니다"][level]}</h3>
        {mode === "광선 추적" ? (
          <p>
            같은 조명과 카메라로 같은 순간을 봅니다. 앰플을 올릴수록 유리 안의 금속이 더 많이 보이지만
            표면을 미는 힘은 약해집니다.
          </p>
        ) : (
          <>
            <Range
              label="한 주기 안에서"
              min={0}
              max={59}
              value={phase}
              onChange={turn}
              display={n((1000 * phase) / 60 / c.hz, 2) + " ms"}
            />
            <p>
              {mode === "단면"
                ? "왼쪽과 오른쪽에 보이는 구리는 하나의 코일입니다. 받침 앞쪽만 열었습니다."
                : mode === "액면"
                  ? "경계를 따라 보세요. 가운데 높이가 변해도 유리에 닿는 위치는 같습니다."
                  : "마지막 주기의 계산값 60개를 불러옵니다. 손으로 돌려도 실제 치수 비율을 유지합니다."}
            </p>
          </>
        )}
        <Figures
          items={[
            ["벽에 보이는 폭", mm(pod.wall + lift)],
            ["중앙의 이동 폭", mm(c.center_pp)],
            mode === "광선 추적"
              ? ["드러난 유리 높이", mm(pod.top - pod.rim + lift)]
              : ["지금 중앙 높이", mm(z[0])],
            mode === "광선 추적"
              ? ["바닥부터 꼭대기", mm(pod.top - pod.foot + lift)]
              : ["지금 벽 높이", mm(z.at(-1)!)],
          ]}
        />
        <small>
          접촉선과 중앙 높이의 기준은 유리 안쪽 최저점입니다. 보이는 폭은 외장 윗면과 접촉선의 높이
          차입니다. 관찰 각도와 굴절에 따라 눈에 보이는 폭은 달라집니다.
        </small>
      </div>
    </div>
  )
}

export function Closeup() {
  const [i, change] = useState(0)
  const moved = i === 1
  const low = moved ? 134 : 14
  const high = moved ? 166 : 48
  const c = drives[2 * i]
  const h = (frame: number) => data.rest[0] + data.profiles[2 * i][frame % 60][0]
  return (
    <div className="stack">
      <Choices
        label="반사광의 변화"
        items={[0, 1]}
        value={i}
        onChange={change}
        format={(j) => label(2 * j)}
      />
      <div className="pair">
        <Plate
          name={"beat-macro-" + low}
          alt="표면 가운데가 내려가며 휘어진 흰 반사선"
          caption={"중앙이 낮을 때　" + n(h(low), 3) + " mm"}
        />
        <Plate
          name={"beat-macro-" + high}
          alt="표면 가운데가 올라가며 반대 방향으로 휘어지는 반사선"
          caption={"약 " + n(((high - low) / 60 / c.hz) * 1000, 1) + " ms 뒤　" + n(h(high), 3) + " mm"}
        />
      </div>
      <p className="small">
        같은 배율에서 마지막 주기를 60등분해 가장 낮은 순간과 높은 순간을 골랐습니다. 흰 선은 바깥 광원의
        반사입니다. 약 0.051초마다 반복되므로 눈으로 볼 때 두 정지 화면처럼 분명히 구분되는지는 따로
        측정해야 합니다.
      </p>
    </div>
  )
}

const variants = [short, plain, back, film, tuned]
const names = ["64회", "85회", "85회와 역방향 51회", "표면 변경", "변경 후 재조정"]
const note = [
  "짧은 코일을 썼습니다. 전력은 가장 작고 표면 중앙의 변화도 작습니다.",
  "기본 받침의 한 코일입니다. 가운데가 크게 움직여도 벽에 걸리는 힘은 미끄러지기 시작할 값에 못 미칩니다.",
  "아래쪽에 반대로 감은 코일을 더한 별도의 구조입니다. 초반에 접촉선이 한쪽으로 조금씩 옮겨 간 뒤 다시 붙습니다.",
  "유리와 합금이 만나는 각도만 바꾼 계산입니다. 표면이 움직이기 쉬워졌지만 공진 주파수도 달라졌습니다.",
  "접촉각을 바꾼 다음 공진점을 다시 맞췄습니다. 중앙의 움직임은 되살아나고, 벽은 처음 위치를 조금 옮긴 뒤 멈춥니다.",
]
const xs = (i: number) => 64 + (i / 239) * 425
const plot = (rows: number[][], col: number, y: number, k: number) =>
  rows.map((pt, j) => xs(j) + "," + (y - pt[col] * k)).join(" ")
export function Startup() {
  const [i, choose] = useState(2),
    [t, set] = useState(239)
  const c = variants[i]
  const h = data.history[i],
    v = h[t]
  return (
    <div className="board">
      <div className="stage">
        <svg
          role="img"
          className="bandTrace"
          viewBox="0 0 512 344"
          aria-label={"240주기 동안 중앙 이동 폭과 벽의 평균 위치. " + note[i]}
        >
          <text x="22" y="28">
            중앙 이동 폭 · mm
          </text>
          <text x="22" y="182">
            벽의 평균 위치 변화 · µm
          </text>
          {[0, 1, 2].map((k) => (
            <g key={k}>
              <path
                d={"M64 " + (134 - 45 * k) + "h425 M64 " + (210 + 44 * k) + "h425"}
                stroke="currentColor"
                opacity=".24"
              />
              <text x="50" textAnchor="end" y={140 - 45 * k}>
                {k}
              </text>
              <text x="50" textAnchor="end" y={216 + 44 * k}>
                {-25 * k}
              </text>
            </g>
          ))}
          <polyline points={plot(h, 0, 134, 45)} stroke="#ffa268" />
          <polyline points={plot(h, 2, 210, 1760)} stroke="#80d8cd" />
          <path d={"M" + xs(t) + " 40v262"} stroke="#ddd" strokeDasharray="3 4" />
          <circle cx={xs(t)} cy={134 - 45 * v[0]} r="5" fill="#ffa268" />
          <circle cx={xs(t)} cy={210 - 1760 * v[2]} r="5" fill="#80d8cd" />
          <text x="64" y="329">
            1주기
          </text>
          <text x="277" y="329" textAnchor="middle">
            120
          </text>
          <text x="489" y="329" textAnchor="end">
            240주기
          </text>
        </svg>
        <div className="bandRead">
          <Range
            label="지켜볼 주기"
            min={1}
            max={240}
            value={t + 1}
            display={t + 1 + "주기 · " + n((t + 1) / c.hz, 2) + "초"}
            onChange={(j) => set(j - 1)}
          />
          <div>
            <b>중앙 {mm(v[0])}</b>
            <b>벽 위치 {signed(v[2] * 1000, 1)} µm</b>
          </div>
        </div>
      </div>
      <div className="pad">
        <Choices
          label="권선과 표면 조건"
          items={[0, 1, 2, 3, 4]}
          format={(j) => names[j]}
          value={i}
          onChange={choose}
        />
        <h3>{n(c.hz, 2)} Hz로 흔들면</h3>
        <p>{note[i]}</p>
        <Figures
          items={[
            ["시작 이후 벽의 범위", u(c.span_pp * 1000) + " µm"],
            ["마지막 12주기 범위", u(c.wall_pp * 1000) + " µm"],
            ["코일 단자 최대치", n(c.peakWithCu, 2) + " V"],
            ["전류 실효값", n(c.rms, 2) + " A"],
            ["구리선 발열", n(c.wire + c.extra, 3) + " W"],
            ["합금 발열", n(c.heat, 3) + " W"],
          ]}
        />
        <small>
          1,000 µm가 1 mm입니다. 그래프 아래쪽은 한 주기 동안 벽이 머문 평균 위치입니다. 두 범위는 해당
          기간의 최댓값에서 최솟값을 뺐습니다. 전압은 두 성분의 최대치를 더한 추정치입니다.
        </small>
      </div>
    </div>
  )
}

export function Tune() {
  const [lossMode, choose] = useState(0)
  const [j, select] = useState(4)
  const scans = data.cases.filter(
    (v) => v.tag === "plain" && v.n === 64 && v.cycles === 240 && v.per === 240,
  )
  const list = scans
    .filter((v) => (lossMode ? v.hz === 19.5 : v.loss === 0.005))
    .sort((a, b) => (lossMode ? a.loss - b.loss : a.hz - b.hz))
  const col = list[j]
  const title = (q: typeof col) => (lossMode ? n(q.loss * 100, 1) + " %" : n(q.hz, 1) + " Hz")
  return (
    <div className="stack">
      <Choices
        label="바꿀 조건"
        items={[0, 1]}
        format={(i) => ["주파수 차이", "추가 감쇠비"][i]}
        value={lossMode}
        onChange={(x) => {
          choose(x)
          select(x ? 2 : 4)
        }}
      />
      <div className="bandBars" role="group" aria-label="계산한 조건별 중앙 이동 폭">
        {list.map((q, i) => (
          <button type="button" key={title(q)} aria-pressed={i === j} onClick={() => select(i)}>
            <span>{title(q)}</span>
            <i>
              <span style={{ width: (q.center_pp / 1.4) * 100 + "%" }} />
            </i>
            <b>{n(q.center_pp, 3)} mm</b>
          </button>
        ))}
      </div>
      <p>
        <strong>{title(col)}</strong>에서 중앙은 {mm(col.center_pp)}, 벽은 {mm(col.wall_pp)} 움직였습니다.{" "}
        {lossMode
          ? "점성과 벽면 마찰을 계산한 뒤 남는 손실을 가정했습니다. 추가 감쇠비 0%에서도 이 두 손실은 작용합니다."
          : "추가 감쇠비를 0.5%로 고정했습니다. 예상한 공진점에서 조금 벗어나도 움직임이 크게 줄어듭니다."}
      </p>
    </div>
  )
}

export function CutPaper() {
  const [amount, set] = useState(100)
  return (
    <div className="stack">
      <div className="stage">
        <Model kind="mock" amount={amount} />
      </div>
      <Range
        label="종이 세 조각의 간격"
        min={0}
        max={100}
        onChange={set}
        value={amount}
        display={amount === 0 ? "완성" : amount === 100 ? "분리" : amount + " %"}
      />
      <p className="small">
        다 조립하면 높이 73 mm입니다. 간격을 줄여 보세요. 먼저 받침 위에 원판을 붙인 다음 종이 원통을 위에서
        끼워 탁자까지 내립니다.
      </p>
    </div>
  )
}
