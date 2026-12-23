"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { f, Switch } from "../tilt/Chart";
import t from "./traces.json";
import data from "./collar.json";
import { bound, guarded, limit, sphere } from "./math";
import s from "../loupe/loupe.module.css";
import c from "../core/slate.module.css";
import lab from "./stagger.module.css";
const widths = { "5": "5 mm", "6": "6 mm", "8": "8 mm", "10": "10 mm" };
export function Envelope() {
  const [radius, set] = useState(1.4);
  const [width, pick] = useState<keyof typeof widths>("6");
  const [extra, pad] = useState(0.01);
  const [position, place] = useState(0.4);
  const w = Number(width);
  const samples = data.rows.filter((a) => a.width === w);
  const sums = (["A_fF", "B_fF"] as const).map((k) =>
    [-1, 1].reduce((a, d) => a + Math.max(...samples.filter((x) => x.x * d > 0).map((x) => x[k])), 0),
  );
  const m = Math.max(...sums) + extra;
  const y = t.soda.signals.pair[60];
  const g = guarded(radius, m);
  const b = bound(y, [g, g]);
  const max = limit(y, 0.1, 0, 130, radius);
  const span = w / 2 - 2.35;
  const mismatch = position > span + 1e-12;
  const cx = 154,
    cy = 114,
    scale = 30;
  const x = (a: number) => cx + a * scale,
    z = (v: number) => cy - v * scale;
  const side = (a: number) => 480 + 23 * a;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>작은 구와 큰 도체로 둘러싸기</b>
        <span>맨유리 · 기준형</span>
      </div>
      <Switch name="비교 도체 길이" value={width} options={widths} change={pick} />
      <svg
        viewBox="0 0 640 282"
        className={lab.wave}
        role="img"
        aria-label="두 유리관의 단면과 방울 안쪽의 구, 바깥 비교 도체를 겹친 단면"
      >
        <g fontSize={16} textAnchor="middle" fill="#ddedea">
          <text x={cx} y={24}>
            관의 끝에서 봤을 때
          </text>
          <text x="480" y="24">
            옆에서 봤을 때
          </text>
          <g transform="translate(0 69)">
            <rect
              x={x(-2.8)}
              y={z(4.5)}
              width={5.6 * scale}
              height={5.8 * scale}
              stroke="#ffae65"
              fill="#443025"
            />
            <circle cx={cx} cy={z(2.25)} r={radius * scale} fill="#1f6059" stroke="#72f4cf" strokeWidth={2} />
            {[-1, 1].map((a) => (
              <g key={a}>
                <circle cx={x(1.5 * a)} cy={z(0)} r={scale} stroke="#96d9fa" fill="#284459" />
                <circle cx={x(1.5 * a)} cy={z(0)} r={0.5 * scale} fill="#07131c" />
                <circle cx={x(1.5 * a)} cy={z(0)} r={0.4 * scale} fill="#b68c60" />
              </g>
            ))}
            {[-1.35, -0.96, -0.52, 0, 0.52, 0.96, 1.35].map((a) => (
              <path
                key={a}
                stroke="#80f2d3"
                d={
                  "M" +
                  x(radius * Math.sin(a)) +
                  " " +
                  z(2.25 + radius * Math.cos(a)) +
                  "L" +
                  x(2.52 * Math.sin(a)) +
                  " " +
                  z(2.25 + 2.52 * Math.cos(a))
                }
              />
            ))}
            <text x={cx} y={z(2.25) + 5}>
              {f(radius, 2)}
            </text>
          </g>
          <rect x={side(-w / 2)} width={23 * w} y="64" height="141" fill="#443025" stroke="#ffae65" />
          <rect
            x={side(position - 2.35)}
            width={4.7 * 23}
            y="74"
            height="100"
            fill={mismatch ? "#752829" : "#24535f"}
            stroke={mismatch ? "#ff7a68" : "#8ff6d9"}
            strokeDasharray="5 3"
          />
          <rect x={side(-6)} y="150" width={12 * 23} height="46" fill="#317293" opacity=".66" />
          <path d="M480 39v177" stroke="#fdd28d" strokeDasharray="3 4" />
          <text x={side(position)} y="121">
            4.70 mm
          </text>
          <text x={cx} y="257">
            반지름 (mm)
          </text>
          <text x="480" y="239">
            한쪽 여유 {f(span, 2)} mm
          </text>
          <text x="480" y="263">
            위치 오차 {f(position, 2)} mm
          </text>
        </g>
      </svg>
      <p className={s.note}>
        금색은 비교용 금속, 초록 원은 실제 방울에 들어가야 하는 구입니다. 옆의 점선 상자는 두 관 바깥에 있는
        방울의 길이 한도입니다. 반지름과 위치는 독립적으로 확인합니다.
      </p>
      <div className={s.two}>
        <Range
          name="중심 위치 오차"
          min={0}
          max={3}
          value={position}
          onChange={place}
          step={0.05}
          unit="mm"
        />
        <Range
          name="내접 구 반지름"
          min={0.25}
          max={1.5}
          value={radius}
          onChange={set}
          step={0.05}
          unit="mm"
        />
        <Range
          name="전기용량 합에 더할 여유"
          min={0}
          max={0.12}
          step={0.001}
          value={extra}
          unit="fF"
          onChange={pad}
        />
      </div>
      <Metrics
        items={[
          ["자체 용량 하한", f(sphere(radius), 4), "pF"],
          ["가정한 결합 합", f(m, 5), "fF"],
          ["부호 확정 경계", f(max, 5), "fF"],
        ]}
      />
      <p className={c.result} data-alert={mismatch || !b.opposite}>
        <strong>
          {mismatch
            ? "비교용 금속의 범위를 벗어납니다"
            : b.opposite
              ? "두 부호가 모두 필요합니다"
              : "두 부호의 동시 존재를 확정할 수 없습니다"}
        </strong>
        {mismatch ? (
          "방울이 전부 들어오도록 위치를 더 정확히 재거나 비교 도체를 길게 바꿔야 합니다."
        ) : (
          <>
            오차를 모두 합하면 채널당 ±{f(b.cost[0], 3)} pC입니다. 양전하의 하한은 {f(b.pos, 3)} pC, 음전하
            크기의 하한은 {f(b.neg, 3)} pC입니다. 0은 하한을 정하지 못했다는 뜻입니다.
          </>
        )}
      </p>
      <p className={s.note}>
        선택한 길이의 {samples.length}조건에서 시작과 끝의 최대 결합을 각각 더하면 A는 {f(sums[0], 6)} fF, B는{" "}
        {f(sums[1], 6)} fF입니다. 큰 쪽에 여유를 추가합니다. 여유는 가정한 수치로 시편 교정으로 확인해야
        합니다. 고정한 값은 Y = (+5.9633, −6.3340) pC, H = 130 µJ, P = 0, n = 0.10 pC입니다.
      </p>
      <details>
        <summary>선택한 길이에서 계산한 모든 값</summary>
        <Grid
          heads={["중심 mm", "h · 비유전율", "결합 A (fF)", "결합 B (fF)", "큰 도체 (pF)"]}
          rows={samples.map((a) => [a.x, a.h + " · " + a.wall, f(a.A_fF, 6), f(a.B_fF, 6), f(a.Cdd_pF, 3)])}
        />
      </details>
    </div>
  );
}
