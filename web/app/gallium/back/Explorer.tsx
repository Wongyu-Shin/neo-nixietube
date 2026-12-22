"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Figure, Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import record from "../shutter.json";
import images from "../backfield.json";
import profiles from "../profiles.json";
import data from "../feedback.json";
import sources from "../flare.json";
import { captions, colors, compare, delays, effective, energy, types } from "./model";

const panels = ["위 기체", "윗유리", "기체 틈", "아래 유리", "기타 기체"];
const tint = ["#ff935c", "#a6dce9", "#d5aaec", "#7b9eb8", "#828891"];
const drop = profiles.shapes[1].points;
const px = (x: number) => x * 46 + 445,
  py = (y: number) => 237 - y * 46;
const shape = (points: number[][]) =>
  "M" + points.map(([x, z]) => px(x).toFixed(3) + " " + py(z).toFixed(3)).join("L");
const bulb =
  shape([
    ...drop
      .slice()
      .reverse()
      .map(([x, h]) => [-x, h]),
    ...drop,
  ]) + "Z";
const supports = record.support;
const experiments = data.rows.filter((x) => x.group === "backing");
const controls = images.map((_, i) => supports[("gap" + i) as keyof typeof supports]);
const options = Object.fromEntries(images.map((x, i) => [i, x.gap.toFixed(2) + " mm"]));
const result = (i: number, c: number, back = false) =>
  experiments.find((r) => r.key === (back ? "under" : "top") + "-gap" + i && Math.abs(c - r.pC!) < 0.01);
const rho = (v: number | undefined) => (v == null ? "—" : v.toFixed(2));
const scalar = (v: number) => v.toFixed(2);

export function Spacing() {
  const [gap, adjust] = useState(6),
    [charge, choose] = useState(100),
    [coefficient, set] = useState(0.03);
  const g = images[gap],
    v = controls[gap];
  const e = energy(v.mean, v.area, charge);
  const front = result(gap, charge)!,
    rear = result(gap, charge, true);
  const scale = charge / v.area;
  const parts = g.pJ.map((n) => (n * scale ** 2) / 1000);
  return (
    <section className={s.plot} aria-label="간격별 전위와 이온 증폭">
      <div className={s.panes}>
        <Choice name="유리 사이 기체 틈" options={options} value={String(gap)} onChange={(x) => adjust(+x)} />
        <Choice
          name="유리 자국의 전하 절댓값"
          value={String(charge)}
          options={{ 90: "90 pC", 100: "100 pC" }}
          onChange={(x) => choose(+x)}
        />
      </div>
      <div className={s.plate}>
        <svg
          viewBox="0 0 665 465"
          role="img"
          aria-label="금속 방울의 왼쪽에 대전 띠가 있고, 그 아래에 얇은 유리와 가변 기체 틈이 있는 세로 단면의 등전위선"
        >
          <defs>
            <radialGradient id="orb" cx=".74" cy=".22" r=".83">
              <stop stopColor="#eefafa" />
              <stop offset=".27" stopColor="#607483" />
              <stop offset=".61" stopColor="#14232d" />
              <stop offset=".89" stopColor="#32424b" />
              <stop offset="1" stopColor="#b1b9be" />
            </radialGradient>
          </defs>
          <rect y={py(0)} width="665" height={46 * 0.15} fill="#9dd0e7" />
          <rect y={py(-0.15)} width="665" height={46 * g.gap} fill="#241d3a" />
          <rect y={py(-0.15 - g.gap)} width="665" height={46 * 0.85} fill="#466780" />
          {g.lines.map((line, k) => (
            <path
              key={k}
              d={shape(line.xy)}
              fill="none"
              stroke={line.volts % 100 === 0 ? "#ffc590" : "#ff9f60"}
              opacity={line.volts % 100 === 0 ? 0.98 : 0.64}
              strokeWidth={line.volts % 100 === 0 ? 2.15 : 1.2}
            />
          ))}
          <path d={bulb} fill="url(#orb)" stroke="#b2c9d5" />
          <path d={`M${px(-6.6)} 234h184`} strokeWidth="6" stroke="#9beaff" />
          <text x="444" y="158" textAnchor="middle" style={{ fill: "#fff" }} fontSize="24">
            +{charge} pC
          </text>
          <g fontSize="19">
            <text x="22" y="35">
              위 기체 · 네온
            </text>
            <text x="20" y="219" style={{ fill: "#9beaff" }}>
              −{charge} pC
            </text>
            <text x="564" textAnchor="middle" y={py(-0.7 - g.gap)} style={{ fill: "#fff" }}>
              아래 유리
            </text>
            <text x="19" y="442">
              옆면 단면
            </text>
            <path d="M566 436h46m-46-5v10m46-10v10" stroke="#d4e7ef" strokeWidth="1.7" />
            <text x="585" y="426" textAnchor="middle">
              1 mm
            </text>
          </g>
        </svg>
      </div>
      <p className={s.quiet}>
        방울 중심 바로 옆 0.1 mm에서 잘랐습니다. 주황 선은 금속을 0 V로 한 등전위선입니다. 한 줄마다 전위가{" "}
        {((25 * charge) / 100).toFixed(1)} V씩 내려갑니다. 가로와 세로 축척이 같습니다.
      </p>
      <Metrics
        items={[
          ["등가 정전용량", e.capacitance.toFixed(3), "pF"],
          ["평균 전위차", e.volts.toFixed(1), "V"],
          ["저장 에너지", scalar(e.energy), "nJ"],
        ]}
      />
      <div
        style={{ display: "flex", height: 22, overflow: "hidden", borderRadius: 4, margin: "18px 0 10px" }}
      >
        {parts.map((n, i) => (
          <span key={i} style={{ background: tint[i], width: (n / e.energy) * 100 + "%" }} />
        ))}
      </div>
      <div className={s.legend}>
        {parts.map((n, i) => (
          <span key={i}>
            <i style={{ background: tint[i], height: 10 }} />
            {panels[i]} {scalar(n)} nJ
          </span>
        ))}
      </div>
      <p className={s.quiet}>
        전기장 에너지가 어느 층에 있는지 나타냅니다. 기체에 있는 에너지와 빛으로 바뀌는 에너지는 다릅니다.
      </p>
      <Range
        name="양이온 한 단위당 방출 전자 γ"
        min={0}
        max={0.1}
        step={0.001}
        value={coefficient}
        onChange={set}
        format={(v) => v.toFixed(3)}
      />
      <Grid
        heads={["출발면", "이온 전하/출발", "3p/출발", "ρ", "γρ"]}
        rows={[
          [
            "위",
            scalar(front.ions),
            scalar(front.photons),
            rho(front.rho),
            (coefficient * front.rho).toFixed(3),
          ],
          [
            "아래",
            rho(rear?.ions),
            rear ? rear.photons.toPrecision(3) : "—",
            rho(rear?.rho),
            rear ? (coefficient * rear.rho).toFixed(3) : "—",
          ],
        ]}
      />
      <p className={s.quiet}>
        값이 1을 넘으면 같은 장이 유지되는 동안 다음 세대로 갈수록 평균이 커지는 조건입니다. 아래쪽에 틈이
        없으면 실험 항목 자체가 사라집니다.
      </p>
    </section>
  );
}

export function Light() {
  const [near, set] = useState(false),
    [under, turn] = useState(false),
    [dark, off] = useState(false);
  const index = (near ? 1 : 6) + (under ? 10 : 0);
  const ref = sources[Number(under) + (near ? 0 : 2)];
  return (
    <div className={s.plot}>
      <div className="picks">
        <button aria-pressed={near} onClick={() => set(true)}>
          0.05 mm
        </button>
        <button aria-pressed={!near} onClick={() => set(false)}>
          1.60 mm
        </button>
        <button aria-pressed={!under} onClick={() => turn(false)}>
          앞면
        </button>
        <button aria-pressed={under} onClick={() => turn(true)}>
          뒷면
        </button>
      </div>
      <div className={s.plate}>
        <Figure
          name={"flare-macro-" + index}
          alt={(under ? "유리 뒤" : "유리 앞") + "에서 출발한 전자의 들뜸 분포를 방울 옆에서 본 장면"}
        />
      </div>
      <Metrics
        items={[
          ["시작 전자", ref.samples.toLocaleString("ko-KR"), "개"],
          ["직접 들뜸", ref.events.toLocaleString("ko-KR"), "회"],
          ["전자 한 개당", (ref.events / ref.samples).toPrecision(4), "회"],
        ]}
      />
      <p className={s.quiet}>
        {under && near
          ? "좁은 뒤쪽에서 관측된 사건은 단 한 건입니다. 이 표본만으로 작은 차이를 비교할 수 없습니다."
          : "같은 노출과 같은 전자 수로 위치와 색을 비교합니다."}{" "}
        흰색 띠는 물체를 구별하도록 넣은 조명의 반사입니다.
      </p>
      <div className="picks">
        <button aria-expanded={dark} onClick={() => off((x) => !x)}>
          {dark ? "기준 장면 접기" : "반사광만 있는 기준 보기"}
        </button>
      </div>
      {dark && (
        <figure>
          <Figure name="flare-dark" alt="방출을 끈 1.60 mm 조건에서 흰 띠만 비치는 금속 표면" />
          <figcaption>1.60 mm, 같은 카메라, 방출광 끔</figcaption>
        </figure>
      )}
    </div>
  );
}

const wide = [...data.rows.filter((r) => r.group === "trade"), result(6, 90)!, result(6, 100)!].sort(
  (a, b) => a.pC! - b.pC!,
);
const base = result(1, 100)!;
export function Loss() {
  const [i, set] = useState(2);
  const row = wide[i];
  const q = compare(controls[1].capacitance, controls[6].capacitance);
  const v = energy(controls[6].mean, controls[6].area, row.pC!);
  const position = (n: number) => 60 + (n - 65) * 15;
  const vertical = (r: number) => 264 - 4.22 * r;
  return (
    <div className={s.plot}>
      <h3>멀리 둔 쪽에 남는 전하가 줄어든다면</h3>
      <div className="picks">
        <button aria-pressed={i === 2} onClick={() => set(2)}>
          같은 평균 전위차
        </button>
        <button aria-pressed={i === 5} onClick={() => set(5)}>
          같은 저장 에너지
        </button>
        <button aria-pressed={i === wide.length - 1} onClick={() => set(wide.length - 1)}>
          같은 전하
        </button>
      </div>
      <svg
        viewBox="0 0 635 323"
        role="img"
        aria-label="1.6 mm일 때 유리에 남은 전하에 따른 귀환 배율과 0.05 mm에서 100 pC인 대조군의 귀환 배율"
      >
        <g fontSize="17">
          <text x="18" y="18">
            귀환 배율 ρ
          </text>
          <path d="M60 32v232h530" stroke="#526068" fill="none" />
          {[
            [base.rho, "좁은 틈 · 100 pC"],
            [1 / 0.03, "γ = 0.03에서 세대 배율 1"],
          ].map(([r, label], k) => (
            <g key={k}>
              <path d={"M60 " + vertical(+r) + "H590"} stroke={colors[k]} strokeDasharray="6 7" />
              <text x="25" y={vertical(+r) + 5}>
                {Number(r).toFixed(0)}
              </text>
              <text x={k ? 82 : 568} textAnchor={k ? "start" : "end"} y={vertical(+r) - 10}>
                {label}
              </text>
            </g>
          ))}
          {wide.map((d, j) => (
            <g key={j}>
              <path
                d={"M" + position(d.pC!) + " " + vertical(d.low!) + "V" + vertical(d.high!)}
                stroke="#e7aa79"
                strokeWidth="2"
              />
              <circle
                cx={position(d.pC!)}
                cy={vertical(d.rho)}
                r={i === j ? 8 : 4}
                fill={i === j ? "#ff9758" : "#d4dbe2"}
              />
              {![2, 5].includes(j) && (
                <text x={position(d.pC!)} textAnchor="middle" y="286">
                  {d.pC!.toFixed(0)}
                </text>
              )}
            </g>
          ))}
          <text x="320" y="316" textAnchor="middle">
            넓은 틈에서 남는 전하 pC
          </text>
        </g>
      </svg>
      <Range
        name="비교할 대전량"
        min={0}
        max={wide.length - 1}
        value={i}
        onChange={set}
        format={(n) => wide[n].pC!.toFixed(2)}
        unit="pC"
      />
      <Metrics
        items={[
          ["좁은 틈 대비 ρ", scalar(row.rho / base.rho), "배"],
          ["평균 전위차", scalar(v.volts), "V"],
          ["저장 에너지", scalar(v.energy), "nJ"],
          ["γρ · γ 0.03", (0.03 * row.rho).toFixed(3)],
        ]}
      />
      <p className={s.status}>
        좁은 틈의 100 pC와{" "}
        {i === 2
          ? "평균 전위차를 같게 두면 " + scalar(q.constantVoltage) + " pC"
          : i === 5
            ? "저장 에너지를 같게 두면 " + scalar(q.constantWork) + " pC"
            : scalar(row.pC!) + " pC를 남긴 넓은 틈"}
        에서 비교했습니다. ρ의 표본 범위는 좁은 틈 {scalar(base.low!)}~{scalar(base.high!)}, 넓은 틈{" "}
        {scalar(row.low!)}~{scalar(row.high!)}입니다.
      </p>
    </div>
  );
}

export function Motion() {
  const [index, set] = useState(4),
    [rim, contact] = useState("1"),
    [power, resist] = useState(12);
  const t = delays[index];
  const group = record.cycles.filter((v) => v.h === 0.2 && v.panels === 12 && v.contact === +rim);
  const locate = (key: string, ms: number) => group.find((v) => v.key === key && v.slide_ms === ms)!;
  const current = types.map((k) => locate(k, t));
  const rows = data.rows.filter((x) => x.group === "cycle");
  const points = types.map((k) =>
    +rim === 1 ? rows.find((v) => v.key === "cycle-" + k + "-" + t) : undefined,
  );
  const mover = current[2];
  const X = (n: number) => 60 + 54 * n;
  const Y = (v: number) => 235 - v * 12;
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="가장자리의 추가 저항"
          options={{ 0: "없음", 1: "0.5 mm 상당", 2: "5 mm 상당", 3: "절연" }}
          value={rim}
          onChange={contact}
        />
        <Range
          name="면저항"
          min={10}
          max={14}
          value={power}
          format={(v) => "10^" + v + " Ω/□"}
          onChange={resist}
        />
      </div>
      <div className={s.legend}>
        {captions.map((v, i) => (
          <span key={v}>
            <i style={{ background: colors[i] }} />
            {v}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 603 304"
        role="img"
        aria-label="세 받침에서 유리의 면저항으로 환산한 진행 시간에 따라 대기까지 마친 뒤 남아 있는 에너지"
      >
        <g fontSize="16">
          {[0, 5, 10, 15].map((v) => (
            <g key={v}>
              <text x="22" y={Y(v) + 4}>
                {v}
              </text>
              <path d={"M50 " + Y(v) + "H564"} stroke="#3c4048" />
            </g>
          ))}
          <text x="20" y="25">
            nJ
          </text>
          {delays.map((t, i) => (
            <text key={i} x={X(i)} y="261" textAnchor="middle">
              {t}
            </text>
          ))}
          <text x="300" y="294" textAnchor="middle">
            환산 진행 시간 ms · 계산 지점마다 한 칸
          </text>
        </g>
        <path d={`M${X(index)} 36v204`} stroke="white" strokeDasharray="4 6" />
        {types.map((key, i) => (
          <g key={key}>
            <polyline
              fill="none"
              stroke={colors[i]}
              strokeWidth="2.7"
              points={delays.map((ms, j) => X(j) + "," + Y(locate(key, ms).energy)).join(" ")}
            />
            <circle cx={X(index)} cy={Y(current[i].energy)} r={5} fill={colors[i]} />
          </g>
        ))}
      </svg>
      <Range
        name="환산 진행 시간"
        min={0}
        max={delays.length - 1}
        value={index}
        onChange={set}
        format={(v) => delays[v] + " ms"}
      />
      <p className={s.quiet}>
        {t === 0
          ? "0은 전하가 옆으로 흐를 시간이 없는 한계입니다."
          : "이 면저항에서 4 mm를 움직이는 실제 시간은 " +
            Number(effective(t, power).toPrecision(5)) +
            " ms, 멈춘 뒤 더 기다리는 시간은 " +
            Number(effective(t / 5, power).toPrecision(5)) +
            " ms입니다."}
      </p>
      <Grid
        heads={["받침", "남은 전하 pC", "최대 전위차 V", "에너지 nJ", "γρ · γ 0.03"]}
        rows={current.map((v, i) => [
          captions[i],
          scalar(v.charge),
          v.peak.toFixed(1),
          v.energy.toFixed(3),
          points[i] ? (points[i]!.rho * 0.03).toFixed(3) : "—",
        ])}
      />
      <p className={s.quiet}>
        — 는 전자 궤적을 추가로 계산하지 않은 조건입니다. 가장자리의 추가 저항이 0.5 mm 상당인 경우에만 7개
        시점에서 계산했습니다. 각 배치는 다른 난수로 추적해 같은 장에서도 차이가 날 수 있습니다.
      </p>
      <h3>벌리는 동안의 에너지 합계</h3>
      <p className={s.status}>
        {mover.startEnergy.toFixed(3)} + {mover.work.toFixed(3)} − {mover.dissipation.toFixed(3)} ≈{" "}
        {mover.energy.toFixed(3)} nJ
      </p>
      <p className={s.quiet}>
        진행 직후 저장량에 받침을 떼는 사람이 공급하는 전기적 일을 더하고, 같은 시간 동안 저항에서 소모된 열을
        뺍니다. 기구의 마찰이나 무게를 이기는 일은 별도입니다. 섬광이 먼저 터지면 이 식에 기체가 가져간
        에너지도 포함해야 합니다.
      </p>
    </div>
  );
}
