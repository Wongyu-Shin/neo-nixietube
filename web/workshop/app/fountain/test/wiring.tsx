"use client"
import { useState } from "react"
import { Choices } from "../../ui"
import "./bench.css"
const modes = ["전부", "신호", "코일 A", "코일 B"] as const
const copper = "#ff965b",
  blue = "#82d4f6",
  grey = "#d6d7d6"
const controls = [
  ["D9", "AIN1"],
  ["D10", "AIN2"],
  ["D11", "BIN1"],
  ["D3", "BIN2"],
  ["D7", "SLP"],
  ["D4", "FLT"],
  ["GND", "GND"],
]
function Loops({ y, color, id }: { y: number; color: string; id: string }) {
  return (
    <g transform={"translate(0," + y + ")"} fill={color}>
      <path
        stroke={color}
        fill="none"
        strokeWidth="3.2"
        d="M368 0h11a9 9 0 0 1 18 0a9 9 0 0 1 18 0a9 9 0 0 1 18 0a9 9 0 0 1 18 0h14"
      />
      <text x="417" y="-25" textAnchor="middle">
        {id}
      </text>
      <circle cx="368" r="4" />
      <text x="368" y="21" textAnchor="middle" fontSize="14">
        시작
      </text>
      <text x="465" y="21" textAnchor="middle" fontSize="14">
        끝
      </text>
    </g>
  )
}
export function Wires({ single = false }: { single?: boolean }) {
  const [mode, set] = useState<(typeof modes)[number]>("전부")
  const dim = (i: number) => (mode === "전부" || mode === modes[i] ? 1 : 0.16)
  return (
    <div className="stage pad stack practice">
      <Choices label="배선 강조" items={single ? modes.slice(0, 3) : modes} value={mode} onChange={set} />
      <svg
        viewBox="0 0 510 426"
        role="img"
        className="wiring"
        aria-label={
          single
            ? "Uno와 DRV8833의 제어선 일곱 개, D2 버튼, A 출력에만 직렬 저항 두 개와 고정 코일 하나"
            : "Uno와 DRV8833의 제어선 일곱 개, D2 버튼, 두 출력 회로의 직렬 저항과 코일 연결"
        }
        fontSize="17"
        fontWeight="550"
      >
        <g stroke="#525556" strokeWidth="1.5" fill="#1b1d1e">
          <rect x="4" y="53" width="97" height="320" rx="6" />
          <rect x="159" y="53" width="151" height="320" rx="6" />
        </g>
        <g fill={grey} textAnchor="middle" fontSize="18">
          <text x="52" y="86">
            UNO
          </text>
          <text x="234" y="86">
            DRV8833
          </text>
        </g>
        <g opacity={dim(1)}>
          {controls.map(([pin, label], i) => (
            <g key={pin} transform={"translate(0," + (119 + 34 * i) + ")"} fill={grey}>
              <text x="87" y="6" textAnchor="end">
                {pin}
              </text>
              <text x="172" y="6">
                {label}
              </text>
              <path d="M101 0H159" stroke={i < 2 ? copper : i < 4 ? blue : grey} strokeWidth="2" />
            </g>
          ))}
          <g fill={grey}>
            <text x="19" y="360">
              D2
            </text>
            <text x="132" y="412">
              GND
            </text>
            <path d="M34 373v33h26m0 0l39 -19m0 19h25" fill="none" stroke={grey} strokeWidth="2" />
            <circle cx="60" cy="406" r="3" />
            <circle cx="99" cy="406" r="3" />
            <text x="196" y="15" textAnchor="middle">
              +5 V
            </text>
            <text x="267" y="15" textAnchor="middle">
              0 V
            </text>
            <path d="M196 43v10M267 43v10" stroke={grey} strokeWidth="2" />
            <text x="196" y="37" textAnchor="middle">
              VMotor
            </text>
            <text x="267" y="37" textAnchor="middle">
              GND
            </text>
          </g>
        </g>
        {single ? (
          <>
            <g opacity={dim(2)} fill={copper}>
              <text x="299" y="125" textAnchor="end">
                AOUT1
              </text>
              <text x="299" y="212" textAnchor="end">
                AOUT2
              </text>
              {[352, 437].map((x) => (
                <g key={x}>
                  <rect
                    x={x - 17}
                    y={103}
                    width={34}
                    height={32}
                    rx={3}
                    stroke={copper}
                    strokeWidth={2}
                    fill="none"
                  />
                  <text x={x} y={93} textAnchor="middle">
                    4.7 Ω
                  </text>
                  <text x={x} y={156} textAnchor="middle" fontSize={15}>
                    5 W
                  </text>
                </g>
              ))}
              <path
                d="M310 119H335M369 119H420M454 119H490V206H465M368 206H310"
                stroke={copper}
                strokeWidth={2.3}
                fill="none"
              />
              <Loops color={copper} y={206} id="85회" />
            </g>
            <g fill={grey}>
              <text x="299" y="277" textAnchor="end">
                BOUT1
              </text>
              <text x="299" y="345" textAnchor="end">
                BOUT2
              </text>
              <text x="334" y="277">
                연결하지 않음
              </text>
              <text x="334" y="345">
                연결하지 않음
              </text>
            </g>
          </>
        ) : (
          <>
            {[0, 1].map((k) => (
              <g key={k} opacity={dim(k + 2)} fill={k ? blue : copper}>
                <text x="299" y={k ? 277 : 125} textAnchor="end">
                  {k ? "B" : "A"}OUT1
                </text>
                <text x="299" y={k ? 345 : 212} textAnchor="end">
                  {k ? "B" : "A"}OUT2
                </text>
                <rect
                  x="321"
                  y={k ? 254 : 102}
                  width="29"
                  height="32"
                  rx="3"
                  stroke={k ? blue : copper}
                  strokeWidth="2"
                  fill="none"
                />
                <text x="335" y={k ? 246 : 93} textAnchor="middle" fontSize="15">
                  4.7 Ω
                </text>
                <path
                  d={
                    k
                      ? "M310 271H321M350 271H368M465 271H490V339H465M368 339H310"
                      : "M310 119H321M350 119H368M465 119H490V206H465M368 206H310"
                  }
                  fill="none"
                  stroke={k ? blue : copper}
                  strokeWidth="2.3"
                />
              </g>
            ))}
            <g opacity={dim(2)}>
              <Loops color={copper} y={119} id="동쪽" />
              <Loops color={copper} y={206} id="서쪽" />
            </g>
            <g opacity={dim(3)}>
              <Loops color={blue} y={271} id="북쪽" />
              <Loops color={blue} y={339} id="남쪽" />
            </g>
          </>
        )}
      </svg>
      <p className="small">
        {
          [
            "단자 이름으로 연결합니다. 그림은 전기적 연결을 보여 주며 실제 핀 배열은 기판 인쇄를 따릅니다.",
            "D2와 GND 사이 버튼은 누르는 동안만 연결됩니다. D4는 Uno의 내부 풀업으로 FLT를 읽습니다.",
            single
              ? "A에 저항 두 개와 고정 코일 한 개를 직렬로 잇습니다. 매단 고리에는 전원선이 없습니다."
              : "동서 두 코일의 끝과 끝을 잇습니다. 두 코일에 반대 방향의 전류가 흐릅니다.",
            "북쪽과 남쪽 코일의 끝과 끝을 잇습니다. A와 B의 출력을 서로 연결하거나 접지하면 안 됩니다.",
          ][modes.indexOf(mode)]
        }
      </p>
    </div>
  )
}
