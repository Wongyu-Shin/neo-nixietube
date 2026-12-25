"use client"
import { useState } from "react"
import { Range, Choices, Figures } from "../ui"
import { number as n } from "../paths"
import { cases, type Gas, ignition, inventory, gasVolumes } from "./charge"

export function science(v: number, d = 2) {
  if (!v) return "0"
  if (Math.abs(v) >= 0.01 && Math.abs(v) < 10000) return n(v, d)
  const e = Math.floor(Math.log10(Math.abs(v)))
  return (
    <>
      {n(v / 10 ** e, d)} × 10<sup>{e}</sup>
    </>
  )
}
const samples = ["공기", "질소 중 100 ppm", "질소 중 1 ppm", "직접 지정"] as const
export function Atmosphere() {
  const [t, set] = useState(4)
  const [kind, choose] = useState<(typeof samples)[number]>(samples[0])
  const [user, change] = useState(1)
  const [days, time] = useState(30)
  const ppm = kind === samples[0] ? 209500 : kind === samples[1] ? 100 : kind === samples[2] ? 1 : user
  const [container, select] = useState<keyof typeof gasVolumes>("기성관 가정")
  const g = inventory(t, ppm, days, 0.5, gasVolumes[container])
  return (
    <>
      <div className="board">
        <div className="pad stage">
          <svg
            className="vesselPlot"
            viewBox="0 0 550 290"
            role="img"
            aria-label="바깥 대기와 안쪽 기체가 유리 벽을 누르는 압력"
          >
            <defs>
              <linearGradient id="liquidFoot">
                <stop stopColor="#494e57" />
                <stop offset=".35" stopColor="#e9e9e1" />
                <stop offset=".7" stopColor="#7b858e" />
                <stop offset="1" stopColor="#dcdad2" />
              </linearGradient>
            </defs>
            <path
              d="M182 16V188A93 93 0 0 0 368 188V16"
              stroke="#90c6e5"
              strokeWidth="14"
              fill="#99ccee0a"
            />
            <path d="M189 198Q275 173 361 198C345 303 205 303 189 198" fill="url(#liquidFoot)" />
            <text x="275" y="51" textAnchor="middle" fill="#badefb">
              기체 공간
            </text>
            <text x="275" y="121" textAnchor="middle" fontSize="24" fontWeight="700">
              {n(t, t < 1 ? 1 : 0)} Torr
            </text>
            <text x="275" y="151" textAnchor="middle">
              {n(g.volume, 2)} mL
            </text>
            <text x="275" y="226" textAnchor="middle" fill="#111" fontWeight="670">
              금속
            </text>
            {[-1, 1].map((s) => (
              <g key={s} transform={"translate(275,0) scale(" + s + ",1)"}>
                {[83, 121, 159].map((y) => (
                  <g key={y}>
                    <path d={"M242 " + y + "H119"} stroke="#f79059" strokeWidth="4" />
                    <path d={"M107 " + y + "l17 -9v18Z"} fill="#f79059" />
                    {t > 0 && (
                      <path
                        d={"M" + (84 - (t / 760) * 35) + " " + y + "H84"}
                        stroke="#83d0ee"
                        strokeWidth="15"
                        strokeOpacity={Math.min(1, t / 760 + 0.12)}
                      />
                    )}
                  </g>
                ))}
              </g>
            ))}
            <text x="37" y="51" fill="#ffa06d">
              바깥 760 Torr
            </text>
          </svg>
          <Figures
            items={[
              ["안팎 압력 차이", n(g.dP, 2) + " kPa"],
              ["대기압 대비", n((g.dP / 101.325) * 100, 2) + "%"],
              ["산소 분압", <>{science(g.partial, 3)} Torr</>],
              ["산화물 환산 두께", <>{science(g.oxide, 3)} nm</>],
            ]}
          />
          <small>
            그림은 압력 방향을 보여 줍니다. 위아래 힘이 상쇄돼도 유리 벽에 작용하는 압력은 남습니다. 두께는
            갇힌 산소를 모두 소모한 경우의 면적 평균입니다.
          </small>
        </div>
        <div className="pad">
          <h3>같은 압력, 다른 산소량</h3>
          <Choices
            label="기체가 들어가는 공간"
            items={["기성관 가정", "짧은 원통"] as const}
            value={container}
            onChange={select}
          />
          <Choices label="안쪽 기체" items={samples} value={kind} onChange={choose} />
          {kind === "직접 지정" && (
            <Range
              label="산소 농도"
              min={-2}
              max={5}
              step={0.1}
              value={Math.log10(user)}
              display={n(user, 2) + " ppm"}
              onChange={(v) => change(10 ** v)}
            />
          )}
          <Choices
            label="압력 예시"
            items={[0.1, 4, 16, 100, 760]}
            value={t}
            onChange={set}
            format={(k) => k + " Torr"}
          />
          <Range
            label="내부 절대압"
            min={0}
            max={760}
            value={t}
            step={0.1}
            display={n(t, 1) + " Torr"}
            onChange={set}
          />
          <p>
            바깥 기압을 760 Torr로 놓습니다. 1 ppm은 기체 분자 백만 개 중 하나입니다. 짧은 원통으로 바꾸면
            안에 든 산소량은 줄지만, 같은 압력에서는 유리벽의 단위 면적당 하중이 같습니다.
          </p>
          <Range
            label="별도 누설 예산 기간"
            min={1}
            max={365}
            value={days}
            display={days + "일"}
            onChange={time}
          />
          <p className="note">
            밖에서 추가로 들어온 공기만으로 산화물 0.5 nm에 해당하는 산소를 공급하는 평균 누설률은 약{" "}
            <strong>{science(g.allowed)} mbar·L/s</strong>입니다.
          </p>
          <small>
            0.5 nm는 비교를 위해 정한 산소량입니다. 특정 유리관의 합격 기준이나 발광을 보장하는 한계가
            아닙니다.
          </small>
        </div>
      </div>
    </>
  )
}
const titles = {
  floor: "전위차부터 부족합니다",
  weak: "이 압력에서는 계산한 경로가 짧습니다",
  outside: "계수 범위 밖의 경로가 남습니다",
  candidate: "이온화가 가능한지 실험할 조건입니다",
}
const detail = {
  floor:
    "가정한 전하량으로는 이 모형에서 압력을 바꿔도 필요한 전압에 닿지 않습니다. 먼저 유리의 잔류 전하를 측정합니다.",
  weak: "유효 범위를 벗어난 구간에 낙관적인 값을 넣어도 추적한 경로 중 문턱을 넘는 경우가 없습니다.",
  outside:
    "계수를 쓸 수 있는 구간만으로는 부족하고, 나머지를 가장 유리하게 잡으면 결론이 달라집니다. 점화 판정을 보류합니다.",
  candidate:
    "적어도 한 경로에서 유효 구간만 더한 값이 문턱을 넘었습니다. 전자 공급, 표면 손실과 실제 빛의 지속 시간은 광학 시험으로 확인해야 합니다.",
}

export function Spark() {
  const [id, choose] = useState(1),
    [q, charge] = useState(10),
    [gas, fill] = useState<Gas>("N2"),
    [p, set] = useState(4),
    [gamma, adjust] = useState(0.01)
  const row = cases[id]
  const r = ignition(row, p, q, gas, gamma)
  const x = (u: number) => 382 + (u - 9) * 105
  const y = (z: number) => 314 - (z - row.z) * 105
  const map = (nodes: number[][]) =>
    nodes.map(([a, b]) => x(a).toFixed(2) + "," + y(b).toFixed(2)).join(" ")
  const zz = map(row.wet.filter((a) => a[0] > 5.1))
  const selected = row.lines[r.best.i]
  const preset = () => {
    set(16)
    fill("N2")
    charge(30)
    choose(1)
    adjust(0.01)
  }
  return (
    <div>
      <div className="board">
        <div className="stage pad">
          <div className="row">
            <span className="index">안쪽 벽의 단면</span>
            <small>+ 유리　− 금속 가정</small>
          </div>
          <svg
            viewBox="0 0 600 409"
            className="vesselPlot"
            role="img"
            aria-label={"유리벽의 " + n(row.diff, 2) + " mm 띠에서 금속으로 연결되는 전기장 경로"}
          >
            <defs>
              <clipPath id="wedge">
                <rect x="13" y="6" width="570" height="381" rx="4" />
              </clipPath>
              <linearGradient id="alloyTrack">
                <stop stopColor="#565d67" />
                <stop offset=".45" stopColor="#d6d9da" />
                <stop offset="1" stopColor="#889299" />
              </linearGradient>
            </defs>
            <g clipPath="url(#wedge)">
              <path d="M382 5H592V394H382Z" fill="#95cbea26" stroke="#609bc6" />
              <polygon points={zz + " 382,395 0,395 0,260"} fill="url(#alloyTrack)" />
              <polyline points={zz} fill="none" stroke="white" strokeWidth="2" />
              {q > 0 && (
                <>
                  <path stroke="#ff9d64" strokeWidth="7" d={"M382 314V" + y(row.z + row.diff)} />
                  {row.lines.map(
                    (l, j) =>
                      j % 3 === 0 && (
                        <polyline
                          key={j}
                          points={map(l.xy)}
                          fill="none"
                          stroke="#f49b6e"
                          opacity=".5"
                          strokeWidth="1.4"
                        />
                      ),
                  )}
                  <polyline points={map(selected.xy)} fill="none" stroke="#ffe7a0" strokeWidth="3" />
                </>
              )}
              <circle r="6" cx="382" cy="314" fill="#fff" />
            </g>
            <text x="31" y="49">
              저압 기체
            </text>
            <text x="481" y="48" textAnchor="middle" fill="#c5e4f3">
              유리 2 mm
            </text>
            <text x="408" y="290" fill="#ffb38e">
              {n(row.diff, 2)} mm
            </text>
            <text x="39" y="349" fill="#131313" fontWeight="650">
              갈륨 합금
            </text>
            <path d="M32 99v8h105v-8" fill="none" stroke="#e5e5e5" strokeWidth="2" />
            <text x="83" y="95" textAnchor="middle">
              1 mm
            </text>
          </svg>
          <small>
            주황색은 전하가 남은 자리와 전기장의 방향입니다. 밝은 선은 계산에서 고른 경로입니다. 빛이나
            전자의 실제 궤적을 그린 선이 아닙니다.
          </small>
          <Figures
            items={[
              ["최대 전위차", n(r.V, 1) + " V"],
              ["띠에 남은 총전하", n(r.pC / 1000, 3) + " nC"],
              ["필요한 전위차 하한", n(r.vmin) + " V"],
              ["필요한 표면전하 하한", n(r.floor) + " µC/m²"],
            ]}
          />
          <div aria-live="polite">
            <h3>{titles[r.state]}</h3>
            <p>{detail[r.state]}</p>
          </div>
        </div>
        <div className="pad">
          <h3>물러난 뒤에 남는 전하</h3>
          <Choices
            items={[0, 1, 2]}
            value={id}
            label="접촉선이 쓴 높이"
            onChange={choose}
            format={(k) => n(cases[k].diff, 2) + " mm"}
          />
          <Range
            label="유리의 표면전하 가정"
            min={0}
            max={150}
            step={0.5}
            value={q}
            display={n(q) + " µC/m²"}
            onChange={charge}
          />
          <p className="small">
            합금이 {row.t}초 동안 돌고 {row.period - row.t}초 동안 감속합니다. 벽을 전혀 쓸지 않는
            조건에서는 새로 남는 띠의 전하도 0으로 봅니다.
          </p>
          <Choices
            items={["N2", "air"] as const}
            label="이온화 계수 선택"
            value={gas}
            onChange={fill}
            format={(k) => (k === "N2" ? "질소" : "공기")}
          />
          <Range
            label="기체 압력"
            min={0.5}
            max={60}
            step={0.5}
            value={p}
            display={n(p) + " Torr"}
            onChange={set}
          />
          <h4>2차 전자 방출 계수 γ</h4>
          <Choices items={[0.001, 0.01, 0.1]} label="2차 전자 방출 계수" value={gamma} onChange={adjust} />
          <small>
            표면으로 돌아오는 양이온 등이 다음 전자를 얼마나 잘 내보내는지 나타냅니다. 이 값도 시료
            가정입니다.
          </small>
          <button type="button" className="btn quiet" onClick={preset}>
            질소 16 Torr · 30 µC/m²로 비교
          </button>
          <Figures
            items={[
              ["유효 구간 적분", n(r.best.known, 2)],
              ["필요한 적분값", n(r.required, 2)],
              ["고른 경로의 길이", n(r.best.mm, 3) + " mm"],
              ["계수 범위 안의 길이", n(r.best.covered * 100, 0) + "%"],
            ]}
          />
          <p className="small">
            유효 구간에서 이온화가 가장 큰 경로를 고릅니다. 나머지 구간에도 이 식에서 가능한 최대 이득을
            넣으면, 전체 경로 중 가장 유리한 값은 {n(r.opt, 2)}입니다.
          </p>
        </div>
      </div>
      <div className="space">
        <Figures
          items={[
            ["한 번에 저장된 에너지", <>{science(r.uJ, 3)} µJ</>],
            ["한 주기 평균 광속 상한", <>{science(r.meanLight, 2)} µlm</>],
            ["외부 센서 예상 전하 크기", <>{science(Math.abs(row.capQ * q))} pC</>],
            ["센서를 붙인 경우 전위차", n(row.capV * q) + " V"],
          ]}
        />
      </div>
      <p className="small space">
        띠 하나가 충전된 뒤 한 번 방전한다고 가정했습니다. 에너지가 모두 사람이 가장 잘 보는 파장의 빛으로
        바뀌어도 평균은 위 값입니다. 100만 µlm이 1 lm입니다. 센서는 유리 밖의 접지된 원형 전극을 따로 계산한
        비교값입니다.
      </p>
    </div>
  )
}
