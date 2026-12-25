"use client"
import { useState } from "react"
import d from "../../data/rock.json"
import { Range, Choices, Figures, Notes } from "../../ui"
import { number as n, signed } from "../../paths"
import { gaps, losses, signals, keyName, run, sweep, mark, phase, xarea } from "./result"

const heat = "#ff9756",
  ice = "#78d5ce"
const mm = (v: number) => mark(v, Math.abs(1 - v) < 0.005 ? 3 : 2) + " mm"
const angle = (j: number) => j * Math.PI * 0.5
const orientation = ["동", "북", "서", "남"]
function Phase({ mode }: { mode: string }) {
  const [time, set] = useState(0)
  const shift = phase(mode, time / 100)
  const trace = (a: number) =>
    Array.from(
      { length: 141 },
      (_, i) => 178 + 1.9 * i + "," + (89 - 44 * Math.cos(a - (2 * Math.PI * i) / 140)),
    ).join(" ")
  return (
    <div className="rkPhase">
      <svg
        role="img"
        aria-label="하단 코일 네 개를 위에서 본 방향과 동쪽, 북쪽 코일의 전류 한 주기"
        viewBox="0 0 456 206"
      >
        <g fill="#bfc4c7" fontSize="14" textAnchor="middle">
          {orientation.map((v, i) => {
            const x = 80 + 45 * Math.cos(angle(i)),
              y = 89 - 45 * Math.sin(angle(i))
            const t = i % 2 ? 0 : shift + (i === 2 ? Math.PI : 0)
            return (
              <g key={v}>
                <circle cx={x} cy={y} r="26" stroke={i % 2 ? ice : heat} fill="#262829" />
                <text x={x} y={y + 6} fontSize="19" fill={i % 2 ? ice : heat}>
                  {Math.abs(Math.cos(t)) < 0.04 ? "·" : Math.cos(t) > 0 ? "⊙" : "⊗"}
                </text>
                <text x={80 + 45 * Math.cos(angle(i))} y={y + (i === 1 ? -33 : 44)}>
                  {v}
                </text>
              </g>
            )
          })}
          <text x="179" y="27" fill={heat} textAnchor="start">
            동 · A
          </text>
          <text x="236" y="27" fill={ice} textAnchor="start">
            북 · B
          </text>
          <path d="M178 89H444 M178 39V141" stroke="#53595a" fill="none" />
          <polyline points={trace(0)} stroke={ice} fill="none" strokeWidth="2.2" />
          <polyline
            points={trace(shift)}
            stroke={heat}
            strokeDasharray="7 3"
            fill="none"
            strokeWidth="2.6"
          />
          <text x="311" y="166">
            한 주기의 시작에서 비교
          </text>
        </g>
      </svg>
      <Range
        label="느린 주기 안의 위치"
        value={time}
        min={0}
        max={100}
        step={1}
        onChange={set}
        display={n(((time / 100) * 1000) / 6.5, 1) + " ms"}
      />
      <p className="small">
        ⊙는 위로, ⊗는 아래로 자기장을 만드는 순간의 전류입니다. 전류가 0에 가까우면 점으로 표시합니다.
        동·서가 서로 반대이고 북·남은 같습니다. 그래프에서는 느린 변화를 멈추고 전류의 상대 시점만 봅니다.
      </p>
    </div>
  )
}

export function Control() {
  const [gap, setGap] = useState<number>(5)
  const [loss, setLoss] = useState<number>(0.005)
  const [mode, choose] = useState<(typeof signals)[number]>("shift")
  const row = run(gap, loss, mode)
  const signal =
    mode === "same"
      ? "두 쌍 모두 1,900 Hz로 같은 시점에 밀면, 켤 때 생긴 출렁임이 점차 줄어듭니다."
      : mode === "two"
        ? "동서 쌍을 1,906.5 Hz, 남북 쌍을 1,900 Hz로 둡니다. 매초 6.5번씩 추월하면서 좌우 힘이 바뀝니다."
        : "두 쌍의 기준 속도는 1,900 Hz입니다. 한쪽이 먼저 밀도록 잠깐 유지하고, 그 순서를 부드럽게 바꿉니다. 1초에 6.5번 반복합니다."
  return (
    <>
      <div className="pair">
        <div className="stack">
          <Choices
            label="느린 힘을 만드는 방법"
            items={signals}
            value={mode}
            onChange={choose}
            format={(k) => keyName[k]}
          />
          <p>{signal}</p>
          <Phase mode={mode} />
        </div>
        <div className="stack">
          <div>
            <h3>심 끝에서 금속 바닥까지</h3>
            <Choices
              label="바닥 전체 간격"
              items={gaps}
              value={gap}
              onChange={setGap}
              format={(v) => v + " mm"}
            />
          </div>
          <div>
            <h3>추가 감쇠비</h3>
            <Choices
              label="추가 감쇠비"
              items={losses}
              value={loss}
              onChange={setLoss}
              format={(v) => v * 100 + "%"}
            />
          </div>
          <p className="small">
            기본 점성과 벽 마찰을 넣은 뒤 더 잃는 진동의 크기를 바꿉니다. 값이 클수록 물결이 빨리
            줄어듭니다. 0.5%는 시험 가정입니다.
          </p>
          <div className="rkLevel">
            {signals.map((k) => {
              const a = run(gap, loss, k)
              return (
                <div key={k} data-chosen={k === mode}>
                  <b>{keyName[k]}</b>
                  <span>
                    <i style={{ width: (100 * a.peak) / 1.65 + "%" }} />
                  </span>
                  <b>{mm(a.peak)}</b>
                </div>
              )
            })}
            <p className="small">벽을 따라 가장 크게 움직인 구간입니다. 선은 1 mm입니다.</p>
          </div>
          <Figures
            items={[
              ["원주 평균", mm(row.mean)],
              ["드러난 벽", mark(row.area, 1) + " mm²"],
              ["1 mm 이상 구간", n(row.portion * 100, 1) + "%"],
              ["합금 발열", n(row.heatAlloy, 3) + " W"],
            ]}
          />
          <p className="note">
            {gap === 3
              ? "3 mm는 외관 모델보다 2 mm 짧은 비교 조건입니다. 압력 용기의 바닥을 깎아 맞출 치수가 아닙니다."
              : mode === "same"
                ? "일정한 힘으로 기울어도 매번 새로 드러나지 않으면 이동 폭은 0입니다."
                : row.peak >= 1
                  ? "일부 구간이 1 mm에 도달합니다. 전체 둘레 목표는 남습니다."
                  : row.peak < 1e-7
                    ? "마지막 두 주기에 벽은 멈췄습니다. 표면 안쪽은 따로 움직일 수 있습니다."
                    : "마지막 두 주기에는 어느 구간도 1 mm에 이르지 못했습니다."}
          </p>
        </div>
      </div>
      <p className="small space">
        세 구동 방식을 같은 해상도에서 비교합니다. 원주 32구간, 반지름 72칸입니다. 앞의 영상은 원주 64구간,
        반지름 120칸입니다. 기준 조건에서 최대 이동은 각각 1.04 mm와 1.10 mm입니다.
      </p>
    </>
  )
}

export function Tune() {
  const [gap, choose] = useState<number>(8)
  const [loss, damp] = useState<number>(0.005)
  const [speed, setSpeed] = useState(6.5)
  const { rows, index } = sweep(gap, loss)
  const pos = rows.findIndex((a) => a.speed === speed)
  const row = rows[pos]
  const xx = (x: number) => 48 + (386 * (x - 5.5)) / 1.9
  const yy = (x: number) => 214 - x * 2.47
  return (
    <div className="pair">
      <div className="stack">
        <Choices
          label="속도 시험의 간격"
          items={gaps}
          value={gap}
          onChange={choose}
          format={(v) => v + " mm"}
        />
        <svg
          className="rkTrend"
          viewBox="0 0 460 257"
          role="img"
          aria-label="매초 출렁이는 횟수에 따른 벽 면적"
        >
          <text x="14" y="17">
            mm²
          </text>
          {[0, 20, 40, 60].map((v) => (
            <g key={v}>
              <path d={"M48 " + yy(v) + "H434"} stroke="currentColor" opacity=".23" />
              <text x="34" y={yy(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[5.5, 6, 6.5, 7, 7.4].map((f) => (
            <text key={f} x={xx(f)} y="240" textAnchor="middle">
              {f}
            </text>
          ))}
          <polyline
            points={rows.map((a) => xx(a.speed) + "," + yy(a.area)).join(" ")}
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          />
          <path d={"M" + xx(speed) + " 18V214"} stroke="var(--accent)" strokeDasharray="4 4" />
          {rows.map((a, j) => (
            <g key={a.speed}>
              <circle
                cx={xx(a.speed)}
                cy={yy(a.area)}
                r={pos === j ? 7 : 3.6}
                fill={pos === j ? "var(--accent)" : "currentColor"}
              />
              <circle
                cx={xx(a.speed)}
                cy={yy(a.area)}
                r="11"
                fill="transparent"
                style={{ cursor: "pointer" }}
                onClick={() => setSpeed(a.speed)}
              />
            </g>
          ))}
        </svg>
        <Range
          label="흔드는 속도"
          min={0}
          max={rows.length - 1}
          step={1}
          value={pos}
          onChange={(i) => setSpeed(rows[i].speed)}
          display={n(speed, 2) + " Hz"}
        />
      </div>
      <div className="stack">
        <h3>바닥을 그대로 두고 속도를 바꾸면</h3>
        <Choices
          label="속도 시험의 추가 감쇠비"
          items={[0.005, 0.02]}
          value={loss}
          onChange={damp}
          format={(v) => v * 100 + "%"}
        />
        <Figures
          items={[
            ["드러난 벽", mark(row.area, 2) + " mm²"],
            ["가장 큰 이동", mm(row.peak)],
            ["원주 평균", mm(row.mean)],
            ["1 mm 이상 구간", n(row.portion * 100, 1) + "%"],
          ]}
        />
        <p>
          계산한 17점 중 가장 넓은 면적은 {n(rows[index].speed, 2)} Hz의 {mark(rows[index].area, 2)}{" "}
          mm²입니다. 그래프의 선은 점을 구별하는 안내선입니다. 다른 압력 용기에서도 같은 값이 나오려면
          안지름, 두께와 자기장 경로까지 맞아야 합니다.
        </p>
        <div>
          <button type="button" className="btn" onClick={() => setSpeed(rows[index].speed)}>
            면적이 가장 큰 점 보기
          </button>
        </div>
      </div>
    </div>
  )
}

export function Sensitivity() {
  const tests = {
    window: ["벽에 붙는 힘", "배", d.window.map((x) => x.window), d.window, 1],
    current: ["한 쌍의 전류", " A", d.current.map((x) => x.current), d.current, 3],
    carrier: ["빠른 주파수", " Hz", d.carrier.map((x) => x.carrier), d.carrier, 1900],
    shape: ["전류 순서 전환", "", d.shape.map((x) => x.shape), d.shape, 3],
  } as const
  const [id, change] = useState<keyof typeof tests>("window")
  const [j, pick] = useState(1)
  const [label, unit, x, table, normal] = tests[id]
  const a = table[j]
  const ref = table[x.indexOf(normal)]
  return (
    <div className="pair">
      <div className="stack">
        <Choices
          label="한 조건 변경"
          items={["window", "current", "carrier", "shape"] as const}
          value={id}
          onChange={(k) => {
            change(k)
            pick(tests[k][2].indexOf(tests[k][4]))
          }}
          format={(k) => tests[k][0]}
        />
        <Range
          label={label}
          min={0}
          max={x.length - 1}
          step={1}
          value={j}
          onChange={pick}
          display={x[j] + unit}
        />
        <p>
          {id === "window"
            ? "한 구간이 붙어 버틸 수 있는 최대 힘을 기준의 몇 배로 둘지 바꿉니다. 부착이 강하면 움직임이 멎습니다. 실제 산화막의 두께와 대응하는 수치는 없습니다."
            : id === "current"
              ? "코일 두 쌍에 흐르는 전류의 실효값입니다. 5 V 구리 고리 시험 회로와 구분한 계산입니다."
              : id === "carrier"
                ? "합금에 전류를 유도하는 빠른 주파수입니다. 물결을 만드는 6.5 Hz는 그대로입니다."
                : "전류 수식에서 k에 해당합니다. 값이 클수록 앞뒤가 바뀌는 구간을 짧게 지나갑니다."}
        </p>
      </div>
      <div className="stack">
        <Figures
          items={[
            ["최대 이동", mm(a.peak)],
            ["원주 평균", mm(a.mean)],
            ["새로 드러난 면적", mark(a.area, 1) + " mm²"],
            ["기준에서 변화", signed(a.area - ref.area, 1) + " mm²"],
          ]}
        />
        <p className="small">
          간격 5 mm, 차례 바꾸기, 추가 감쇠 0.5%입니다. 선택한 항목 하나만 바꿨습니다. 기본값은 {normal}
          {unit}입니다.
        </p>
      </div>
    </div>
  )
}

export function Charge() {
  const [density, pick] = useState(0)
  const a = d.reference
  const assumed = a.film.span * 2 * Math.PI * a.peak
  return (
    <>
      <Range
        label="가정한 잔류 전하 밀도"
        min={0}
        max={100}
        step={1}
        value={density}
        onChange={pick}
        display={density + " µC/m²"}
      />
      <div className="row">
        <button className="btn quiet" onClick={() => pick(0)}>
          잔류 전하 없음
        </button>
        <button className="btn quiet" onClick={() => pick(58)}>
          다른 원통의 가정과 비교
        </button>
      </div>
      <Figures
        items={[
          ["면적을 구간별로 더하면", n(xarea(a.area, density), 3) + " nC"],
          ["전체를 최댓값으로 잡으면", n(xarea(assumed, density), 3) + " nC"],
        ]}
      />
      <Notes title="이 수치로 밝기를 계산하지 않는 이유">
        <p>
          1 mm²는 100만분의 1 m²입니다. 한 번의 왕복에서 드러난 각 구간의 면적에 같은 밀도를 곱하고
          더합니다. 양쪽은 반 주기 차로 움직이므로 한 순간에 모두 노출되지 않습니다. 누설과 다시 젖을 때의
          중화, 대전 시간이 필요합니다.
        </p>
        <p>
          가령 한쪽에서 전하가 생겼을 때 반대편에는 이미 금속이 닿고 있을 수 있습니다. 실제 전기장을
          구하려면 유리벽에 남은 전하의 위치와 부호, 판독 시각을 함께 알아야 합니다. 한 바퀴가 동시에
          드러나는 계산을 이 형상에 적용하면 틀립니다.
        </p>
      </Notes>
    </>
  )
}
