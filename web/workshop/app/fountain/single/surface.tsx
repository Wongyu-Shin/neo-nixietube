"use client"
import { useState } from "react"
import { Timeline } from "../rock/timeline"
import { Figures, Choices, Range, Notes } from "../../ui"
import { Model } from "../../model"
import { number as n, view } from "../../paths"
import { labs, mm, pc, opticalPath } from "./values"
import { Selector, useStudy } from "./choice"
import light from "../../data/singleLight.json"

export function Pool() {
  const { which } = useStudy()
  const { main: d, data } = labs[which]
  return (
    <>
      <Selector label="벽 재료와 발열 가정" />
      <Timeline key={which} kind="single" variant={which} data={data} speed={d.speed} />
      <div className="stack" data-case="pool" aria-live="polite">
        <Figures
          items={[
            ["초당 미는 횟수", n(d.speed, 2) + " 회"],
            ["액면 중 최대 폭", mm(d.surface)],
            ["벽에서 최대", mm(d.peak)],
            ["벽에서 평균", mm(d.mean)],
            ["매번 1 mm 이상인 둘레", pc(d.above1)],
            ["두 주기가 훑은 벽", n(d.area, 2) + " mm²"],
          ]}
        />
        <p>
          {which === 0
            ? "유리벽을 따라 48칸 중 12칸에서만 0.01 mm 넘게 움직입니다. 물결 안쪽 한 점이 1 mm를 넘어도, 유리벽의 접촉선은 모든 칸에서 1 mm에 못 미칩니다."
            : which === 3
              ? "백운모와 큰 전류를 가정해도 두 주기 모두 1 mm를 넘는 곳은 48칸 중 10칸입니다. 이음매는 고정돼 있습니다."
              : "가장 많이 움직인 벽도 1 mm에 못 미칩니다. 둘레 중 " +
                pc(d.coverage) +
                "에서 두 주기를 통틀어 0.01 mm 넘게 움직였습니다."}
        </p>
        <p className="small">
          영상은 열이 나는 원형 구리선과 합금만 계산했습니다. 이 조건에서 전류는 실효값 {n(d.amps, 2)} A,
          순간 최대 {n(d.peakA, 2)} A입니다. 전압은 실효값 {n(d.volts, 2)} V, 순간 크기의 계산 상한{" "}
          {n(d.boundV, 2)} V입니다.{" "}
          <a className="source" href="#loss">
            연결선과 전원 제한을 넣어 비교
          </a>
          할 수 있습니다.
        </p>
      </div>
      <Notes title="보이는 높이와 유리벽에서의 이동 폭을 읽는 방법">
        <p>
          금속과 기체가 나뉘는 표면이 유리벽과 만나는 선을 접촉선이라 부릅니다. 눈금 원은 바닥을 내려다본
          모습입니다. 동쪽으로 10 mm 치우친 코일 하나가 있고, 반대편은 서쪽입니다. 반원 24칸과 그 거울상을
          씁니다. 3D의 금속 표면은 칸 사이를 부드럽게 잇습니다.
        </p>
        <p>
          초당 4,500번 바뀌는 교류의 크기를 천천히 키웠다가 줄입니다. 미는 힘은 전류의 제곱에 가깝게
          변합니다. 물결이 한쪽으로 돌아오는 때와 밀어 주는 시점이 맞으면 진폭이 커집니다. 이 현상이
          공진입니다. 천천히 변하는 한 주기를 288번으로 나누고 총 24주기를 계산했습니다.
        </p>
        <p>
          마지막 두 주기 동안 각 위치에서 가장 높은 시점의 높이에서 가장 낮은 시점의 높이를 뺐습니다. 최대와
          평균은 이 차이를 각각 벽에서 집계합니다. 훑은 면적은 평균에 둘레 {n(d.circumference, 2)} mm를 곱해
          중복을 뺀 면적입니다. 순간마다 전하가 남는 면적은 더 작을 수 있습니다.
        </p>
        <p>
          오른쪽 눈금의 이동 폭은 두 주기 각각의 왕복 폭 중 작은 값입니다. 우연히 한 번 크게 움직인 곳을
          걸러냅니다. 마지막 다섯 주기의 칸별 왕복 폭이 달라진 정도는 최대 {n(d.drift, 4)} mm입니다.
          24주기로 장시간 반복을 판단하지 않습니다.
        </p>
        <p>
          백운모는 얇게 갈라지는 광물입니다. 두께 0.025 mm의 띠 두 조각을 가정했습니다. 마주 보는 이음매는
          각 {which >= 2 ? n(d.patch, 2) : "3.00"} mm 구간으로 잡고 양쪽으로 미끄러지기 어렵게 했습니다.
          이음매를 고정하는 수치 조건과 실제 물질의 성질은 아래에서 구분합니다. 영상에서는 이 얇은 층을
          기포나 흐림이 없는 투명한 벽으로 단순화했습니다.
        </p>
      </Notes>
    </>
  )
}

export function Wipe() {
  const [j, set] = useState(light.control[0])
  const [split, move] = useState(52)
  const dirs = ["꺼짐", "비교", "켜짐"] as const
  const [trace, show] = useState(false)
  const a = light.frames[j]
  const x = light.frames.map((v) => v.x)
  const travel = Math.max(...x) - Math.min(...x)
  return (
    <div className="pair center">
      <div className="stack">
        <div className="shutter">
          <img src={view("single-dark0-" + j)} alt="둥근 광원 하나를 끈 같은 시점의 액면" />
          <img
            style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
            src={view("single0-film-" + j)}
            alt="둥근 광원을 켠 같은 액면"
          />
          {trace && (
            <svg role="img" aria-label="영상 96장의 반사광 중심 경로와 현재 중심" viewBox="0 0 1424 800">
              <path
                d="M545 270H880V560H545Z"
                fill="none"
                strokeDasharray="10 8"
                stroke="white"
                strokeWidth="2"
              />
              <polyline points={opticalPath(light.frames)} stroke="#e7662c" strokeWidth="5" fill="none" />
              <circle r={12} cx={a.x} cy={a.y} stroke="#17181a" strokeWidth={3} fill="#fc8d53" />
            </svg>
          )}
          {split > 0 && split < 100 && <div style={{ left: split + "%" }} />}
        </div>
        <div className="row">
          <Choices
            label="원형 광원 상태"
            items={dirs}
            value={split === 0 ? "꺼짐" : split === 100 ? "켜짐" : "비교"}
            onChange={(v) => move(v === "꺼짐" ? 0 : v === "켜짐" ? 100 : 52)}
          />
          <button className="btn quiet" aria-pressed={trace} onClick={() => show(!trace)}>
            {trace ? "궤적 숨기기" : "반사광 궤적"}
          </button>
        </div>
        <Range
          label="왼쪽의 켠 화면"
          min={0}
          max={100}
          value={split}
          display={split + "%"}
          onChange={move}
        />
      </div>
      <div className="stack">
        <h3>같은 액면에서 광원 하나만 바꿉니다</h3>
        <Choices
          label="같은 시점의 비교"
          items={light.control}
          value={j}
          onChange={set}
          format={(k) => n(light.frames[k].time, 3) + " 초"}
        />
        <p>
          왼쪽은 지름 30 mm의 둥근 조명을 더했고, 오른쪽은 그 조명만 껐습니다. 경계를 움직여 보세요. 금속은
          한 덩어리로 이어져 있습니다. 흰 타원은 거울처럼 기운 표면에 비친 조명입니다.
        </p>
        <Figures
          items={[
            ["두 주기의 좌우 폭", n(travel, 1) + " px"],
            ["화면 폭 대비", pc(travel / 1424)],
            ["오른쪽 벽 높이", mm(a.east)],
            ["왼쪽 벽 높이", mm(a.west)],
          ]}
        />
        <p className="small">
          유리 1.25 W의 원본 1,424 × 800 화면입니다. 점선은 분석 영역, 주황 궤적은 켠 화면 96장의 밝은 영역
          중심입니다. 꺼진 쪽에 겹쳐 보이는 선도 켰을 때의 기록입니다.
        </p>
        <Notes title="흰 점을 정한 기준을 바꾸면">
          <p>
            왼쪽 위를 원점으로 가로 545~879, 세로 270~559 픽셀만 읽었습니다. 빨강·초록·파랑이 모두 245보다
            큰 픽셀 중 상하좌우로 1,500개 이상 이어진 영역의 중심을 썼습니다. 테두리에 닿거나 두 개 이상
            검출되면 그 장면은 제외합니다.
          </p>
          <p>
            96장에서 모두 하나가 잡혔습니다. 같은 기준으로 둥근 광원을 끈 세 장에서는 한 번도 검출되지
            않았습니다. 문턱을 {light.thresholds.join(" · ")}로 바꾸면 좌우 폭은 각각{" "}
            {light.spans.map((s) => n(s, 1)).join(" · ")} px입니다. 이 픽셀 값은 화면 표시용 색상입니다.
            광량의 절대 측정에는 쓸 수 없습니다.
          </p>
        </Notes>
      </div>
    </div>
  )
}

const views = ["외관", "압력 경계", "코일", "액면"] as const
export function Cut() {
  const [mode, pick] = useState<(typeof views)[number]>("외관")
  return (
    <div className="stack">
      <Choices label="받침과 용기 살피기" items={views} value={mode} onChange={pick} />
      <Model kind="single" mode={mode} />
      <p className="small">
        {mode === "외관"
          ? "지름 68 mm의 받침 위에 외경 56 mm, 높이 100 mm의 병을 그렸습니다. 위의 검은 덮개는 외장입니다. 기밀 마개와 방호벽은 정해지지 않았습니다."
          : mode === "압력 경계"
            ? "파란 바깥병 안에 황색 내컵이 있습니다. 위에서 보면 컵의 입구는 열려 있습니다. 평형에서 컵 안팎의 기체 압력은 같습니다."
            : mode === "코일"
              ? "아래 72바퀴와 중심에서 10 mm 벗어난 자성 막대입니다. 둘 다 대기 쪽입니다. 받침은 종이 원통을 놓는 조립 모형입니다."
              : "외병을 숨기고 내컵과 금속만 확대합니다. 한 덩어리로 연결된 표면을 옆면·위에서 확인하세요."}
      </p>
    </div>
  )
}
