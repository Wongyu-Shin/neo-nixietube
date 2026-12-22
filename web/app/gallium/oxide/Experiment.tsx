"use client";
import { useState } from "react";
import { Choice, Metrics, Range, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import {
  inventory,
  observations,
  reference,
  template,
  samples,
  water,
  type Surface,
  type Conditions,
} from "./model";
import c from "./oxide.module.css";

const fmt = (v: number, digits = 3) =>
  v === 0
    ? "0"
    : v < 0.001 || v >= 1e4
      ? v.toExponential(digits - 1)
      : Number(v.toPrecision(digits)).toString();
const oxy = [0, 0.001, 0.01, 0.03, 0.1, 0.3, 0.5, 1, 2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000];
const shades = ["#78c9de", "#f9b27a", "#b6dab2"];

export function Trace() {
  const [sel, set] = useState(1);
  const r = observations[sel];
  return (
    <div className={s.plot}>
      <h3>방울을 만들 때와 움직일 때의 기체를 따로 바꿔 보세요</h3>
      <div className={c.switches}>
        {observations.map((d, i) => (
          <button key={d.key} onClick={() => set(i)} aria-pressed={i === sel} className={s.chip}>
            {d.made} → {d.moved}
          </button>
        ))}
      </div>
      <svg className={c.diagram} viewBox="0 0 680 232" role="img" aria-label={r.start + " · " + r.path}>
        <defs>
          <pattern
            id="s5film"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(33)"
          >
            <path d="M0 0v7" stroke="#99b6bd" strokeWidth="4" />
          </pattern>
          <radialGradient id="s5drop" cx=".37" cy=".28">
            <stop stopColor="#fff7ed" />
            <stop offset=".17" stopColor="#adbfc4" />
            <stop offset=".26" stopColor="#ddedee" />
            <stop offset=".44" stopColor="#475960" />
            <stop offset=".68" stopColor="#151e25" />
            <stop offset="1" stopColor="#a4c3c7" />
          </radialGradient>
        </defs>
        <rect x="5" y="36" width="670" height="153" rx="13" fill="#142026" stroke="#8cabb9" />
        <g fill="#cadadd" fontSize={17} textAnchor="middle">
          <text x="101" y="21">
            첫 자리
          </text>
          <text x="339" y="21">
            이동 경로
          </text>
          <text x="578" y="21">
            도착
          </text>
        </g>
        <path d="M170 67H501l-14 -6M501 67l-14 6" fill="none" stroke={shades[1]} strokeWidth={2} />
        {r.streak && <path d="M99 83H539V153H99Z" fill="url(#s5film)" opacity=".76" />}
        <circle
          cx="100"
          cy="118"
          r="39"
          stroke={r.first ? shades[1] : "#668591"}
          strokeWidth={sel === 4 ? 7 : 2}
          strokeDasharray={r.first ? "0" : "6 5"}
          fill={r.first && sel !== 4 ? "url(#s5film)" : "#142026"}
        />
        <circle cx="578" cy="118" r="46" fill="url(#s5drop)" stroke="#dee3de" />
        <g fill="#b7c6ce" fontSize={17}>
          <text x="16" y="220">
            {r.ref}
          </text>
          <text textAnchor="end" x="661" y="220">
            빗금은 보이는 흔적 · 크기는 개념도
          </text>
        </g>
      </svg>
      <div aria-live="polite" className={c.note}>
        <b>{r.start}</b>
        <span>{r.path}</span>
      </div>
      <p className={s.quiet}>
        {sel === 4
          ? "질소에서 넣고 둘레만 공기에 5분 노출한 뒤, 다시 질소에 16시간 두고 기울인 추가 대조군입니다."
          : "질소 조건에서는 산소가 0.01 ppm 미만이었습니다. 금속의 조성은 EGaIn, 두 유리판의 간격은 3 mm입니다."}{" "}
        흔적의 모양이나 전도율, 전하량을 그림에서 읽을 수 없습니다.
      </p>
    </div>
  );
}

export function Inventory() {
  const [o, set] = useState<Conditions>(reference);
  function change(t: Partial<Conditions>) {
    set((old) => ({ ...old, ...t }));
  }
  const r = inventory(o),
    cols = [
      { label: "기체 속 산소 → 방울 표면", v: r.whole },
      { label: "기체 속 산소 → 선택 영역", v: r.first },
      { label: "유리의 물 → 선택 영역", v: r.extra },
    ];
  const current = o.water !== "dry";
  const max = Math.max(0.5, ...cols.map((d) => d.v));
  const f = (x: number) => (Math.log1p(x / 0.001) / Math.log1p(max / 0.001)) * 610;
  const oxygen = (a: number) => fmt(a, 4);
  return (
    <div className={s.plot}>
      <h3>기체에 있던 산소가 전부 산화막이 된다면</h3>
      <div className={s.panes}>
        <Choice
          name="상자 내부 부피"
          value={String(o.volume)}
          onChange={(v) => change({ volume: Number(v) })}
          options={{ "7.875": "35 × 25 × 9 mm", "2": "2 mL", "20": "20 mL", "100": "100 mL" }}
        />
        <Choice
          name="비교할 방울"
          value={String(o.drop)}
          onChange={(v) => change({ drop: Number(v) })}
          options={Object.fromEntries(samples.map((p, i) => [i, p.mass + " g"]))}
        />
        <Choice
          name="전체 압력"
          value={String(o.pressure)}
          options={{ 20: "20 Torr", 40: "40 Torr", 100: "100 Torr", 760: "760 Torr" }}
          onChange={(v) => change({ pressure: Number(v) })}
        />
        <Range
          name="처음 산소 몰분율"
          value={oxy.indexOf(o.ppm)}
          min={0}
          max={oxy.length - 1}
          onChange={(v) => change({ ppm: oxy[v] })}
          format={(v) => oxygen(oxy[v])}
          unit="ppm"
        />
        <Range
          name="산소를 모을 면적"
          value={o.area}
          min={1}
          max={100}
          unit="mm²"
          onChange={(area) => change({ area })}
        />
        <Choice
          name="가정한 산화막 밀도"
          value={String(o.density)}
          options={{ "4.5": "4.5 g/cm³", "5.054": "5.054 g/cm³", "5.8": "5.8 g/cm³" }}
          onChange={(v) => change({ density: Number(v) })}
        />
      </div>
      <Metrics
        items={[
          ["남은 기체 공간", fmt(r.v, 4), "mL"],
          ["O₂ 분자", fmt(r.molecules), "개"],
          ["Ga₂O₃ 환산 질량", fmt(r.gasMass), "ng"],
          ["0.5 nm로 덮는 면적", fmt(r.areaHalf), "mm²"],
        ]}
      />
      <Choice
        name="비교할 흡착수 양 · 상대습도 100%에서 두 시간 뒤"
        value={o.water}
        options={Object.fromEntries(Object.entries(water).map(([k, v]) => [k, v.label]))}
        onChange={(v) => change({ water: v as Surface })}
      />
      <svg
        viewBox="0 0 660 272"
        className={c.diagram}
        role="img"
        aria-label="같은 산소를 서로 다른 면적에 모으거나 물에서 얻었을 때의 산화막 환산 두께"
      >
        <path d={"M" + (22 + f(0.5)) + " 12V222"} strokeDasharray="3 6" stroke="#a1b0b9" />
        {cols.map((b, i) => (
          <g key={i} transform={"translate(22 " + (i * 74 + 7) + ")"} fill={shades[i]}>
            <text y="19" fontSize="18">
              {b.label}
            </text>
            <text x="610" y="19" textAnchor="end" fontSize="19">
              {fmt(b.v)} nm
            </text>
            <rect y="30" width="610" height="17" fill="#29333a" rx="3" />
            <rect y="30" width={f(b.v)} height="17" rx="3" />
          </g>
        ))}
        <text x={Math.max(120, 22 + f(0.5))} y="241" fontSize="17" textAnchor="end" fill="#d2dce0">
          0.5 nm 기준
        </text>
        <text x="634" y="263" fontSize="16" textAnchor="end" fill="#93a6af">
          막대 길이 ∝ log(1 + 두께 / 0.001 nm)
        </text>
      </svg>
      <p aria-live="polite">
        방울의 바닥을 뺀 표면은 {fmt(r.skin)} mm²입니다. 그 위를 0.5 nm 두께로 전부 덮을 산소는 약{" "}
        <b>{fmt(r.targetPpm)} ppm</b>입니다. 산소가 한 곳에만 모이면 같은 양으로도 이동 흔적 한 부분을 훨씬
        두껍게 덮을 수 있습니다.
      </p>
      <p>
        {current ? (
          <>
            {water[o.water].label}의 기포에서 역산한 수소 {water[o.water].pmol} pmol/mm²를 적용하면, 이 영역의
            물에 든 산소 원자 수는 기체에 O₂를 <b>{fmt(r.waterPpm)} ppm</b> 넣은 것과 같습니다. 물이 전부
            반응한다고 둔 독립 비교입니다. 건조한 상태에서 이 양이 남는다고 가정하지 않습니다.
          </>
        ) : (
          "물의 기여를 제외했습니다. 기체 속 수분과 유리에서 나올 수 있는 수분은 별도로 확인합니다."
        )}
      </p>
      <p className={s.quiet}>
        첫째와 둘째 막대는 같은 분자를 두 번 배치한 결과입니다. 셋을 더하지 않습니다. 0.5 nm 미만에서는
        군데군데만 덮였을 수도 있습니다. 면적 평균이 한 원자보다 작아도 연속된 막이 그 두께로 존재한다는 뜻은
        아닙니다.
      </p>
      <details>
        <summary>같은 압력이 계속 유지되는 큰 용기와 비교</summary>
        <p>
          산소 분압을 계속 {fmt(o.pressure * o.ppm)} × 10⁻⁶ Torr로 유지하면{" "}
          {r.seconds === null ? (
            "산소 노출량이 늘지 않습니다."
          ) : (
            <>
              노출량 180 L에 <b>{fmt(r.seconds)}초</b> 만에 도달합니다.
            </>
          )}{" "}
          L은 랭뮤어로, 산소 분압과 시간을 곱한 10⁻⁶ Torr·s입니다. 이 계산에는 흡착에 따른 압력 감소가
          없습니다. 밀봉한 작은 상자에서는 산소가 소모되면 분압도 낮아집니다.
        </p>
        <p>
          95 pC는 기본전하 약 5.93억 개입니다. 선택한 기체 안에는 그 한 개당 O₂ 분자가 {fmt(r.perElectron)}개
          있습니다. 산소가 전자를 이 비율로 만든다는 뜻은 없습니다. 재료 표면의 화학 상태에는 영향을 주면서
          거시적인 막을 덮기에는 모자랄 수 있는 양입니다.
        </p>
      </details>
      <button type="button" className={s.chip} onClick={() => set(reference)}>
        처음 조건으로
      </button>
    </div>
  );
}

export function Form() {
  const [trials, set] = useState(3);
  return (
    <div className={s.plot}>
      <Range name="재료마다 준비한 독립 시편 묶음" value={trials} min={1} max={10} onChange={set} />
      <p>
        두 표면에서 공정 대조, 정지 대조, 첫 이동, 10회, 100회를 기록할 빈 표 {trials * 10}행입니다. 반복
        관찰은 같은 시편 번호를 유지합니다.
      </p>
      <button className="btn" onClick={() => saveText("glass-trail.csv", template(trials))}>
        금속 자국과 전하량 기록지 내려받기
      </button>
    </div>
  );
}
