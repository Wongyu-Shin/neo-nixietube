"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, f, inks } from "../charts";
import data from "../rings.json";
import { bands, devices, frame, positions, radii, readable, spec } from "./model";
import { invert, synthesize } from "./inverse";
import p from "./panel.module.css";

export function Outline({ mask, pose }: { mask: string; pose: number }) {
  const z = spec(mask).rows[pose],
    bands0 = bands(mask);
  const scale = 28;
  const vals = data.shapes[pose];
  const path = (sign: number) =>
    (sign > 0 ? vals.profile : vals.profile.slice().reverse())
      .map(([r, y]) => [225 + sign * r * scale, 72 + (z.h / 2 - y) * scale].join(","))
      .join(" ");
  const x = (v: number) => 225 + v * scale;
  return (
    <>
      <div className={css.graph}>
        <svg
          viewBox="0 0 450 332"
          className={p.drawing}
          role="img"
          aria-label="방울 옆면과 두 유리판의 접촉 자국. 안쪽 짙은 원은 아직 젖어 있고 밝은 테두리는 새로 드러난 유리입니다."
        >
          <defs>
            <linearGradient id="capillary-profile" x1="0" x2="1">
              <stop stopColor="#647987" />
              <stop offset=".18" stopColor="#d6e7ec" />
              <stop offset=".3" stopColor="#465862" />
              <stop offset=".6" stopColor="#9cb3c3" />
              <stop offset=".78" stopColor="#e7eded" />
              <stop offset="1" stopColor="#587580" />
            </linearGradient>
          </defs>
          <polygon
            points={path(1) + " " + path(-1)}
            fill="url(#capillary-profile)"
            stroke="#dce9ef"
            strokeWidth=".8"
          />
          {z.R.map((r, i) => {
            const outer = data.r0[i],
              k = bands0[i],
              tint = inks[i];
            const y = 72 + ((i ? -1 : 1) * z.h * scale) / 2;
            const gap = spec(mask).params[0] * scale;
            return (
              <g key={i}>
                <rect x={83} width={284} y={i ? y - gap : y} height={gap} fill="#648da9" stroke="#8fb3c6" />
                {[-1, 1].map((side) => (
                  <g key={side}>
                    <line x1={x(side * r)} y1={y} x2={x(side * outer)} y2={y} stroke={tint} strokeWidth={3} />
                    <line
                      x1={x(side * k.inner)}
                      x2={x(side * k.outer)}
                      y1={y + (i ? -1 : 1) * (gap + 2)}
                      y2={y + (i ? -1 : 1) * (gap + 2)}
                      stroke="#ffe2a1"
                      strokeWidth={3}
                    />
                  </g>
                ))}
                <line
                  x1={x(-k.ref)}
                  x2={x(k.ref)}
                  y1={y + (i ? -1 : 1) * (gap + 2)}
                  y2={y + (i ? -1 : 1) * (gap + 2)}
                  stroke="#eec67c"
                  strokeWidth={3}
                />
                <g transform={"translate(" + (i ? 333 : 117) + ",229)"}>
                  <circle r="83" fill="#1a222a" stroke="#2a394a" />
                  <circle r={outer * 23} fill={tint} opacity=".85" />
                  <circle r={r * 23} fill="#475664" />
                  <circle r={k.ref * 23} fill="none" stroke="#f0d293" strokeWidth="1.3" />
                  <circle
                    r={(23 * (k.inner + k.outer)) / 2}
                    fill="none"
                    strokeWidth={23 * (k.outer - k.inner)}
                    stroke="#f5d18b"
                    opacity=".45"
                  />
                  {[k.outer, k.inner].map((a) => (
                    <circle key={a} r={23 * a} fill="none" stroke="#ffe7b1" strokeWidth=".95" />
                  ))}
                  <text textAnchor="middle" y="5" className={p.body} style={{ fill: "#fff" }}>
                    {i ? "위" : "아래"}
                  </text>
                  <text textAnchor="middle" y="101">
                    {f(z.dry[i])} mm²
                  </text>
                </g>
              </g>
            );
          })}
          <line x1="55" x2="55" y1={72 - z.h * 14} y2={72 + z.h * 14} stroke="#839baa" />
          <rect x="8" y="57" width="66" height="29" fill="#0c1014" />
          <text x="38" y="77" textAnchor="middle">
            {f(z.h)}
          </text>
          <text x="415" y="77" textAnchor="middle">
            mm
          </text>
        </svg>
      </div>
      <div className={s.legend}>
        {["아래 유리 노출", "위 유리 노출", "감지 고리와 원판", "젖은 곳"].map((u, i) => (
          <span key={u}>
            <i style={{ background: [...inks.slice(0, 2), "#f5d18b", "#475664"][i] }} />
            {u}
          </span>
        ))}
      </div>
    </>
  );
}
export function Plates() {
  const [label, device] = useState("thin"),
    [index, move] = useState(frame(2.7));
  const [x, low] = useState(-6),
    [y, high] = useState(3),
    [initial, offset] = useState(20);
  const [late, reset] = useState(false);
  const A = spec(label).rows,
    z = A[index],
    reading = synthesize(z, x, y, initial, late ? A[0] : undefined);
  const result = invert(reading);
  const [estimate, other] = result.ok ? result.sigma : [null, null];
  const safe = z.error.every((e) => e !== null && e <= 0.6) && !late;
  const alts = [
    [-6, 3, 20],
    [-6, 6, 0],
    [-6, 0, 0],
    [0, 0, 30],
    [-0.25, 0.1, -20],
  ];
  return (
    <div className={s.plot}>
      <h3>판 간격을 늘려 처음 드러나는 고리를 찾아보세요</h3>
      <Choice name="시편" options={devices} value={label} onChange={device} />
      <div className="picks">
        {[2, 2.2, 2.21, 2.5, 2.7, 3, 3.2].map((h) => (
          <button key={h} onClick={() => move(frame(h))} aria-pressed={z.h === h}>
            {f(h)} mm
          </button>
        ))}
      </div>
      <Outline mask={label} pose={index} />
      <Range
        name="두 유리 사이"
        value={index}
        min={0}
        max={A.length - 1}
        format={(i) => f(positions[i]) + " mm"}
        onChange={move}
      />
      <Metrics
        items={[
          ["아래 접촉각", f(data.shapes[index].angles[0], 1), "°"],
          ["위 접촉각", f(data.shapes[index].angles[1], 1), "°"],
          ["아래 유효 면적", f(z.truth[0][0], 3), "mm²"],
          ["위 유효 면적", f(z.truth[1][1], 3), "mm²"],
        ]}
      />
      <p className={s.quiet}>
        옆면은 간격과 곡면의 비율을 유지했습니다. 전극 두께와 접촉 표시는 읽기 좋게 확대했습니다. 두 원 안의
        색은 노출 면적만 보여 줍니다. 아직 전하량을 대입하지 않은 상태입니다.
      </p>
      <h3>가상의 전하를 넣고 전극에서 거꾸로 읽기</h3>
      <div className="picks">
        {alts.map(([v, w, a], i) => (
          <button
            key={i}
            aria-pressed={v === x && w === y && a === initial}
            onClick={() => {
              low(v);
              high(w);
              offset(a);
            }}
          >
            {["반대 부호", "크기가 같은 반대 부호", "한 면만", "방울만 대전", "작은 신호"][i]}
          </button>
        ))}
      </div>
      <div className={s.panes}>
        <Range name="아래에 남긴 전하" value={x} min={-6} max={6} step={0.05} unit="µC/m²" onChange={low} />
        <Range name="위에 남긴 전하" value={y} min={-6} max={6} step={0.05} unit="µC/m²" onChange={high} />
        <Range
          name="방울의 초기 전하"
          value={initial}
          min={-30}
          max={30}
          step={1}
          unit="pC"
          onChange={offset}
        />
        <Choice
          name="영점 기준"
          value={late ? "late" : "early"}
          options={{ early: "빈 시험대", late: "방울을 놓은 뒤" }}
          onChange={(v) => reset(v === "late")}
        />
      </div>
      <Metrics
        items={reading.q.map((n, i) => [["아래 원판", "아래 고리", "위 원판", "위 고리"][i], f(n, 3), "pC"])}
      />
      {result.ok && z.error.every((e) => e !== null) ? (
        <>
          <div className={p.two}>
            {[estimate, other].map((item, i) => (
              <div key={i} className={p.result} data-side={i}>
                <strong>{i ? "위" : "아래"} 추정</strong>
                <output>{f(item!, 3)}</output>
                <span>
                  입력 {f(i ? y : x)} µC/m²
                  <br />
                  계기 오차만 반영하면 {result.bounds[i].map((t) => f(t, 3)).join(" ~ ")}
                </span>
              </div>
            ))}
          </div>
          <p className={safe ? s.status : s.warn}>
            {late
              ? "지각 영점 시험입니다. 방울을 올릴 때 감지판에 먼저 들어온 전하가 기록에서 사라져, 뒤에서 빼는 양도 틀어집니다."
              : (safe ? "오차 목표 안입니다. " : "판정을 보류합니다. ") +
                "계기와 모형의 오차 상한을 합산하면 아래 " +
                readable(z.error[0]) +
                ", 위 " +
                readable(z.error[1]) +
                " µC/m²입니다. 비교 목표는 양쪽 모두 0.60 이하입니다."}
          </p>
        </>
      ) : (
        <p className={s.warn}>
          {z.dry[0] === 0 || z.dry[1] === 0
            ? "한 면 이상에서 새로 노출된 자리가 없습니다. 이 기록으로 대전 성능을 판정하지 않습니다."
            : "주어진 오차 안에서 두 면을 구분하기 어렵습니다. 간격을 더 벌려 보세요."}
        </p>
      )}
      <details>
        <summary>고리 위치에 따라 감도가 어떻게 달라지나</summary>
        <Trace
          x={radii}
          series={z.field.map((v, i) => ({ name: i ? "위 고리" : "아래 고리", values: v }))}
          label="중심에서 떨어진 거리와 각 고리가 자기 면의 전하를 읽는 비율"
          ticks={[1.8, 2.2, 2.6, 3, 3.5]}
          unit="mm"
        />
        <p className={s.quiet}>
          가로축은 중심에서의 거리입니다. 세로축은 바로 그 위치에 단위 전하를 놓았을 때, 원판 신호를 빼고 방울
          전위를 고정한 고리가 읽는 반대 부호 신호의 비율입니다. 고리 근처의 작은 구간이 판독을 주도합니다.
        </p>
      </details>
    </div>
  );
}
