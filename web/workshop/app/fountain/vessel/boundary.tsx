"use client"
import { useState } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n } from "../../paths"
import { Model } from "../../model"
import { loadAt, reaches } from "./limits"
import series from "../../data/baseplate.json"

const modes = ["외관", "액면", "바닥", "한 코일"] as const
export function Body() {
  const [mode, set] = useState<(typeof modes)[number]>("외관"),
    [amount, change] = useState(100)
  return (
    <div className="pair center">
      <Model kind="rod" mode={mode} amount={amount} />
      <div className="stack">
        <Choices label="몸체에서 볼 부분" items={modes} value={mode} onChange={set} />
        {mode === "외관" ? (
          <>
            <h3>압력을 받는 부품을 장식에서 분리합니다</h3>
            <p>
              바닥 위로 투명 원통 한 개만 보입니다. 맨 아래의 목재와 검은 덮개는 코일을 가립니다. 은빛 띠는
              맨 아래 몇 mm를 채운 금속입니다. 위쪽은 기체 공간입니다.
            </p>
            <Figures
              items={[
                ["원통 외경 × 높이", "30 × 75 mm"],
                ["받침 지름", "68 mm"],
                ["가정한 안지름", "26 mm"],
                ["합금 20 g의 평균 깊이", n(series.flow.height, 2) + " mm"],
              ]}
            />
            <p className="small">
              기성품을 닮게 그린 외관 목표입니다. 봉입부와 방호 구조의 제작도는 제공하지 않습니다. 유리의
              위쪽을 마감하는 방법도 정해지지 않았습니다.
            </p>
          </>
        ) : mode === "액면" ? (
          <>
            <h3>하나로 이어진 표면</h3>
            <p>
              움직이기 전의 표면장력과 중력을 맞춰 단면을 구했습니다. 금속이 유리를 잘 적시지 않아 벽
              가까이에서 아래로 구부러집니다. 회전하기 시작하면 가운데가 낮아질 수 있습니다.
            </p>
            <p>
              3D에서는 안을 보기 쉽게 유리를 옅게 표시합니다. 위의 정지 화면은 같은 단면과 형상에서 빛의
              반사와 굴절을 계산했습니다. 금속 자체에 빛을 넣지 않았습니다.
            </p>
          </>
        ) : mode === "바닥" ? (
          <>
            <h3>같은 높이의 고정 코일 네 개</h3>
            <p>
              네 막대의 끝을 한 평면에 둡니다. 이 평면에서 금속까지가 구동 거리입니다. 실패 윗면까지 0.8 mm,
              공극 0.4 mm, 장식판 1.8 mm, 가정한 유리 바닥 2 mm를 더하면 5 mm가 됩니다.
            </p>
            <p className="note">
              유리를 벗긴 상태입니다. 이 받침에 감압 용기를 올려 지지할 강도나 내열성은 검증하지 않았습니다.
            </p>
          </>
        ) : (
          <>
            <h3>심을 교체할 수 있는 이유</h3>
            <Range
              label="한 코일 분해"
              min={0}
              max={100}
              value={amount}
              onChange={change}
              display={amount + "%"}
            />
            <p>
              감은 구리선과 실패를 위로 빼면 검은 막대만 남습니다. 막대는 자기장이 통과하기 쉬운 세라믹인
              페라이트입니다. 같은 크기의 수지 심을 끼워 효과를 따로 잴 수 있습니다.
            </p>
            <small>
              아래 고리판은 감은 선을 받칩니다. 두 선은 바깥 홈을 지납니다. 분리 그림에서는 그 선의 끝을
              생략했습니다.
            </small>
          </>
        )}
      </div>
    </div>
  )
}

const configurations = ["열린 컵", "단일 앰플", "컵과 외부 용기"] as const
export function Pressure({ oneCoil = false }: { oneCoil?: boolean } = {}) {
  const [item, pick] = useState<(typeof configurations)[number]>(oneCoil ? "컵과 외부 용기" : "단일 앰플"),
    [setting, choose] = useState(4)
  const open = item === configurations[0],
    double = item === configurations[2]
  const p = open ? 760 : setting,
    d = oneCoil ? (double ? 27 : 23) : double ? 60 : 26
  const cap = oneCoil ? (double ? 100 : 25) : double ? Math.PI * 3 * 3 * 10 : 30
  const a = loadAt(p, d, cap)
  const glass = "#b8d7dc",
    red = "#ff9159",
    blue = "#7ed5d0"
  const active = double ? red : glass,
    inner = !open && !double
  const air = p === 760 ? "#252a2a" : "#183a3b"
  return (
    <div className="board">
      <div className="stage pad">
        <svg
          viewBox="0 0 478 340"
          role="img"
          aria-label={
            item +
            " 단면. " +
            (open
              ? "압력 차이 없음"
              : double
                ? "컵 안팎이 통하고 바깥 용기에 압력 차이가 걸립니다."
                : "앰플 자체가 압력을 받습니다.")
          }
          className="rodChart"
        >
          <rect x="7" y="4" width="464" height="328" rx="11" fill="#252a2a" />
          {double && (
            <g stroke={active} strokeWidth="6">
              <rect x="149" y="37" width="180" height="214" rx="9" fill={air} />
              <path d="M142 35H336" strokeWidth="11" />
            </g>
          )}
          <g transform={double ? "translate(0 -4)" : ""}>
            <path
              d="M192 94V221Q192 236 207 236H271Q286 236 286 221V94"
              stroke={inner ? red : glass}
              strokeWidth="5"
              fill={air}
            />
            {inner && (
              <path d="M192 97Q192 85 206 85H272Q286 85 286 97" stroke={red} strokeWidth="5" fill={air} />
            )}
            <path d="M195 220Q239 207 283 220Q283 233 271 233H207Q195 233 195 220" fill="#d8dee2" />
            {double &&
              [202, 276].map((x, i) => (
                <path
                  key={x}
                  d={
                    i
                      ? "M305 102V79Q305 58 284 58Q263 58 263 79V106m-6 -7 6 7 6 -7"
                      : "M213 106V79Q213 58 192 58Q171 58 171 79V102m-6 -7 6 7 6 -7"
                  }
                  fill="none"
                  stroke={blue}
                  strokeWidth={1.8}
                />
              ))}
            <text x="239" y="157" textAnchor="middle" fill={blue}>
              {p} Torr
            </text>
            <text x="239" y="181" textAnchor="middle" fill="#eee">
              {p === 760 ? "1기압" : "절대압"}
            </text>
          </g>
          <g fill="#f2f0e9" textAnchor="middle">
            <text x="73" y="71">
              바깥 공기
            </text>
            <text x="73" y="94">
              760 Torr
            </text>
            <text x="404" y="92" fill={open ? blue : red}>
              {open ? "압력 같음" : "압력 경계"}
            </text>
            {!open && (
              <path d={"M403 103L" + (double ? 329 : 286) + " 125"} stroke={red} strokeWidth={1.5} />
            )}
          </g>
          {p !== 760 &&
            [1, -1].map((i) => (
              <g
                key={i}
                transform={"translate(" + (239 + i * (double ? 94 : 50)) + " 174) scale(" + i + " 1)"}
                stroke={red}
                fill="none"
                strokeWidth="2.5"
              >
                <path d="M52 0H7m11 -7 -11 7 11 7M52 22H7m11 -7 -11 7 11 7" />
              </g>
            ))}
          <rect x="126" y="266" width="226" height="51" rx="8" fill="#3e3d39" />
          {(oneCoil ? [277] : [189, 289]).map((x) => (
            <g key={x}>
              <rect x={x - 15} y="271" width="30" height="41" rx="2" fill="#181919" />
              {[280, 286, 292, 298].map((y) => (
                <path key={y} d={"M" + (x - 26) + " " + y + "h52"} stroke="#cf834e" strokeWidth="4" />
              ))}
            </g>
          ))}
          <text x={oneCoil ? 192 : 239} y="294" textAnchor="middle" fill="#fff">
            공기
          </text>
          <path d="M14 291H120" stroke={blue} strokeDasharray="4 3" />
          <text x="20" y="282" fill={blue}>
            고정 코일
          </text>
        </svg>
        <small>
          대기와 통하는 받침은 그대로 두고 압력을 감당하는 경계만 바꾼 개념도입니다. 치수와 밸브는
          생략했습니다.
        </small>
      </div>
      <div className="pad" data-result="pressure">
        <Choices label="압력을 받는 구조" items={configurations} value={item} onChange={pick} />
        {open ? (
          <p>
            컵 뚜껑을 열어 두면 정지한 공기가 안팎에서 같이 누릅니다. 가정에서 물과 눈금을 비교할 때 쓰는
            조건입니다. 열린 상태에서는 합금과 방전을 시험하지 않습니다.
          </p>
        ) : (
          <>
            <h3>기체의 절대압</h3>
            <Choices
              label="용기 안의 절대압"
              items={[1, 4, 100, 380, 760]}
              value={p}
              onChange={choose}
              format={(x) => x + " Torr"}
            />
            <p>
              {double
                ? "열어 둔 컵의 안팎이 평형에 이르면 컵 유리에 걸리는 기체 차압은 0에 가깝습니다. 바깥 용기가 차압을 받습니다."
                : oneCoil
                  ? "바닥과 옆벽, 봉입부가 압력 차를 감당해야 합니다. 23 mm는 가상의 원통 안지름입니다. 일반 내컵에 마개를 달아 감압할 수 있다는 뜻은 아닙니다."
                  : "안지름 26 mm 원통의 바닥과 봉입부, 옆벽이 안팎 차이를 함께 감당합니다."}
            </p>
          </>
        )}
        <Figures
          items={[
            ["안팎의 압력 차", n(a.delta, 2) + " kPa"],
            ["대기압 대비", n(a.percent, 2) + "%"],
            ["지름 " + d + " mm에 걸리는 힘", n(a.force) + " N"],
            ["Δp × " + n(cap, 0) + " mL", n(a.scale, 2) + " J"],
          ]}
        />
        <small>
          힘은 압력 차에 원의 면적을 곱한 값입니다. ΔpV는 빈 용기의 규모를 비교하는 수치입니다.{" "}
          {oneCoil
            ? double
              ? "27 mm는 병 입구를 기준으로 잡은 지름입니다. 실제 마개에 걸리는 힘은 밀봉선의 지름으로 구합니다. 100 mL는 외병의 공칭 용량입니다."
              : "25 mL는 크기를 비교하기 위한 가정입니다. 안지름과 용량이 같아도 일반 내컵과 저압용 앰플의 정격은 다릅니다."
            : double
              ? "바깥 통의 유효 공간을 내경 60 mm, 높이 100 mm인 원통으로 가정했습니다."
              : "30 mL는 비교용 용량입니다. 외관 그림의 유리 내부 부피는 별도로 확인합니다."}{" "}
          파편 에너지나 안전 한계로 쓸 수 없습니다.
        </small>
      </div>
    </div>
  )
}

export function Contact() {
  const [mass, choose] = useState(20),
    [bore, resize] = useState(26)
  const all = series.puddles.filter((q) => q.mass === mass)
  const X = (x: number) => 222 + 8 * x,
    Y = (y: number) => 159 - 8 * y
  return (
    <div className="board">
      <div className="stage pad">
        <svg
          viewBox="0 0 444 207"
          className="rodChart"
          role="img"
          aria-label="같은 양의 금속을 넓은 수평 바닥에 놓았을 때의 두 접촉각과 벽의 위치"
        >
          <path d="M34 159H430" stroke="#f4f3eb" strokeWidth={2} />
          {[0, 5, 10].map((y) => (
            <g key={y} transform={"translate(0 " + Y(y) + ")"}>
              <path d="M34 0H430" stroke="#717878" strokeDasharray="3 4" />
              <text fill="#c9c9c7" x="10" y="5">
                {y}
              </text>
            </g>
          ))}
          {all.map((a, i) => {
            const trace = [
              ...a.points.map(([r, h]) => [X(-r), Y(h)]).reverse(),
              ...a.points.map(([r, h]) => [X(r), Y(h)]),
            ]
            const color = i ? "#e8a66e" : "#80dcd7"
            return (
              <path
                key={a.angle}
                d={"M" + trace.map((p) => p.join(" ")).join("L")}
                fill={color}
                fillOpacity=".16"
                stroke={color}
                strokeWidth="2.4"
              />
            )
          })}
          <path
            d={
              "M" +
              X(-bore / 2) +
              " 32V164M" +
              X(bore / 2) +
              " 32V164M" +
              X(-bore / 2) +
              " 39H" +
              X(bore / 2)
            }
            stroke="#f5f3e9"
            strokeWidth="1.75"
          />
          <g textAnchor="middle" fill="#f5f3e9">
            <text x="222" y="24">
              벽 사이 {bore} mm
            </text>
            <text x="222" y="190">
              가로와 세로가 같은 척도　/　mm
            </text>
          </g>
        </svg>
        <small>
          금속을 가운데에 놓았다고 가정합니다. 세로선 밖으로 나온 부분은 벽 때문에 모양이 바뀔 자리입니다.
          벽이 있는 해는 아래에서 따로 계산합니다.
        </small>
      </div>
      <div className="pad">
        <Choices
          label="합금 질량 선택"
          items={[...new Set(series.puddles.map((v) => v.mass))]}
          value={mass}
          onChange={choose}
          format={(x) => n(x, x % 1 ? 1 : 0) + " g"}
        />
        <Range label="안지름" value={bore} onChange={resize} min={14} max={46} display={bore + " mm"} />
        {all.map((q, i) => (
          <div key={q.angle} className="bandCard" style={{ borderColor: i ? "#d58337" : "#41a7a5" }}>
            <strong>
              {q.angle}°　{reaches(q.foot, q.radius, bore)}
            </strong>
            <p>
              바닥 폭 {n(2 * q.foot, 2)} mm, 최대 폭 {n(2 * q.radius, 2)} mm
              <br />
              정점 높이 {n(q.height, 2)} mm, 최대 폭 높이 {n(q.shoulder, 2)} mm
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
