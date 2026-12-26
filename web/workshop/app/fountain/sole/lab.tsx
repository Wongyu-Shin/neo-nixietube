"use client"
import { useState } from "react"
import { Model } from "../../model"
import { Choices, Figures, Range } from "../../ui"
import { number as n } from "../../paths"
import data from "../../data/sole.json"
import field from "../../data/soleField.json"
import { sample, keys, names, read, rotateRoom, type Recordings } from "./measure"

const modes = ["원통", "선 출구", "맞물림", "코일", "층 분리"] as const
const text = [
  "종이 원통을 올린 모습입니다. 종이에 짧은 선을 그린 쪽이 앞입니다. 받침 뒤로 선을 빼려면 뒤에서 보고, 그 다음 정면에서 선이 보이는지 살핍니다.",
  "옆면 덮개를 위에서 내릴 때 열린 홈이 여섯 선을 감쌉니다. 끝선은 뒤로 8 mm만 표시했습니다. 단자를 연결할 나머지 길이는 모형 밖에 남깁니다.",
  "윗판을 들어 냈습니다. 고리 중심이 한쪽으로 10 mm 치우쳐 있습니다. 가까운 쪽 벽과 고리 사이의 설계 틈은 0.60 mm입니다.",
  "윗고리와 덮개를 뺐습니다. 세 줄이 각각 아래에서 안쪽으로 들어가고, 한 층 올라와 바깥으로 나옵니다. 끝선 여섯 가닥은 한 방향으로 나갑니다.",
  "아래에서부터 고리, 두 층짜리 코일 세 개, 윗고리입니다. 틈을 줄이면 중심 막대가 윗고리보다 0.60 mm 높아집니다.",
]
const mm = (v: number, k = 2) => n(v, k) + " mm"
export function Open() {
  const [mode, set] = useState<(typeof modes)[number]>("코일")
  const [lift, change] = useState(80)
  return (
    <div className="pair center">
      <Model kind="sole" mode={mode} amount={lift / 100} />
      <div className="stack">
        <h3>원통을 들어 내고 안을 봅니다</h3>
        <Choices items={modes} onChange={set} value={mode} label="받침 조립 상태" />
        {mode === "층 분리" && (
          <Range
            min={0}
            max={100}
            step={1}
            label="층 사이 벌리기"
            value={lift}
            onChange={change}
            display={lift + "%"}
          />
        )}
        <p>{text[modes.indexOf(mode)]}</p>
        <Figures
          items={[
            ["원통 지름 × 높이", "56 × 100 mm"],
            ["받침 지름 × 높이", "68 × 34.75 mm"],
            ["선 한 줄당", "12회 × 2층"],
            ["중심 막대", "Ø9.5 × 25.4 mm"],
          ]}
        />
      </div>
    </div>
  )
}
export function Offset() {
  const [step, move] = useState(36)
  const [side, slide] = useState(50)
  const [angle, turn] = useState(0)
  const [, r, gap, test] = data.fits[step]
  const rest = rotateRoom(data.aperture, side / 100)
  const free = rest.remaining - 34 * Math.sin((angle * Math.PI) / 180)
  // Unwrap the centre to show sub-millimetre gaps on a common baseline.
  const left = (v: number) => Math.max(0, Math.min(100, (100 * v) / 5.6)) + "%"
  return (
    <div className="pair">
      <div className="stack">
        <h3>안쪽 구멍과 검사봉</h3>
        <p>
          안쪽 선은 한 바퀴 도는 동안 조금씩 바깥으로 나갑니다. 그래서 막대의 중심과 나선의 중심을 정확히
          맞추면 오히려 한쪽이 좁아집니다.
        </p>
        <Range
          label="출구 쪽으로 나선 이동"
          min={0}
          max={80}
          value={step}
          onChange={move}
          display={mm(step * 0.005, 3)}
        />
        <div className="soleGauge">
          {[
            [4.9, "가장 굵은 막대"],
            [5.25, "검사봉"],
            [r, "안쪽 선까지"],
          ].map(([v, k]) => (
            <div key={k}>
              <span>{k}</span>
              <i>
                <b style={{ width: left(Number(v)) }} />
              </i>
              <strong>{mm(Number(v), 3)}</strong>
            </div>
          ))}
        </div>
        <p className="small">
          막대 중심에서 잰 반경입니다. 막대 끝에서 안쪽 선까지의 틈은 {mm(gap, 3)}입니다.{" "}
          {test <= 0
            ? "이 위치에서는 검사봉이 선을 밉니다."
            : "지름 10.5 mm 검사봉을 넣으면 한쪽에 최소 " + mm(test, 3) + "가 남습니다."}
        </p>
        <div className="actions">
          <button className="btn quiet" type="button" onClick={() => move(0)}>
            같은 중심
          </button>
          <button className="btn quiet" type="button" onClick={() => move(36)}>
            설계 위치
          </button>
        </div>
      </div>
      <div className="stack">
        <h3>출구와 여섯 선</h3>
        <p>
          바깥 반경 34 mm에서 덮개를 비틀면 홈이 옆으로 움직입니다. 선이 한쪽으로 치우친 방향과 회전 방향이
          겹친다고 놓고 가장 좁은 쪽부터 봅니다.
        </p>
        <Range
          label="끝선이 옆으로 치우친 거리"
          min={0}
          max={150}
          step={5}
          value={side}
          onChange={slide}
          display={mm(side / 100)}
        />
        <Range
          label="덮개가 돌아간 각도"
          min={0}
          max={6}
          step={0.1}
          value={angle}
          onChange={turn}
          display={n(angle) + "°"}
        />
        <svg
          className="soleRear"
          viewBox="-10 -1 20 10"
          role="img"
          aria-label="뒤에서 본 여섯 선의 위치와 출구 옆면"
        >
          <path fill="#67472f" d="M-10 -1H10V9H4.2V0H-4.2V9H-10Z" />
          <path d="M0 0V8" stroke="#b7b6a9" strokeWidth=".04" strokeDasharray=".25 .25" />
          {Array.from({ length: 6 }, (_, i) => (
            <circle
              key={i}
              cx={(i % 2 ? 1.35 : -1.35) + rest.remaining - free + side / 100}
              cy={7.68 - i * 1.1}
              r={0.535}
              fill={free <= 0 && i % 2 ? "#a72f21" : "#d47035"}
              stroke="#492b1c"
              strokeWidth=".046"
            />
          ))}
        </svg>
        <Figures
          items={[
            ["옆면까지 보수적으로 남긴 틈", mm(free)],
            ["틈이 0이 되는 계산 각도", n(rest.angle, 2) + "°"],
          ]}
        />
        <p className="small">
          {free <= 1e-9
            ? "겹칠 수 있습니다. 덮개를 들고 홈과 선을 다시 맞추세요."
            : "위에서 내리는 동안에도 이 각도를 유지해야 합니다."}{" "}
          그림은 회전에 따른 가로 이동을 34 × sin(각도)로 크게 잡았습니다.
        </p>
      </div>
    </div>
  )
}
export function Fit() {
  const [v, put] = useState<Recordings>(sample)
  const [u, adjust] = useState(5)
  const [custom, own] = useState(false)
  const calc = read(v, u / 100)
  const change = (v: Recordings, custom: boolean) => {
    put(v)
    own(custom)
  }
  return (
    <div className="pair soleCalc">
      <div className="stack">
        <h3>도면을 바꿔 보거나 잰 값을 넣으세요</h3>
        <div className="actions">
          <button
            className="btn quiet"
            onClick={() => {
              change(sample, false)
              adjust(5)
            }}
          >
            기준 치수
          </button>
          <button className="btn quiet" onClick={() => change({ ...sample, length: "26.2" }, false)}>
            긴 막대를 그대로 쓰면
          </button>
          <button
            className="btn quiet"
            onClick={() => change({ ...sample, length: "26.2", pad: "0.4" }, false)}
          >
            조각도 바꾸기
          </button>
          <button
            className="btn quiet"
            onClick={() => change(Object.fromEntries(keys.map((k) => [k, ""])) as Recordings, true)}
          >
            빈 기록지
          </button>
        </div>
        <div className="probeDims">
          {keys.map((k) => (
            <label key={k}>
              {names[k]}
              <input
                value={v[k]}
                inputMode="decimal"
                autoComplete="off"
                onChange={(e) => change({ ...v, [k]: e.target.value }, true)}
              />
            </label>
          ))}
        </div>
        <Range
          min={0}
          max={30}
          step={1}
          label="각 칸의 측정 오차 가정"
          display={"±" + mm(u / 100)}
          value={u}
          onChange={adjust}
        />
        <p className="small">
          한 칸에 들어간 최종값의 오차입니다. 여러 번 재서 한 칸을 계산했다면 그 과정까지 포함하세요. 0.05
          mm는 가정입니다. 프린터의 허용 오차로 쓰지 마세요.
        </p>
      </div>
      <div className="stack" aria-live="polite" data-result="fit">
        <h3>
          {custom ? "입력한 치수" : "도면 예시"}　/　
          {!calc
            ? "입력 확인"
            : calc.issues.length
              ? "다시 맞출 곳이 있습니다"
              : "계산한 틈이 모두 남습니다"}
        </h3>
        {!calc ? (
          <p>모든 칸을 100 mm 이내의 양수로 채우세요. 밑판 조각과 출구 틈은 0도 됩니다.</p>
        ) : (
          <>
            <Figures
              items={[
                ["고리 받침부터 막대 끝", mm(calc.tip)],
                ["목표 높이를 위한 조각", calc.shim < 0 ? "두께로 조절 불가" : mm(calc.shim)],
              ]}
            />
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>확인할 곳</th>
                    <th>입력 기준</th>
                    <th>오차 반영</th>
                  </tr>
                </thead>
                <tbody>
                  {["막대 위", "코일 위", "띠 옆 한쪽", "출구 옆", "출구 위"].map((k, i) => (
                    <tr key={k}>
                      <th>{k}</th>
                      <td>{mm([calc.lid, calc.coil, calc.socket, calc.side, calc.top][i], 3)}</td>
                      <td data-short={calc.lower[i] <= 1e-9}>
                        {mm(Math.abs(calc.lower[i]) < 1e-9 ? 0 : calc.lower[i], 3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {calc.issues.map((msg) => (
              <p className="soleIssue" key={msg}>
                {msg}
              </p>
            ))}
            <p>
              받침을 세워 둔 채 막대와 덮개를 허용되는 틈 안에서 살짝 움직여 보세요. 코일과 벽, 막대와 고리,
              윗판과 막대 중 하나라도 닿거나 들리면 다시 맞춥니다. 무게를 올려 고정하지 않습니다.
            </p>
            <p className="small">
              수직인 막대와 평평한 판을 가정합니다. 기울기와 수축, 휨, 띠의 눌림은 실제로 조립하고
              검사합니다. 이 표로 유리 지지력이나 전기 절연을 판정할 수 없습니다.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
const cases = ["fine", "centred", "long", "dense", "rings"]
const namesField = ["나선과 끝선", "중심을 일치", "귀환선 연장", "더 촘촘히", "원형끼리"]
export function CheckField() {
  const [h, set] = useState(0)
  const rows = cases.map((c) => field.find((r) => r[0] === c && r[3] === h)! as number[])
  return (
    <div className="pair">
      <div className="stack">
        <h3>금속이 놓일 자리에서 비교합니다</h3>
        <Choices
          items={[0, 3, 6]}
          value={h}
          onChange={set}
          format={(q) => q + " mm"}
          label="합금 밑면 위치부터 위로"
        />
        <p>
          막대 끝보다 8 mm 위를 합금 밑면의 자리로 가정했습니다. 지금은 이보다 {h} mm 높은 원판에서 봅니다.
          금속을 넣기 전이라 회로에 돌아오는 와전류의 영향은 없습니다.
        </p>
        <Figures
          items={[
            ["원형 권선", n(rows[0][7], 4) + " mT/A"],
            ["나선과 끝선", n(rows[0][8], 4) + " mT/A"],
          ]}
        />
        <p className="small">
          지름 23 mm 원판의 432곳에서 자기장의 크기를 제곱해 평균하고 제곱근을 취했습니다. 전류 1 A당 환산한
          약한 자기장의 기울기입니다.
        </p>
      </div>
      <div className="stack">
        <h3>방향까지 포함한 차이</h3>
        <div className="soleGauge">
          {rows.map((row, i) => (
            <div key={i}>
              <span>{namesField[i]}</span>
              <i>
                <b style={{ width: 10000 * row[9] + "%" }} />
              </i>
              <strong>{n(100 * row[9], 3)}%</strong>
            </div>
          ))}
        </div>
        <p>
          기준은 끝선이 없는 완전한 원 72개입니다. 나선과 끝선을 계산한 뒤 두 자기장의 차이를 각 점에서
          구하고, 전체 차이의 제곱평균제곱근을 원형 권선의 값으로 나눕니다.
        </p>
        <p className="small">
          막대와 나선의 중심을 맞추면 자기장은 기준에 가까워지지만 검사봉이 걸립니다. 귀환선 연장은 세
          회로가 닫히는 위치만 뒤로 30 mm 더 보낸 계산입니다.
        </p>
      </div>
    </div>
  )
}
