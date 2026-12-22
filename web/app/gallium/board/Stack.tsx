"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks } from "../charts";
import { bends, choices, sizes, variants } from "./model";
import board from "../rim-board-drc.json";

const nets = { Q: "Q · 둘레에서 감지", R: "R · 중앙에서 기준", G: "G · 두 고리 차폐" };
const mount = { clamp: "기울기와 위치 고정", hinge: "가장자리 회전 허용", slip: "회전과 반경 이동 허용" };
const pads = [["R", -12, 0], ["Q", 12, 0], ...[-12, 12].flatMap((x) => [-3, 3].map((y) => ["G", x, y]))] as [
  string,
  number,
  number,
][];

export function Stack() {
  const [net, choose] = useState("Q"),
    [height, move] = useState(108);
  const row = variants.find(
    (v) => v.group === "base" && v.gap === 0.01 && Math.abs(v.h * 100 - height) < 0.01,
  )!;
  const fill = (n: string) => (net === n ? (n === "Q" ? inks[0] : n === "G" ? inks[2] : inks[1]) : "#475158");
  return (
    <div className={s.plot}>
      <h3>구리판에서 뒷면 단자까지 따라가기</h3>
      <div className="picks">
        {Object.entries(nets).map(([k, label]) => (
          <button key={k} onClick={() => choose(k)} aria-pressed={k === net}>
            {label}
          </button>
        ))}
      </div>
      <div className={p.two}>
        {[false, true].map((rear) => (
          <svg
            key={String(rear)}
            viewBox="0 0 350 354"
            role="img"
            className={p.drawing}
            aria-label={rear ? "기판을 Y축으로 뒤집어 본 뒷면" : "액체가 닿았던 원과 전극의 평면도"}
          >
            <text x="175" y="25" textAnchor="middle" className={p.body}>
              {rear ? "뒤집은 면 · 납땜 단자" : "유리 쪽 · 위에서 내려다봄"}
            </text>
            <g transform={"translate(175 191) scale(" + (rear ? -10 : 10) + " -10)"}>
              <rect
                x={-15}
                y={-15}
                width={30}
                height={30}
                fill="#123e38"
                stroke="#789892"
                strokeWidth={0.09}
              />
              {[-12.5, 12.5].flatMap((x) =>
                [-12.5, 12.5].map((y) => (
                  <circle
                    key={x + ":" + y}
                    cx={x}
                    cy={y}
                    r={1.1}
                    fill="#0b0e10"
                    stroke="#afa472"
                    strokeWidth={0.08}
                  />
                )),
              )}
              {rear ? (
                <>
                  <rect x={-14.55} y={-14.55} width={29.1} height={29.1} fill={fill("G")} opacity={0.3} />
                  {(
                    [
                      ["R", 0, -12],
                      ["Q", 4.88, 12],
                    ] as const
                  ).map(([k, x, y]) => (
                    <g key={k}>
                      <line x1={x} x2={y} stroke="#0d1514" strokeWidth={0.8} />
                      <line x1={x} x2={y} stroke={fill(k)} strokeWidth={0.3} />
                    </g>
                  ))}
                  {pads.map(([k, x, y]) => (
                    <circle
                      key={x + ":" + y}
                      cx={x}
                      cy={y}
                      r={0.8}
                      fill={fill(k)}
                      stroke="#0e1e17"
                      strokeWidth=".22"
                    />
                  ))}
                </>
              ) : (
                <>
                  <rect x={-11.4} y={-11.4} width={22.8} height={22.8} fill="#201e19" />
                  <circle r={10.5} fill={fill("G")} />
                  <circle r={5.38} fill="#11151a" />
                  <circle r={5.18} fill={fill("Q")} />
                  <circle r={4.58} fill="#11151a" />
                  <circle r={4.38} fill={fill("G")} />
                  <circle r={3.8} fill="#11151a" />
                  <circle r={3.6} fill={fill("R")} />
                  <circle r={9.175} fill="none" stroke="#9cbfbd" strokeWidth="2.35" opacity=".27" />
                  <circle r={row.r0} fill="none" stroke="#101413" strokeWidth=".1" />
                  <circle
                    r={row.old}
                    fill="none"
                    stroke="white"
                    strokeDasharray=".32 .26"
                    strokeWidth=".08"
                  />
                </>
              )}
              {board.through.map(([k, x, y], i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={0.1}
                  stroke={net === k ? "white" : "#85908a"}
                  fill="#0c1016"
                  strokeWidth={net === k ? 0.13 : 0.04}
                />
              ))}
            </g>
            {rear ? (
              <>
                {pads.map(([k, x, y]) => (
                  <text key={x + ":" + y} x={175 - 8 * x} y={196 - y * 10} textAnchor="middle">
                    {k}
                  </text>
                ))}
                <text x={175} y={91} textAnchor="middle">
                  NXL-01
                </text>
                <text x={175} y={299} textAnchor="middle">
                  A1
                </text>
              </>
            ) : (
              <>
                <text x={175} y={89} textAnchor="middle">
                  22 × 22 mm
                </text>
                <text x={175} y={306} textAnchor="middle">
                  30 × 30 mm
                </text>
              </>
            )}
          </svg>
        ))}
      </div>
      <p className={s.quiet}>
        {net === "Q"
          ? "반지름 4.58–5.18 mm의 구리 고리입니다. 오른쪽 구멍을 지나 뒤집은 면의 왼쪽 가운데 단자로 나옵니다."
          : net === "R"
            ? "반지름 3.60 mm 원판입니다. 가운데 구멍에서 뒤집은 면의 오른쪽 가운데 단자로 나옵니다."
            : "금속과 다른 외부 물체 사이의 전기장을 가로막습니다. 안쪽 2개와 바깥쪽 4개 구멍이 뒷면 구리판과 이어집니다. 뒷면에 옅게 칠한 영역은 연결 관계를 나타냅니다."}
      </p>
      <Range
        name="유리 사이 간격"
        min={107}
        max={109}
        value={height}
        onChange={move}
        format={(k) => f(k * 0.01, 2) + " mm"}
      />
      <svg
        className={p.drawing}
        viewBox="0 0 480 111"
        role="img"
        aria-label="전극의 안쪽 경계부터 바깥쪽까지 금속이 덮은 길이"
      >
        {[
          [4.38, 4.58, "#21252b"],
          [4.58, 5.18, inks[0]],
          [5.18, 5.38, "#21252b"],
        ].map(([l, r, c]) => (
          <rect
            key={l}
            x={20 + (+l - 4.38) * 440}
            y={66}
            width={(+r - +l) * 440}
            height="16"
            fill={String(c)}
          />
        ))}
        <rect x="20" y="38" width="440" height="21" fill="#294c5b" />
        <rect x="20" y="17" width={(row.r0 - 4.38) * 440} height="21" fill="#94a1b0" />
        <rect
          x={20 + (row.r0 - 4.38) * 440}
          y="34"
          width={(row.old - row.r0) * 440}
          height="4"
          fill={inks[3]}
        />
        <text x="25" y="32" fill="#1d2329" style={{ fill: "#11151b" }}>
          GaInSn
        </text>
        <text x="452" y="31" textAnchor="end">
          노출 {f(1000 * (row.old - row.r0), 1)} µm
        </text>
        {[4.58, 5.18].map((x) => (
          <text key={x} textAnchor="middle" x={20 + (x - 4.38) * 440} y={102}>
            {x} mm
          </text>
        ))}
      </svg>
      <p className={s.quiet}>
        점선은 유리를 처음 적신 반지름 {f(row.old, 3)} mm입니다. 검은 선이 {f(row.r0, 3)} mm로 들어오며 연두색
        구간이 드러납니다. 아래 확대도는 가로 거리만 같은 비율입니다.
      </p>
      <Metrics
        items={[
          ["기준 원판", f(row.Cref), "pF"],
          ["감지 고리", f(row.Cring), "pF"],
          ["기준 계수 α", f(row.alpha, 4)],
        ]}
      />
      <p className={s.quiet}>
        0.17 mm 유리, 바깥 공기층 10 µm에서 계산한 전극의 자체 정전용량입니다. 배선과 계측기 용량은 별도로
        더해야 합니다.
      </p>
    </div>
  );
}

export function Support() {
  const [t, thickness] = useState(170),
    [r, seat] = useState(8),
    [mode, hold] = useState("slip"),
    [film, spacer] = useState(10);
  const rows = bends.filter((z) => Math.abs(z.t * 1000 - t) < 0.01 && z.radius === r && z.support === mode);
  const peak = Math.max(...rows.map((z) => z.bow_um));
  return (
    <div className={s.plot}>
      <h3>유리가 휘어 구리와 닿을까</h3>
      <div className={p.two}>
        <Choice name="유리 고정법" options={mount} value={mode} onChange={hold} />
        <Range name="선별한 두께" unit="µm" min={130} max={170} step={20} value={t} onChange={thickness} />
        <Range name="받침의 안쪽 반지름" min={6} max={10} step={2} value={r} unit="mm" onChange={seat} />
        <Range name="바깥 간격재" min={0} max={35} step={1} value={film} unit="µm" onChange={spacer} />
      </div>
      <div className={p.result}>
        <strong>{peak < film ? "남는 최소 틈" : "접촉 가능 · 계산 중단"}</strong>
        <output>{f(film - peak)} µm</output>
        <span>두 시점 중 더 큰 처짐 {f(peak)} µm를 뺀 값</span>
      </div>
      <Grid
        heads={["지지점 간격", "접촉선에서", "방울 중심에서", "한쪽 최대 처짐"]}
        rows={rows.map((z) => [
          f(z.physical) + " mm",
          f(z.gap, 4) + " mm",
          f(z.center_gap, 4) + " mm",
          f(z.bow_um, 2) + " µm",
        ])}
      />
      <p className={s.quiet}>
        하중은 액체의 압력과 표면장력, 중력입니다. 가장자리를 따라 연속적으로 받치고 안팎의 기압이 같다고
        둡니다. 기판의 활 모양 휨과 먼지, 마감 높이 차이도 이 여유 안에 들어야 합니다. 음수는 접촉 뒤 눌리는
        양이 아닙니다.
      </p>
    </div>
  );
}

export function Geometry() {
  const [mass, weigh] = useState("0.5"),
    [t, pick] = useState("1"),
    [d, air] = useState(10);
  const [gate, limit] = useState("0.3"),
    [v, potential] = useState("3");
  const series = sizes.filter(
    (z) => z.mass === +mass && z.k === (t === "1" ? 6.7 : 4.6) && z.t === (t === "2" ? 0.1 : 0.17),
  );
  const gaps = [0, 10, 40];
  const rows = series.filter((z) => z.gap === d / 1000);
  const masks = choices.filter((z) => z.gate === +gate && z.mv === +v).sort((a, b) => b.allowed - a.allowed);
  const at = masks.findIndex((z) => z.center === 4.88 && z.width === 0.6 && z.ref === 3.7 && z.slot === 0.2);
  return (
    <div className={s.plot}>
      <h3>처음 방울을 얼마나 납작하게 만들까</h3>
      <div className={p.two}>
        <Choice
          name="액체 질량"
          value={mass}
          onChange={weigh}
          options={{ "0.3": "0.30 g", "0.5": "0.50 g", "0.75": "0.75 g" }}
        />
        <Choice
          name="두께와 상대유전율"
          value={t}
          onChange={pick}
          options={{ "0": "170 µm · 4.6", "1": "170 µm · 6.7", "2": "100 µm · 4.6" }}
        />
      </div>
      <Trace
        x={rows.map((r) => r.start)}
        series={gaps.map((g) => ({
          name: "공기층 " + g + " µm",
          values: series.filter((z) => z.gap === g / 1000).map((z) => z.signal),
        }))}
        label="시작 간격 (mm)과 0.1 ms 뒤를 반영한 고리 신호 (pC)"
        unit="pC"
        baseline={0}
        dots
      />
      <Range
        name="표에서 볼 바깥 공기층"
        min={0}
        max={2}
        value={gaps.indexOf(d)}
        format={(i) => gaps[i] + " µm"}
        onChange={(i) => air(gaps[i])}
      />
      <Grid
        heads={["시작 → 관측 (mm)", "고리 중심", "가장자리 속도", "Weᵣ", "신호"]}
        rows={rows.map((z) => [
          f(z.start) + " → " + f(z.h, 3),
          f(z.center) + " mm",
          f(z.velocity * 50, 1) + " mm/s",
          f(z.we_r, 3),
          short(z.signal) + " pC",
        ])}
      />
      <p className={s.quiet}>
        간격을 50 mm/s로 벌린다고 가정합니다. 두 면의 접촉선이 모두 풀린 뒤 40 µm 더 벌어진 부근을 봅니다.
        시작 간격과 질량을 바꿀 때는 젖은 반지름에 맞춰 고리 자체를 옮겼습니다.
      </p>
      <h3>같은 방울에 전극 패턴 161개를 대입하면</h3>
      <div className={p.two}>
        <Choice
          name="조합을 비교할 원판 신호 상한"
          value={gate}
          onChange={limit}
          options={{ "0.3": "0.30 pC", "1": "1.00 pC", "3": "3.00 pC" }}
        />
        <Choice
          name="젖은 면의 전위 변화 한도"
          value={v}
          onChange={potential}
          options={{ "1": "±1 mV", "3": "±3 mV", "10": "±10 mV" }}
        />
      </div>
      <Grid
        heads={["순위", "중심 / 폭 (mm)", "첫 틈 중심 / 틈 폭", "허용 오차"]}
        rows={Array.from(new Set([0, 1, 2, at])).map((i) => {
          const z = masks[i];
          return [
            String(i + 1) + (i === at ? " · 선택" : ""),
            f(z.center) + " / " + f(z.width),
            f(z.ref) + " / " + f(z.slot),
            f(z.allowed, 4) + " pC",
          ];
        })}
      />
      <p className={s.quiet}>
        기준 질량 0.50 g, 시작 간격 1.00 mm로 돌아와 관측 간격 1.07·1.08·1.09 mm와 공기층 0·10·20 µm를 섞은
        결과입니다. 음수는 계측 오차를 0으로 놓아도 이 검사로 구분을 보장할 수 없는 경우입니다.
      </p>
    </div>
  );
}
