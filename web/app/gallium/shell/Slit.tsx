"use client";
import { useState, useId } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, Plot, cool, purple, warm, f } from "../tilt/Chart";
import light from "./light.json";
import cuts from "./cuts.json";
import s from "./shell.module.css";

const names = { sheet0: "둥근 기준", sheet60: "60 pC", sheet100: "100 pC" };
const paint = [purple, cool, warm];
const percent = (v: number) => f(100 * v, 1) + "%";
const opening = { "0.025": "0.025", "0.05": "0.050", "0.08": "0.080" };
const stops = { ...opening, "0.1": "0.100" };
type Name = keyof typeof names;
function Profile({
  name,
  values,
  now,
  onSelect,
}: {
  name: Name;
  values: number[];
  now: boolean;
  onSelect: () => void;
}) {
  const id = useId().replace(/[^\w-]/g, "");
  // Draw the same irradiance scale in all three strips.
  const gray = (value: number) => Math.round(255 * Math.min(1, value / 1.12) ** (1 / 2.2));
  return (
    <button className={s.lightBand} type="button" aria-pressed={now} onClick={onSelect}>
      <span>{names[name]}</span>
      <svg viewBox="0 0 614 50" aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id + "flux"}>
            {values.map((v, i) => {
              const g = gray(v);
              return (
                <stop
                  key={i}
                  offset={f(i / (values.length - 1), 6)}
                  stopColor={"rgb(" + g + "," + g + "," + g + ")"}
                />
              );
            })}
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="614" height="50" fill={"url(#" + id + "flux)"} />
        <path d="M264 0v10M264 40v10" stroke="#80ebdd" strokeWidth="3" />
      </svg>
    </button>
  );
}
export function Slit() {
  const [stop, choose] = useState<keyof typeof stops>("0.05"),
    [j, focus] = useState(4),
    [key, show] = useState<Name>("sheet100"),
    [index, scan] = useState(145);
  const story = light.names.map(
    (n) => light.profiles.find((t) => t.name === n && t.focus === light.focus[j] && t.stop === Number(stop))!,
  );
  const a = story.find((r) => r.name === key)!;
  const gap = cuts.rows.find((t) => t.case === key)!.profile[0][1];
  return (
    <div className={s.card} data-shell="slit">
      <div className={s.top}>
        <span>틈 가운데를 지나는 한 줄</span>
        <span>빛이 들어오는 반각 9 mrad</span>
      </div>
      <div className={s.panel}>
        <div className={s.head}>
          렌즈가 받아들이는 각도<small>개구수 NA</small>
        </div>
        <Switch name="개구수" value={stop} change={choose} options={stops} />
        <Range
          name="초점 위치"
          value={j}
          min={0}
          max={light.focus.length - 1}
          onChange={focus}
          format={(i) => String(light.focus[i])}
          unit="µm"
        />
        {story.map((r) => (
          <Profile
            key={r.name}
            name={r.name as Name}
            values={r.values}
            now={r === a}
            onSelect={() => show(r.name as Name)}
          />
        ))}
        <p className={s.tip}>
          한 줄을 눌러 아래 수치를 고릅니다. 흰색에 가까울수록 밝습니다. 청록색 눈금이 유리 윗면, 그 오른쪽이
          방울 쪽입니다. 물체의 높이를 가로로 눕혀 그렸습니다.
        </p>
        <Metrics
          items={[
            ["선택한 상태", names[key]],
            ["실제 모형의 틈", f(gap, 3), "µm"],
            ["기준 대비 빛 합계", percent(a.ratio)],
            ["가장 밝은 곳", f(a.peak, 3)],
          ]}
        />
        <Plot
          title="높이를 따라 측정한 빛의 세기"
          unit="상대 세기"
          x={light.y}
          domain={["−132 µm", "174 µm"]}
          range={[0, 1.15]}
          band={[-80, 125]}
          digits={3}
          index={index}
          lines={story.map((r, i) => [names[r.name as Name], paint[i], r.values])}
        />
        <Range
          name="유리 윗면에서 높이"
          unit="µm"
          min={0}
          max={light.y.length - 1}
          value={index}
          onChange={scan}
          format={(i) => String(light.y[i])}
        />
        <p className={s.emph}>
          옅은 띠 안의 밝기를 합하면 기준은 {f(story[0].window, 3)}, 선택한 조건은 {f(a.window, 3)} µm입니다.
          빛깔과 편광을 따로 계산했을 때는 기준의 {percent(a.low)}~{percent(a.high)}에 해당합니다.
        </p>
        <p className={s.tip}>
          세 줄의 표시 밝기는 같은 기준을 씁니다. 그릴 때만 1.12를 흰색으로 놓고 사람 눈에 보이도록 명암을
          조절했습니다. 합계는 선형 세기를 원래의 촘촘한 격자에서 적분한 수치입니다.
        </p>
      </div>
    </div>
  );
}
const q = { "60": "60 pC", "100": "100 pC" };
export function CrossCut() {
  const [charge, pick] = useState<keyof typeof q>("100"),
    [stop, openingAt] = useState<keyof typeof opening>("0.05"),
    [j, focus] = useState(1),
    [site, choose] = useState(3);
  const curve = (name: string) =>
    cuts.rows.find((t) => t.stop === +stop && t.focus === cuts.focus[j] && t.case === name)!.profile;
  const control = curve("shift" + charge),
    active = curve("sheet" + charge);
  const raw = active[site],
    ref = control[site],
    contrast = active.map((r, i) => 100 * (r[2] / control[i][2] - 1));
  const x = (z: number) => 72 + z * 1.35,
    y = (z: number) => 153 - z * 1.1;
  return (
    <div className={s.card} data-shell="cross">
      <div className={s.top}>
        <span>중앙 높이를 맞춘 두 형상</span>
        <span>틈 {f(active[0][1], 3)} µm</span>
      </div>
      <div className={s.panel}>
        <Switch name="변형시킨 전하" value={charge} options={q} change={pick} />
        <Switch name="받는 개구수" value={stop} options={opening} change={openingAt} />
        <Range
          name="단면 초점"
          value={j}
          min={0}
          max={2}
          onChange={focus}
          format={(i) => String(cuts.focus[i])}
          unit="µm"
        />
        <svg
          viewBox="0 0 640 203"
          role="img"
          aria-label={"중앙에서 " + raw[0] + " µm 떨어진 곳의 두 틈 비교"}
        >
          <path d="M60 153H596V165H60Z" fill="#355563" />
          <path d="M60 153H596" stroke="#77eedf" strokeWidth={1.8} />
          {[
            [control, warm],
            [active, cool],
          ].map(([row, t]) => {
            const data = row as number[][];
            const color = t as string;
            return (
              <g key={color}>
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth="2.2"
                  points={data.map((a) => x(a[0]) + "," + y(a[1])).join(" ")}
                />
                {data.map(([v, z], i) => (
                  <circle key={v} fill={color} cx={x(v)} cy={y(z)} r={site === i ? 6 : 3} />
                ))}
              </g>
            );
          })}
          <path d={"M" + x(raw[0]) + " 22 V154"} stroke="#eaf5ed" strokeDasharray="3 5" />
          {cuts.sites.map((v) => (
            <text x={x(v)} y="189" textAnchor="middle" fill="#d0dfeb" key={v} fontSize="17">
              {v}
            </text>
          ))}
          <text x="73" y="20" fontSize="17" fill={cool}>
            늘어난 아랫면
          </text>
          <text x="245" y="20" fontSize="17" fill={warm}>
            구 통째로 내리기
          </text>
        </svg>
        <div className={s.row}>
          {cuts.sites.map((x, j) => (
            <button key={x} onClick={() => choose(j)} aria-pressed={site === j}>
              {x} µm
            </button>
          ))}
        </div>
        <Grid
          heads={["옆으로 " + raw[0] + " µm", "물리적 틈", "적분한 밝기"]}
          rows={[
            ["내린 구", f(ref[1], 3) + " µm", f(ref[2], 3) + " µm"],
            ["늘어난 방울", f(raw[1], 3) + " µm", f(raw[2], 3) + " µm"],
          ]}
        />
        <Plot
          title="내린 구의 밝기에 대한 차이"
          x={cuts.sites}
          index={site}
          unit="%"
          digits={2}
          domain={["중앙", "370 µm"]}
          markers
          lines={[["차이", cool, contrast]]}
        />
        <p className={s.emph}>
          실제 틈은 {f(Math.abs(raw[1] - ref[1]), 3)} µm 차이 납니다. 늘어난 방울에서 읽은 빛은{" "}
          {f(Math.abs(contrast[site]), 2)}% {contrast[site] > 0 ? "많습니다." : "적습니다."}
        </p>
        <p className={s.tip}>
          광원이 비추는 방향과 직각으로 각 위치를 잡았습니다. 위 그림은 여섯 단면의 가장 좁은 곳을 직선으로
          이은 것입니다. 밝기 합계는 높이 −85~167 µm에서 계산했습니다.
        </p>
      </div>
    </div>
  );
}
