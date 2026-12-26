"use client"
import { useState } from "react"
import { Model } from "../../model"
import { Choices, Figures, Range, Go, Out } from "../../ui"
import { number as n, won } from "../../paths"
import { cups } from "./catalog"
import { blank, demo, inspect, press, type Fields } from "./fitting"

const size = (v: number, digits = 1) => n(v, digits) + " mm"
const modes = ["전체", "구멍 확대"] as const
const vals = cups.map((_, i) => i)
function Select({
  index,
  setIndex,
  label,
}: {
  index: number
  setIndex: (choice: number) => void
  label: string
}) {
  return (
    <Choices
      label={label}
      items={vals}
      value={index}
      onChange={setIndex}
      format={(i) => cups[i].width + " × " + cups[i].height + " mm"}
    />
  )
}
export function Paper() {
  const [index, change] = useState(1)
  const [height, set] = useState(0)
  const [mode, view] = useState<(typeof modes)[number]>("전체")
  const cup = cups[index],
    model = press(index, height)
  const lift = (v: number) => {
    set(v)
    view("전체")
  }
  const pick = (v: number) => {
    change(v)
    view("전체")
    set(0)
  }
  const rim = 104 - cup.height
  return (
    <div className="pair center">
      <Model kind="bottle" amount={model.top} digit={cup.width} mode={mode} lift={model.lift} />
      <div className="stack">
        <Select label="안쪽 종이 원통" index={index} setIndex={pick} />
        <div aria-live="polite">
          <h3>
            {model.blocked
              ? "구멍보다 3 mm 넓습니다"
              : model.inside
                ? "종이 원통 안으로 들어갑니다"
                : model.lift > 100.1
                  ? "아직 구멍 위입니다"
                  : "종이 구멍을 지나고 있습니다"}
          </h3>
          <p>
            {index === 0
              ? "막대 하나. 내려도 종이판에서 멈춥니다. 통과시키려면 원통이나 구멍이 찌그러져야 합니다."
              : index === 1
                ? "막대 둘. 정중앙에 있어도 종이 한쪽에 0.5 mm밖에 남지 않습니다."
                : "막대 셋. 지름을 줄여 빼낼 도구를 둘 공간이 늘어납니다."}
          </p>
        </div>
        <Range
          label="원통 바닥을 놓을 높이"
          min={0}
          max={110}
          value={height}
          onChange={set}
          display={size(height, 0)}
        />
        <div className="actions">
          <button className="btn quiet" onClick={() => lift(110)}>
            위로 꺼내기
          </button>
          <button
            className="btn quiet"
            onClick={() => {
              set(rim)
              view("구멍 확대")
            }}
          >
            입구 확대
          </button>
          <button className="btn quiet" onClick={() => lift(0)}>
            아래로 내리기
          </button>
        </div>
        <Figures
          items={[
            ["구멍 한쪽 여유", model.radial < 0 ? size(-model.radial) + " 부족" : size(model.radial)],
            ["실제 바닥 위치", size(model.lift)],
            ["종이를 감는 길이", size(model.strip, 2)],
            ["막대 표시", index + 1 + "개"],
          ]}
        />
        <p className="small">
          두 원통을 정확히 수직으로 세우고, 구멍의 중심을 맞춘 종이 모형입니다. 입구를 확대한 뒤 위로
          꺼내거나 아래로 내리면 전체 모습으로 돌아옵니다.
        </p>
      </div>
    </div>
  )
}

const labels: Record<keyof Fields, string> = {
  path: "가장 좁은 통로",
  stock: "컵만의 최대 폭",
  recovery: "회수 시 최대 폭",
  room: "사용 가능 높이",
  high: "내컵과 고정구 높이",
  stand: "심 끝부터 병 밑면",
  bottom: "외병의 유효 바닥",
  seat: "추가 간격",
  inner: "내컵의 유효 바닥",
}
export function Check() {
  const [index, pick] = useState(1)
  const [fields, edit] = useState<Fields>(blank)
  const [radial, r] = useState(0.5),
    [vertical, z] = useState(3)
  const [example, mark] = useState(false)
  const q = cups[index]
  const check = inspect(fields, radial, vertical, q.mouth)
  function inputs(keys: (keyof Fields)[]) {
    return (
      <div className="bottleFields">
        {keys.map((k) => (
          <label key={k}>
            <span>{labels[k]}</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label={labels[k] + " (mm)"}
              placeholder="미확인"
              maxLength={7}
              value={fields[k]}
              onChange={(e) => {
                edit({ ...fields, [k]: e.currentTarget.value })
                mark(false)
              }}
            />
          </label>
        ))}
      </div>
    )
  }
  function choose(v: number) {
    pick(v)
    edit(blank)
    mark(false)
  }
  return (
    <div className="pair">
      <div className="stack">
        <Select index={index} setIndex={choose} label="검토하는 내컵" />
        <p>
          바닥지름과 높이는 <Out href={q.spec}>{q.id}의 표시 치수</Out>입니다. 목 안지름은{" "}
          {size(q.mouth, Number.isInteger(q.mouth) ? 0 : 1)}입니다.{" "}
          <Out href={q.shop}>낱개 {won(q.price)}</Out>입니다. 컵만의 폭에는 바닥과 나사 중 큰 쪽을, 회수
          폭에는 꺼내는 도구까지 합친 최대 폭을 씁니다.
        </p>
        <div className="actions">
          <button
            className="btn"
            onClick={() => {
              edit(demo(index))
              mark(true)
            }}
          >
            가상 치수로 비교
          </button>
          <button
            className="btn quiet"
            onClick={() => {
              choose(index)
              r(0.5)
              z(3)
            }}
          >
            비우기
          </button>
        </div>
        <h3>통과와 회수　·　mm</h3>
        {inputs(["path", "stock", "recovery", "room", "high"])}
        <Range
          label="한쪽에 남길 거리"
          min={0.1}
          max={2.5}
          step={0.1}
          value={radial}
          onChange={r}
          display={size(radial)}
        />
        <Range
          label="위에 남길 거리"
          min={1}
          max={12}
          step={0.5}
          value={vertical}
          onChange={z}
          display={size(vertical)}
        />
        <h3>심 끝부터 금속까지　·　mm</h3>
        {inputs(["stand", "bottom", "seat", "inner"])}
      </div>
      <div className="stack">
        <div className="bottleReview" role="status">
          <div className="tag">{example ? "가상 예시 · 제품 실측값 아님" : "치수 검토 · mm"}</div>
          {typeof check === "string" ? (
            <p>{check}</p>
          ) : (
            <>
              <h3>{check.status}</h3>
              <Figures
                items={[
                  ["컵만 통과할 때 한쪽", check.side === null ? "미확인" : size(check.side, 2)],
                  ["회수할 때 한쪽", check.takeout === null ? "미확인" : size(check.takeout, 2)],
                  ["위에 남는 거리", check.above === null ? "미확인" : size(check.above, 2)],
                  ["심 끝과 금속 간격", check.gap === null ? "미확인" : size(check.gap, 2)],
                  ["빈칸", check.missing.length + "곳"],
                ]}
              />
              <p>
                {check.status === "여유 부족"
                  ? "폭이나 높이가 부족합니다. 누르거나 기울이지 말고 후보에서 뺍니다."
                  : check.missing.length
                    ? "어깨부터 바닥까지 통하는 폭과 조립 상태의 치수를 확보하기 전에는 선택을 보류합니다."
                    : "입력한 여유만 확보한 상태입니다. 흔들림과 평탄도, 꺼내는 경로와 기체 통로를 따로 검토하세요."}
              </p>
              {check.gap !== null && (
                <p>
                  8 mm 계산과{" "}
                  {Math.abs(check.gap - 8) < 0.005
                    ? "입력 간격이 같습니다."
                    : size(Math.abs(check.gap - 8), 2) + " 차이입니다."}{" "}
                  {check.gap > 8.004
                    ? "더 멀리 놓아야 합니다. 8 mm에서 계산한 움직임을 그대로 쓸 수 없습니다."
                    : "금속의 양과 안지름까지 일치하는지 확인합니다."}
                </p>
              )}
            </>
          )}
          <p className="note">
            가상 치수와 입력값으로는 압력 정격을 판정하지 않습니다. 집에서 유리를 끼워 보거나 감압하는
            시험은 제외합니다.
          </p>
        </div>
        <h3>어디서 어디까지 잴까</h3>
        <p>
          <b>통로와 높이.</b> 입구부터 놓일 자리까지 계속 통과하는 원의 최소 지름과, 실제로 받치는 면부터
          마개 아래 가장 낮은 부품까지의 최소 높이를 씁니다. 여유 0.5 mm와 3 mm는 비교를 위해 정한 값입니다.
          기체 통로의 크기를 정한 값은 아닙니다.
        </p>
        <p>
          <b>바닥 두 겹.</b> 실제 장착 방향에서 굴곡과 발을 반영합니다. 바깥 병 아래 지지면부터 안쪽 받침이
          닿는 면까지, 또 내컵 아래 지지면부터 금속 최저점까지가 각각의 유효 바닥입니다. 사이에 놓는 부품만
          추가 간격에 넣으세요.
        </p>
        <p>
          오차가 있다면 통로와 사용 가능 높이는 작게, 컵과 도구의 치수는 크게 잡습니다. 코일 간격은 가장
          멀어지는 조합과 가장 가까운 조합을 각각 확인합니다. 한 지점의 유리 두께만으로는 전체 간격을 정할
          수 없습니다.
        </p>
        <div className="actions">
          <Go href="/fountain/vessel/#measure" quiet>
            물로 몸통 안지름 재기
          </Go>
        </div>
      </div>
    </div>
  )
}
