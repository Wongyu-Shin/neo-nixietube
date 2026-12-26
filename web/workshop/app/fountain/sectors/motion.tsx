"use client"
import { useState, useEffect, useRef } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import { Model } from "../../model"
import { cases, names, mm, micro, direction, point, radial, strip, timeAt } from "./values"

function Track({ index, tick, full }: { index: number; tick: number; full: boolean }) {
  const v = cases[index],
    scale = full ? 117 / 11.5 : 440
  const xy = (t: number) => {
    const [x, y] = v.xy[(t + 96) % 96]
    return point(x * scale, y * scale)
  }
  const [x, y] = xy(tick)
  const trail = Array.from({ length: 16 }, (_, i) => xy(tick - i))
  const [nowX, nowY] = v.xy[tick]
  return (
    <div className="scMap">
      <svg
        viewBox="0 0 340 335"
        role="img"
        aria-label={"위에서 본 두 벽면과 무게중심 궤적, " + direction(v.row.turns)}
      >
        <circle cx="170" cy="163" r="117" fill="#23292b" />
        {full && (
          <circle
            cx={170 + scale * 10}
            cy="163"
            r={scale * 4.75}
            fill="#f47c32"
            fillOpacity=".12"
            stroke="#dc784e"
            strokeDasharray="4 4"
          />
        )}
        {v.fraction.map((w, i) => {
          const rise = v.rise[tick][i]
          return (
            <g key={i}>
              <path d={strip(i, 128)} stroke={w > 0.5 ? "#7cdad6" : "#64686a"} strokeWidth="7" />
              {w > 0 && w < 1 && <path d={strip(i, 128)} stroke="#f5eee5" strokeWidth="1.1" />}
              <path d={strip(i, 116)} stroke="#444c4c" strokeWidth="7" />
              <path d={strip(i, 116)} stroke="#fd9759" strokeWidth={Math.min(1, v.width[i] / 0.14) * 9} />
              {Math.abs(rise) > 0.001 && (
                <path
                  d={strip(i, 106 + Math.min(10, Math.max(-10, rise * 22)))}
                  stroke="#faf7ee"
                  strokeWidth="1.7"
                />
              )}
            </g>
          )
        })}
        <g stroke="#65706f" fill="none" strokeDasharray="3 4">
          <path d="M80 163h180M170 73v180" />
          {!full && [44, 88].map((r) => <circle key={r} r={r} cx={170} cy={163} />)}
        </g>
        {v.row.width > 0 &&
          [0, Math.PI].map((offset) => {
            const a = (v.row.axis * Math.PI) / 180 + offset
            return (
              <path
                key={offset}
                d={"M" + radial(a, 94) + "L" + radial(a, 136)}
                stroke="#90dfd4"
                strokeWidth="2"
              />
            )
          })}
        <polyline
          points={v.xy.map((_, i) => xy(i)).join(" ")}
          fill="none"
          stroke="#d9b097"
          strokeWidth={full ? 1 : 1.6}
        />
        {trail.slice(1).map(([a, b], i) => (
          <circle key={i} cx={a} cy={b} r={4 * (1 - i / 17)} fill="#ff944d" opacity={1 - i / 16} />
        ))}
        <circle cx={x} cy={y} r={full ? 3 : 5} stroke="#161819" strokeWidth="1.6" fill="#ff9954" />
        <g fill="#f6f0e7" textAnchor="middle" fontSize="14">
          <text x={170} y={18}>
            북쪽
          </text>
          <text x={170} y={320}>
            남쪽
          </text>
          <text x={321} y={168}>
            동
          </text>
          <text x={19} y={168}>
            서
          </text>
        </g>
      </svg>
      <div className="scScale">{full ? "컵 반지름 11.5 mm" : "점선 간격 0.10 mm"}</div>
      <div className="scXY">
        <span>동쪽 {signed(nowX, 3)} mm</span>
        <span>북쪽 {signed(nowY, 3)} mm</span>
      </div>
    </div>
  )
}

const modes = ["금속만", "액면", "외관", "코일"] as const
export function Motion() {
  const [index, change] = useState(0)
  const [mode, show] = useState<(typeof modes)[number]>("금속만")
  const [full, setFull] = useState(0)
  const [tick, setTick] = useState(0)
  const [playing, play] = useState(false)
  const frame = useRef(0)
  const track = cases[index],
    v = track.row
  function seek(j: number) {
    play(false)
    frame.current = j
    setTick(j)
  }
  useEffect(() => {
    if (!playing) return
    const start = performance.now() - (frame.current / 24) * 1000
    let raf = 0
    const step = (t: number) => {
      frame.current = Math.floor(Math.max(0, t - start) * 0.024) % 96
      setTick(frame.current)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing])
  return (
    <>
      <Choices
        label="두 띠와 코일의 배치"
        items={[0, 1, 2, 3, 4]}
        value={index}
        onChange={change}
        format={(i) => names[i]}
      />
      <div className="scDemo">
        <div className="stack">
          <Choices label="한 코일의 원통" items={modes} value={mode} onChange={show} />
          <Model kind="sectors" mode={mode} turn={index * 96 + tick} />
          <div className="row">
            <button type="button" className="btn" onClick={() => play(!playing)}>
              {playing ? "멈춤" : "두 주기 재생"}
            </button>
            {[0, 12, 24, 36].map((s, i) => (
              <button key={s} type="button" className="btn quiet" onClick={() => seek(48 + s)}>
                {["시작", "¼", "½", "¾"][i]}
              </button>
            ))}
          </div>
          <Range
            label="계산한 두 주기"
            min={0}
            max={95}
            value={tick}
            onChange={seek}
            display={n(timeAt(index, tick), 4) + " 초"}
          />
        </div>
        <div className="stack">
          <Choices
            label="무게중심 눈금"
            items={[0, 1]}
            value={full}
            onChange={setFull}
            format={(a) => (a ? "컵과 같은 축척" : "중심 확대")}
          />
          <Track index={index} tick={tick} full={!!full} />
          <p className="small">
            큰 고리는 위에서 본 벽입니다. 청록은 코팅, 회색은 유리, 주황 띠는 벽에서 왕복 폭이 클수록
            굵습니다. 안쪽 흰 선은 평소보다 높은 곳에서 바깥으로 휩니다. 가운데 주황 점만 확대해 볼 수
            있습니다.
          </p>
        </div>
      </div>
      <div className="stack" data-result="sector" aria-live="polite">
        <Figures
          items={[
            ["무게중심", direction(v.turns)],
            ["긴 반지름", mm(v.major)],
            ["짧은 반지름", mm(v.minor)],
            ["벽의 최대 폭", micro(v.peak)],
            ["벽의 평균 폭", micro(v.mean)],
            ["매번 10 µm 이상", Math.round(v.active * v.arcs) + " / 47곳"],
          ]}
        />
        <p>
          {
            [
              "코일과 두 띠가 어긋난 배치입니다. 아래의 고정 코일이 한 방향으로 밀어도, 물결은 서로 다른 두 방향에서 시간 차를 두고 반응합니다.",
              "두 띠의 위치만 거울처럼 뒤집었습니다. 같은 시간에 동쪽 좌표는 같고 북쪽 좌표의 부호가 바뀝니다.",
              "띠의 가운데와 코일을 한 줄에 맞췄습니다. 북쪽과 남쪽의 운동이 대칭이라 무게중심의 남북 이동이 사라집니다.",
              "두 띠를 벗긴 대조 조건입니다. 출발 각도와 속도를 고정한 비교라, 유리만 놓고 주파수를 달리 고른 영상과 값이 다릅니다.",
              "띠는 +30°에 두고 전압과 전류의 순간값을 제한했습니다. 무게중심은 작은 타원을 그리지만 벽에서는 가장 큰 이동도 1 µm가 안 됩니다.",
            ][index]
          }
        </p>
        <p className="small">
          순간 전류 {n(v.peakA, 2)} A, 전압의 계산 상한 {n(v.boundV, 2)} V, 구리와 합금의 발열{" "}
          {n(v.total, 3)} W입니다. 코일을 이루는 선과 끝선은 합쳐 6.30 m입니다. 3D에서 얇은 코팅은 투명하게
          두었습니다. GLB에는 처음 조건의 첫 장면이 담깁니다.
        </p>
      </div>
    </>
  )
}
