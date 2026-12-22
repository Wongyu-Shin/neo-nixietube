"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, Bars, f, num, pct, inks, short } from "../charts";
import { get, positions, sources, path, design, budget, alternatives, detail, type Row } from "./model";
export function Route() {
  const [i, set] = useState(path.length - 1);
  const [x, y, z, p] = path[i];
  return (
    <div className={s.plot}>
      <h3>큰 판에서 출구까지 간 한 광선</h3>
      <div className={css.graph}>
        <svg
          role="img"
          aria-label="35 × 25 mm 판의 테두리에서 반사하고 아래 작은 출구에 닿은 광선"
          viewBox="0 0 672 473"
          style={{ cursor: "auto" }}
        >
          <defs>
            <linearGradient id="plate" x1="0.1" y1="0" x2=".8" y2=".9">
              <stop stopColor="#243d46" />
              <stop offset="1" stopColor="#0c1920" />
            </linearGradient>
          </defs>
          <rect
            x={56}
            y={24}
            width={560}
            height={400}
            rx={2}
            fill="url(#plate)"
            stroke="#8db3bb"
            strokeWidth={2}
          />
          <rect x={56 + 14.9 * 16} y={420} width={0.7 * 16} height={9} fill={inks[0]} />
          {path.slice(1).map(([u, v, , w], l) => (
            <line
              key={l}
              x1={56 + path[l][0] * 16}
              x2={56 + u * 16}
              y1={424 - path[l][1] * 16}
              y2={424 - v * 16}
              stroke={l === i - 1 ? inks[0] : inks[3]}
              opacity={l < i ? 0.42 + 0.58 * w : 0.095}
              strokeWidth={l === i - 1 ? 3 : 1.5}
            />
          ))}
          <circle cx={56 + path[0][0] * 16} cy={424 - path[0][1] * 16} r={4} fill={inks[3]} />
          <circle cx={56 + x * 16} cy={424 - y * 16} r={8} fill={inks[0]} stroke="#ffe1c9" strokeWidth={1} />
          <text x={300} y={452} textAnchor="middle">
            폭 0.70 mm의 출구
          </text>
        </svg>
      </div>
      <Range name="옆면에 도착한 횟수" min={0} max={path.length - 1} value={i} onChange={set} />
      <Metrics
        items={[
          ["왼쪽부터", f(x), "mm"],
          ["앞쪽부터", f(y), "mm"],
          ["두께 방향 높이", f(z, 3), "mm"],
          ["남은 비중", pct(p), ""],
        ]}
      />
      <p className={s.quiet}>
        주황색은 현재 위치입니다. 판의 넓은 두 면에서 일어나는 반사는 위에서 본 그림에 나타나지 않습니다.
        출구까지 닿은 한 경로만 골랐습니다. 각 점의 값은 해당 옆면에서 반사하기 직전 기준입니다.
      </p>
    </div>
  );
}
function Cut({ row: z }: { row: Row }) {
  const x = 336 + 16 * z.x,
    y = 230 - 16 * z.y;
  return (
    <div className={css.graph}>
      <svg
        role="img"
        aria-label="기체 윗면, 대전 자국과 금속 방울의 투영, 집광판과 출구의 상대 위치"
        viewBox="0 0 672 490"
        style={{ cursor: "default" }}
      >
        <rect x={56} y={30} width={560} height={400} fill="#15202a" stroke="#577587" strokeWidth={1.4} />
        <rect
          x={336 - 6.6 * 16}
          y={198}
          width={64}
          height={64}
          fill="#ff925625"
          stroke={inks[0]}
          strokeDasharray="5 4"
        />
        <circle cx={368} cy={230} r={46} fill="#b6cde123" stroke="#ccc" strokeDasharray="6 5" />
        <rect
          x={x - z.W * 8}
          y={y - z.H * 8}
          width={z.W * 16}
          height={z.H * 16}
          fill="#5eb89129"
          stroke={inks[3]}
          strokeWidth={2.2}
        />
        <rect
          x={336 + z.port * 16 - z.width * 8}
          y={y + z.H * 8}
          width={z.width * 16}
          height={z.stem * 16}
          fill="#58cea844"
          stroke={inks[3]}
          strokeWidth={1}
        />
        <rect
          x={336 + z.port * 16 - z.width * 8}
          y={y + z.H * 8 + z.stem * 16 - 2.5}
          width={z.width * 16}
          height={5}
          fill={inks[0]}
        />
        <text x={x} y={y - z.H * 8 + 25} textAnchor="middle" style={{ fontSize: 17, fill: inks[3] }}>
          {z.W} × {z.H}
        </text>
        <text x={336} y={462} textAnchor="middle" style={{ fontSize: 18 }}>
          35 mm
        </text>
      </svg>
      <div className={s.legend}>
        {["윗창 기준면", "자국과 출구", "집광판과 통로", "방울 위치"].map((a, i) => (
          <span key={a}>
            <i style={{ background: ["#577587", inks[0], inks[3], "#ccc"][i] }} />
            {a}
          </span>
        ))}
      </div>
    </div>
  );
}
export function Budget() {
  const [k, choose] = useState("lead2"),
    [branch, switchCase] = useState("fresh"),
    [release, set] = useState(100),
    [tip, transmit] = useState(100),
    [p, diameter] = useState(7),
    [target, compare] = useState(54);
  const z = get(k, branch),
    v = budget(z, release / 100, tip / 100, p, target);
  return (
    <div className={s.plot}>
      <h3>윗면에서 앞쪽 모서리까지 빛을 보내는 방법</h3>
      <Choice name="자외선 표본" options={sources} value={branch} onChange={switchCase} />
      <Choice name="빛을 모으는 판 · mm" options={positions} value={k} onChange={choose} />
      <Cut row={z} />
      <p className={s.quiet}>
        방울 중심과 자국은 아래 유리에서 올려 본 투영입니다. 원은 위치를 표시합니다. 판은 {z.W} × {z.H} ×{" "}
        {z.h} mm이고 통로는 {z.stem} mm입니다. 굴절률 {z.n} · 안쪽 {pct(z.inner)} · 바깥쪽 {pct(z.outer)} ·
        옆면 {pct(z.edge)} · 흡수 길이 {z.absorption} mm
      </p>
      <Metrics
        items={[
          ["윗면 전체", num(z.input), "개"],
          ["판이 덮은 곳", num(z.collected), "개"],
          ["시작점 중 끝에 도착", pct(z.coupled / z.collected, 2), ""],
          ["평균 이동 거리", f(z.path!, 1), "mm"],
        ]}
      />
      <Bars
        rows={[
          ["판에서 벗어남", z.input - z.collected],
          ["재료 내부 흡수", z.bulk],
          ["넓은 면에서 손실", z.plane],
          ["옆면에서 손실", z.mirror],
          ["통로에서 손실", z.stem_loss],
          ["출구까지 전달", z.coupled],
        ].map(([name, n], j) => ({
          name: String(name),
          v: +n / z.input,
          color: j === 5 ? inks[3] : inks[1],
        }))}
        format={(v) => pct(v, 1)}
      />
      <p className={s.quiet}>
        위 비율은 윗창 전체에 들어온 자외선을 기준으로 변환과 끝단 손실을 따지기 전입니다. 판에 들어온 빛 중
        출구에 도달한 경로는 평균 {f(z.bounces!, 1)}번 넓은 면을 만났습니다. 미결 가중치는 {short(z.residual)}
        개입니다.
      </p>
      <Range
        name="받은 자외선 100개당 판 안에 넣은 녹색 광자"
        value={release}
        min={0}
        max={150}
        unit="개"
        onChange={set}
      />
      <Range name="끝단에서 외부로 나가는 비율" value={tip} min={0} max={100} unit="%" onChange={transmit} />
      <Range name="관찰 입구 지름" value={p} min={2} max={8} step={0.5} unit="mm" onChange={diameter} />
      <Range name="비교선 · 510 nm 환산" value={target} min={54} max={148} unit="개" onChange={compare} />
      <Metrics
        items={[
          ["판에 들어감", num(v.launch), "개"],
          ["출구 안쪽", num(v.inside), "개"],
          ["출구 밖", num(v.out), "개"],
          ["관찰 방향에서", f(v.illumination), "개 상당"],
        ]}
      />
      <p className={s.status}>
        선택한 비교선에는 변환·입사와 끝단 추출을 곱해 자외선 100개당 {f(100 * v.required, 1)}개가 필요합니다.
        지금 넣은 값은 {f((release * tip) / 100, 1)}개입니다.{" "}
        {v.illumination >= target
          ? "계산 기댓값이 비교선 이상입니다."
          : "계산 기댓값이 비교선에 못 미칩니다."}
      </p>
      <p>
        선택한 조건에서 광선 표본으로 인한 표준 오차는 {f(v.se, 2)}개 상당입니다. 보수적으로 잡은 범위는{" "}
        {f(v.low, 2)}~{f(v.high, 2)}개입니다. 형광의 지속 시간과 눈의 응답은 넣지 않았습니다.
      </p>
    </div>
  );
}

const edges = [0.85, 0.9, 0.95, 0.98, 0.99],
  insides = [0.8, 0.9, 0.95, 0.98, 0.99, 0.995, 0.999];
export function Loss() {
  const [i, inner] = useState(4),
    [j, edge] = useState(2),
    [axis, set] = useState("size");
  const t = design(edges[j], insides[i]);
  const points =
    axis === "size"
      ? Array.from({ length: 5 }, (_, n) => get("lead" + n, "one0")).reverse()
      : axis === "x"
        ? [...Array.from({ length: 8 }, (_, n) => get("x" + n, "one0")), get("lead2", "one0")].sort(
            (a, b) => a.x - b.x,
          )
        : Array.from({ length: 9 }, (_, n) => get("shift" + n, "one0"));
  return (
    <div className={s.plot}>
      <h3>큰 판의 안쪽 면과 테두리에 같은 정밀도가 필요한가</h3>
      <Range
        name="형광체 쪽 반사 보존율"
        min={0}
        max={insides.length - 1}
        format={(z) => pct(insides[z], 1)}
        value={i}
        onChange={inner}
      />
      <Range
        name="모서리 반사율"
        min={0}
        max={edges.length - 1}
        format={(z) => pct(edges[z], 0)}
        value={j}
        onChange={edge}
      />
      <Trace
        x={insides.map((v) => v * 100)}
        series={edges.map((a) => ({
          name: "모서리 " + pct(a, 0),
          values: insides.map((b) => design(a, b).pupil),
        }))}
        marker={i}
        cursor={inner}
        dots
        label="형광체 쪽 보존율에 따른 510 nm 환산 수 · 개"
        unit="%"
        baseline={54}
      />
      <Metrics
        items={[
          ["현재 조합", f(t.pupil), "개 상당"],
          ["옆면 도착", f(t.turns!, 1), "회"],
          ["큰 면 도착", f(t.bounces!, 1), "회"],
          ["표준 오차", f(t.se), "개 상당"],
        ]}
      />
      <p>
        35 × 25 mm 판 전체에 적용한 35개 조합입니다. 형광체 쪽 보존율은 프레넬 반사율 외에 거칠기와 재흡수로
        잃는 몫을 모형화한 값입니다.
      </p>
      <h3>이번에는 작은 판의 크기와 위치를 바꿉니다</h3>
      <Choice
        name="작은 판 비교"
        value={axis}
        onChange={set}
        options={{ size: "윗창 중앙 · 가로 × 세로", x: "12 × 8 · 좌우로 이동", y: "12 × 8 · 앞뒤로 이동" }}
      />
      <Bars
        rows={points.map((z) => ({
          name: (axis === "size" ? z.W + " × " + z.H : axis === "x" ? "x = " + z.x : "y = " + z.y) + " mm",
          v: z.pupil,
          color: z.W === 12 && z.x === -2.25 && z.y === 0 ? inks[0] : inks[1],
        }))}
        compare={54}
        format={(z) => f(z, 1)}
        unit="개"
      />
      <p className={s.quiet}>
        가로축과 세로축은 한 번에 하나씩 바꿨습니다. 주황색은 선택한 기준이고 흰선은 54개입니다. 모든 판은 창
        앞쪽까지 통로로 이어집니다. 같은 들뜸 이력을 쓴 설계용 표본에서 비교한 값입니다.
      </p>
    </div>
  );
}
const shapes: Record<string, string> = {
  side0: "35 × 8.9",
  side1: "18 × 8.9",
  side2: "12 × 8.9",
  side3: "12 × 5",
  side4: "8 × 4",
  short: "12 × 5 + 통로 3.9",
  broad: "12 × 8.9 · 램버트 입사",
  gloss2: "12 × 8.9 · 낙관적 반사",
  bad2: "12 × 8.9 · 안쪽 90%",
};
export function Bridge() {
  const [branch, pick] = useState("bridge-pair-0"),
    [key, select] = useState("side2");
  const pair = detail.filter((z) => z.name === key && z.source === branch);
  const [a, b] = pair;
  return (
    <div className={s.plot}>
      <h3>아래와 위의 통로를 각각 봅니다</h3>
      <Choice name="양면 전하의 방전 이력" value={branch} options={alternatives} onChange={pick} />
      <Choice name="금속을 피한 판 · mm" value={key} options={shapes} onChange={select} />
      <Metrics
        items={[
          ["아래 · 510 nm 환산", f(a.pupil), "개"],
          ["위 · 510 nm 환산", f(b.pupil), "개"],
          ["아래 표준 오차", f(a.se), "개"],
          ["위 표준 오차", f(b.se), "개"],
        ]}
      />
      <Bars
        rows={pair.map((v, i) => ({ name: i ? "윗면" : "아랫면", v: v.pupil, color: inks[i] }))}
        format={(z) => f(z, 1)}
        unit="개"
        compare={54}
      />
      <p className={s.status}>
        지름 10분각은 30 cm에서 약 0.87 mm입니다. 두 출구가 기체층 3 mm를 사이에 둬 한 원 안에 묶을 수
        없습니다.
      </p>
      <p>
        모두 y ≤ −3.6 mm인 앞쪽만 사용했습니다. 반대편 가장자리는 집광량에서 뺐습니다. 양쪽에 같은 구조를
        사용한다고 해도 한 점에 도착한 수치로 더할 수는 없습니다.
      </p>
    </div>
  );
}
