"use client";
import { useState } from "react";
import s from "../../study/study.module.css";
import { Choice, Metrics, Range } from "../../study/Controls";
import data from "./analysis.json";
import plans from "./plans.json";
import {
  recommendation,
  reading,
  airNames,
  reservoir,
  description,
  planKey,
  firstMaximum,
  mechanicalChecks,
  fluxMicroLumens,
} from "./model";

const names: Record<string, string> = {
  base: "기준 막 · 25 µm",
  cap: "고정된 접촉선",
  weight: "무게만 가한 경우",
  sealed: "공기를 틈 안에 가둠",
  small: "등가 높이 10 mm",
  large: "등가 높이 100 mm",
  thick: "두꺼운 막 · 50 µm",
};
const lookup = (id: string | number) => data.cases.find((c) => String(c.row.key) === String(id))!;
const amber = "#ffac61",
  cyan = "#84d2e9",
  muted = "#99a8b6";
type Line = { name: string; color: string; values: number[]; at?: number[] };
function Radial({
  label,
  radius,
  unit = "mm",
  ys,
  lines,
  log = false,
  point,
  band = 0,
  voidR = 0,
}: {
  label: string;
  radius: number;
  unit?: string;
  ys: number[];
  lines: Line[];
  log?: boolean;
  point?: [number, number];
  band?: number;
  voidR?: number;
}) {
  const x = (r: number) => 65 + (444 * r) / radius;
  const tr = (x: number) => (log ? Math.log(Math.max(ys[0], x)) : x);
  const y = (v: number) => 210 - (177 * (tr(v) - tr(ys[0]))) / (tr(ys.at(-1)!) - tr(ys[0]));
  return (
    <>
      <svg role="img" aria-label={label} viewBox="0 0 536 253" fontSize="16" className={s.plate}>
        {band > 0 && <rect x={x(0)} y={26} width={x(band) - x(0)} height={184} fill="#e8ab6717" />}
        {ys.map((v) => (
          <g key={v}>
            <path d={"M65 " + y(v) + "h444"} stroke="#343c46" />
            <text x={55} y={y(v) + 6} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <path d={"M" + x(radius * f) + " 210v5"} stroke="#9da7b2" />
            <text x={x(radius * f)} y={237} textAnchor={f === 1 ? "end" : "middle"}>
              {+(radius * f).toFixed(2)}
              {f === 1 ? " " + unit : ""}
            </text>
          </g>
        ))}
        {lines.map(({ values, color, name, at }) => (
          <polyline
            key={name}
            strokeWidth={2.6}
            strokeLinejoin="round"
            fill="none"
            stroke={color}
            points={values
              .map(
                (v, i) =>
                  x(at ? at[i] : (i * radius) / (values.length - 1)).toFixed(3) + "," + y(v).toFixed(3),
              )
              .join(" ")}
          />
        ))}
        {voidR > 0 && (
          <rect
            x="65"
            y="26"
            width={x(voidR) - 65}
            height="184"
            fill="#12151b"
            stroke="#798185"
            strokeDasharray="3 5"
          />
        )}
        {point && <circle cx={x(point[0])} cy={y(point[1])} r="5" fill="#fff" stroke="#15191c" />}
      </svg>
      <div className={s.legend}>
        {lines.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
      </div>
    </>
  );
}

export function LoadCase() {
  const [key, setKey] = useState("base");
  const { row: r, loaded, reaction } = lookup(key);
  const [mode, setMode] = useState("gap");
  const available = ["base", "weight", "cap", "sealed", "small", "large", "thick"];
  const d = lookup("base");
  const ring = mode === "force";
  return (
    <div className={s.plot}>
      <h3>중심에서 바깥으로 4 mm</h3>
      <div className={s.panes}>
        <Choice
          name="가한 힘과 공기층"
          options={Object.fromEntries(available.map((k) => [k, names[k]]))}
          value={key}
          onChange={setKey}
        />
        <Choice
          name="표시할 값"
          options={{ gap: "유리 위의 틈 · µm", force: "유리가 받는 누적 힘 · mN" }}
          value={mode}
          onChange={setMode}
        />
      </div>
      <Radial
        label={ring ? "반지름 안에 포함된 총 반력" : "막 아래 공기층의 국소 두께"}
        radius={4}
        ys={ring ? [0, 1, 2, 3, 4, 5] : [0, 15, 30, 45, 60, 75]}
        band={r.ring}
        lines={[
          ...(key === "base"
            ? []
            : [{ name: "기준", color: muted, values: ring ? d.reaction : d.loaded.map((w) => 50 - w) }]),
          {
            name: names[key],
            color: amber,
            values: ring ? reaction : loaded.map((w) => Math.max(0, r.gap - w)),
          },
        ]}
      />
      <Metrics
        items={[
          ["접촉 추정 면적", reading(r.contact), "mm²"],
          ["누르는 힘", reading(r.force), "mN"],
          ["남은 최소 틈", reading(Math.max(0, r.remaining)), "µm"],
          ["공기의 초과 압력", reading(r.air_pa, 1), "Pa"],
        ]}
      />
      <p className="hint">
        금색 음영은 유리가 밀어올리는 힘의 분포에서 환산한 원의 반지름입니다.{" "}
        {ring
          ? "바깥으로 갈수록 누적값이 커지다가 더 이상 유리에 닿지 않으면 일정해집니다."
          : "막이 원래 높이보다 올라가면 틈이 50 µm보다 커집니다."}
      </p>
      <p>
        접촉선에서 위로 당기는 힘은 <b>{reading(r.lift, 3)} mN</b>, 그 안쪽을 아래로 누르는 힘은{" "}
        <b>{reading(r.lift + 4.903325, 3)} mN</b>입니다. 유리와의 접촉이 넓어도 전달된 힘이 작을 수 있습니다.{" "}
        {key === "sealed" ? "이 경우에는 갇힌 공기가 막을 떠받쳐 유리까지 닿지 못합니다." : ""}
      </p>
    </div>
  );
}

export function Designs() {
  const [id, pick] = useState(recommendation);
  const r = plans.rows[id];
  const status = plans.finite.find((d) => d.key === r.key);
  const q50 = status?.relaxed;
  const alt = reservoir(r);
  const select = (
    name: "radius" | "thickness" | "gap" | "tension",
    values: number[],
    title: string,
    scale = 1,
  ) => (
    <Choice
      name={title}
      value={String(r[name])}
      options={Object.fromEntries(values.map((v) => [String(v), String(v * scale)]))}
      onChange={(s) => pick(planKey({ ...r, [name]: Number(s) }, alt))}
    />
  );
  const ready = mechanicalChecks(r);
  const held = data.hold.find((v) => v.key === id),
    stress = data.picks.find((v) => v.key === id);
  return (
    <div className={s.plot}>
      <h3>조합을 골라 탈락 이유 확인하기</h3>
      <div className="picks">
        {[...data.hold.map((v) => v.key), 221].map((k) => (
          <button key={k} aria-pressed={id === k} onClick={() => pick(k)}>
            {k === 221 ? "공기를 가둔 220번" : k + "번"}
          </button>
        ))}
      </div>
      <div className={s.panes}>
        {select("radius", [3.5, 4, 4.5, 5, 5.5], "막의 지름 · mm", 2)}
        {select("thickness", [12.5, 25, 50], "막의 두께 · µm")}
        {select("tension", [1, 2, 5, 10], "처음 당긴 장력 · N/m")}
        {select("gap", [25, 50, 75, 100], "처음 틈 · µm")}
      </div>
      <div className={s.panes}>
        <Choice
          name="막 아래 공기가 갈 곳"
          value={String(alt)}
          onChange={(d) => pick(planKey(r, +d))}
          options={Object.fromEntries(airNames.map((v, i) => [String(i), v]))}
        />
      </div>
      <Metrics
        items={[
          ["도면 번호", r.key],
          ["접촉 추정 면적", reading(r.contact), "mm²"],
          ["누르는 힘", reading(r.force), "mN"],
          ["원래 틈의 절반", reading(r.gap / 2, 1), "µm"],
        ]}
      />
      <p>
        <b>{ready.every(([ok]) => ok) ? "누를 때 기준 5개 통과" : "누를 때 기준 미달"}</b>
      </p>
      <ul>
        {ready
          .filter(([ok]) => !ok)
          .map(([, reason]) => (
            <li key={reason}>{reason} 조건을 벗어남</li>
          ))}
      </ul>
      <p>
        최소 장력 {reading(r.tension_min)} N/m · 최대 기울기 {reading(r.slope, 3)} · 가장 좁은 틈{" "}
        {reading(Math.max(0, r.remaining))} µm · 계산상 최대 겹침 {reading(Math.max(0, -r.remaining), 4)} µm
      </p>
      {alt !== 0 ? (
        <p>공기를 가둔 설계는 정지 상태에서 누른 결과까지만 비교합니다.</p>
      ) : !status ? (
        <p>누르는 조건을 먼저 만족해야 분리 상태를 비교할 수 있습니다.</p>
      ) : (
        <>
          <div className={s.subtle}>
            <p>
              <b>50 µC/m²를 가정해 방울을 치우면</b>
            </p>
            <p>
              평행판 식으로 계산한 틈은 {reading(Math.max(0, r.clear50))} µm입니다.{" "}
              {q50 == null ? (
                "전기장의 퍼짐까지 계산했을 때 열린 해를 확인하지 못했습니다."
              ) : (
                <>
                  전기장의 퍼짐을 넣으면 <b>{reading(q50)} µm</b>입니다.{" "}
                  {q50 >= r.gap / 2 ? "원래 틈의 절반 이상 열립니다." : "절반까지 열리지 않습니다."}
                </>
              )}
            </p>
          </div>
          {stress && (
            <p>
              조건을 바꾼 72건 중 <b>{stress.count}건</b>이 통과했습니다.{" "}
              {held && (
                <>
                  추가로 시험한 256건 중 <b>{held.count}건</b>이 통과했고 그중 저장 에너지의 중앙값은{" "}
                  {reading(held.median)} nJ입니다.
                </>
              )}
            </p>
          )}
        </>
      )}
      <p className="hint">
        막을 72구간으로 나눈 1차 계산입니다. 이 아래의 정밀 계산과 끝자리가 다를 수 있습니다. 조건을 고르면
        미리 계산한 해당 행을 그대로 읽습니다.
      </p>
    </div>
  );
}

const releaseLabels = Object.fromEntries(
  data.cases
    .filter((d) => d.release.length)
    .map((d) => [String(d.row.key), names[d.row.key] ?? d.row.key + "번 · 지름 " + 2 * d.row.radius + " mm"]),
);
export function Opening() {
  const [id, pick] = useState(String(recommendation)),
    [target, setTarget] = useState(50),
    [tab, show] = useState("field");
  const [loss, stick] = useState(5),
    [rate, repeat] = useState(1),
    [eff, convert] = useState(1);
  const d = lookup(id);
  const { row: r, release } = d;
  const idx = release.findIndex((v) => v.sigma === target);
  const current = idx < 0 ? release.length - 1 : idx;
  const v = release[current];
  const top = firstMaximum(release, (c) => c.energy_nj);
  const max = release.at(-1)!.sigma;
  const mid = release.map((v) => v.sigma);
  const field = tab === "field";
  const yMax = Math.ceil(top.energy_nj / 10) * 10;
  const edge = Math.max(...v.glass);
  const margin = r.contact * (v.budget - loss);
  const lumens = fluxMicroLumens(v.energy_nj, rate, eff);
  return (
    <div className={s.plot}>
      <h3>방울이 지나간 뒤</h3>
      <div className={s.panes}>
        <Choice
          name="지름 · 두께 · 장력 · 처음 틈"
          value={id}
          onChange={(k) => {
            pick(k);
            setTarget(Math.min(v.sigma, lookup(k).release.at(-1)!.sigma));
          }}
          options={releaseLabels}
        />
      </div>
      <p className={s.quiet}>{description(r)}</p>
      <Range
        name="양쪽 면에 남은 전하 밀도의 크기"
        min={0}
        max={release.length - 1}
        value={current}
        onChange={(n) => setTarget(release[n].sigma)}
        format={(n) => String(release[n].sigma)}
        unit="µC/m²"
      />
      <div className="picks">
        {[1, 10, 50, top.sigma, max]
          .filter((n, i, l) => l.indexOf(n) === i && n <= max && mid.includes(n))
          .map((n) => (
            <button key={n} aria-pressed={n === v.sigma} onClick={() => setTarget(n)}>
              {n}
              {n === top.sigma ? " · 에너지 최대" : ""}
            </button>
          ))}
      </div>
      <div className="picks">
        {Object.entries({ field: "저장 에너지", shape: "열린 틈", glass: "유리 안의 전기장" }).map(
          ([k, n]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => show(k)}>
              {n}
            </button>
          ),
        )}
      </div>
      {field ? (
        <Radial
          label="전하 밀도에 따른 저장 에너지"
          radius={max}
          unit="µC/m²"
          ys={[0, yMax / 4, yMax / 2, 0.75 * yMax, yMax]}
          point={[v.sigma, v.energy_nj]}
          lines={[
            { name: "전체 공간 · nJ", values: release.map((c) => c.energy_nj), color: amber, at: mid },
            { name: "유리 내부 · nJ", values: release.map((c) => c.glass_nj), color: cyan, at: mid },
          ]}
        />
      ) : tab === "shape" ? (
        <Radial
          label="방울을 치우기 전과 후의 틈"
          radius={r.radius}
          band={r.ring}
          ys={[0, r.gap * 0.25, r.gap * 0.5, r.gap * 0.75, r.gap]}
          lines={[
            { name: "누를 때 · µm", color: muted, values: d.loaded.map((w) => Math.max(0, r.gap - w)) },
            { name: "떨어진 뒤 · µm", color: cyan, values: v.profile.map((w) => r.gap - w) },
          ]}
        />
      ) : (
        <Radial
          label="유리에서 첫 10 µm의 수직 전기장 평균 크기"
          radius={r.ring * 2}
          band={r.ring}
          ys={
            edge <= 0.1
              ? [0, 0.025, 0.05, 0.075, 0.1]
              : edge <= 0.5
                ? [0, 0.1, 0.2, 0.3, 0.4, 0.5]
                : [0, 0.25, 0.5, 0.75, 1, 1.25]
          }
          lines={[{ name: "유리 표면부터 10 µm 깊이 · MV/m", color: cyan, values: v.glass }]}
        />
      )}
      <Metrics
        items={[
          ["한쪽의 전하량", reading(r.contact * v.sigma), "pC"],
          ["열린 틈", reading(v.gap_um), "µm"],
          ["전기장 에너지", reading(v.energy_nj, 3), "nJ"],
          ["유리 내부 몫", reading(v.glass_nj, 3), "nJ"],
        ]}
      />
      <p>
        한쪽 면의 전하량은 추정 접촉 면적 {reading(r.contact, 3)} mm²에 밀도를 곱한 값입니다. 중앙의 위아래
        전위차는 {reading(Math.abs(v.first_V))} V입니다. 유리 안의 수직 전기장 평균 크기는 표시한 위치 중 가장
        큰 곳에서 {reading(edge, 3)} MV/m입니다.
      </p>
      <p>
        무한히 넓은 평행판 식으로는 {reading(v.ref_pressure)} Pa, 실제 크기의 원으로는 총 전기력을 원 면적으로
        나눠 {reading(v.pressure)} Pa입니다. 이 후보의 열린 해 가운데 에너지가 가장 큰 지점은 {top.sigma}{" "}
        µC/m²에서 {reading(top.energy_nj)} nJ입니다.
      </p>
      <p className="hint">
        슬라이더는 0부터 {max} µC/m²까지 계산한 열린 해만 표시합니다. 눈금 사이 간격은 일정하지 않습니다.
        가로축은 첫 그래프에서 전하 밀도, 나머지 두 그래프에서 중심으로부터의 거리입니다.
      </p>
      <h3>분리와 발광에 쓸 수 있는 몫</h3>
      <Range name="가정한 접착 손실" min={0} max={60} step={1} value={loss} onChange={stick} unit="mJ/m²" />
      <p>
        눌렀을 때 막에 저장된 {reading(r.energy)} nJ에서, 펼친 뒤에도 남은 탄성 에너지 {reading(v.elastic)}{" "}
        nJ와 전기장 에너지 {reading(v.energy_nj)} nJ를 빼면 접착에 쓸 수 있는 한도는{" "}
        <b>{reading(v.budget)} mJ/m²</b>입니다.
      </p>
      <p role="status">
        {margin < 0
          ? "이 손실이면 가정한 열린 상태까지 막 자체의 힘으로 갈 에너지가 " +
            reading(-margin) +
            " nJ 부족합니다."
          : "손실을 빼면 " +
            reading(margin) +
            " nJ 남습니다. 가장자리에서 떨어지기 시작하는 과정이 막힐 수도 있습니다."}
      </p>
      <div className={s.panes}>
        <Range name="초당 분리 횟수" min={1} max={10} value={rate} onChange={repeat} unit="회" />
        <Range name="가시광으로 꺼낸 비율" min={0} max={100} value={eff} onChange={convert} unit="%" />
      </div>
      <Metrics
        items={[
          ["전기장 에너지 × 횟수", reading(v.energy_nj * rate, 3), "nW"],
          ["광속의 이론 상한", margin < 0 ? "분리 불가" : reading(lumens, 4), margin < 0 ? "" : "µlm"],
        ]}
      />
      <p className="hint">
        매번 같은 전하로 완전히 분리되고, 한 번 저장된 전기장 에너지를 한 번만 쓴다는 가정입니다. 위의
        에너지가 모자라면 광속을 표시하지 않습니다. 순간 밝기, 색, 눈에 보일 확률과는 다릅니다.
      </p>
    </div>
  );
}

import vents from "./port.json";
export function Throat() {
  const [idx, pick] = useState(0);
  const [n, set] = useState(-1);
  const d = vents.profiles[idx];
  const j = n < 0 ? d.first : n;
  const t = d.series[j];
  const exact = vents.rows.find((v) => v.n === 128 && v.port_um === d.port)!;
  return (
    <div className={s.plot}>
      <h3>막이 내려오며 밀려 나가는 공기</h3>
      <div className="picks">
        {vents.profiles.map((c, i) => (
          <button
            key={i}
            aria-pressed={idx === i}
            onClick={() => {
              pick(i);
              set(-1);
            }}
          >
            {c.port ? c.port * 2 + " µm" : "중앙 구멍 없음"}
          </button>
        ))}
      </div>
      <Range
        name="하중이 걸린 시간"
        value={j}
        min={0}
        max={d.series.length - 1}
        onChange={set}
        format={(k) => reading(d.series[k][0])}
        unit="ms"
      />
      <div className="picks">
        <button onClick={() => set(0)}>처음</button>
        <button onClick={() => set(-1)}>1 µm에 도달한 프레임</button>
        <button onClick={() => set(d.series.length - 1)}>마지막</button>
      </div>
      <Radial
        label="중심에서 바깥으로 본 공기층 두께. 세로는 로그 눈금"
        radius={4}
        log
        ys={[0.5, 1, 2, 5, 10, 25, 60]}
        point={[t[2], t[1]]}
        voidR={d.port / 1000}
        lines={[
          { name: "1 µm 선", values: [1, 1], color: amber },
          { name: "공기층 두께 · µm", values: d.frames[j].map((v) => Math.max(0.5, v)), color: cyan },
        ]}
      />
      <Metrics
        items={[
          ["가장 좁은 틈", reading(t[1], 3), "µm"],
          ["중심과의 거리", reading(t[2], 3), "mm"],
          ["중앙 초과 압력", reading(t[3]), "Pa"],
          ["점성으로 잃은 에너지", reading(t[5]), "nJ"],
        ]}
      />
      <p>
        중심에서 오른쪽으로 4 mm를 따라갑니다. 세로는 작은 차이가 보이도록 로그 눈금을 썼습니다. 흰 점은
        유리가 있는 구간에서 틈이 가장 좁은 계산 위치입니다. 중앙 구멍 위는 제외합니다.
      </p>
      <p>
        위 그림은 반지름을 88구간으로 나눈 저장 프레임입니다. 더 촘촘한 128구간에서 틈이 정확히 1 µm를 지날
        때의 추정치는 <b>{reading(exact.cross)} ms</b>, 그때 틈이 1.2 µm 이하인 영역은{" "}
        <b>{reading(exact.land12)} mm²</b>입니다.
      </p>
    </div>
  );
}
