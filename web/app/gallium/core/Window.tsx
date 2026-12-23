"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { f, Switch, Plot, cool, warm, purple } from "../tilt/Chart";
import { surfaces, type Kind } from "./charge";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";
import travel from "./travel.json";
import widths from "./widths.json";

const modes = { empty: "빈 관", whole: "긴 봉", split: "나눈 봉", window: "가운데 선" };
type Mode = keyof typeof modes;

function Diagram({ x, width, mode }: { x: number; width: number; mode: Mode }) {
  const horizontal = width * 4;
  return (
    <svg
      viewBox="0 0 640 207"
      role="img"
      aria-label={modes[mode] + "의 단면 모식도와 방울 위치 " + x + " mm"}
    >
      <rect width={640} height={207} fill="#0a121a" rx={8} />
      <rect x="15" y="106" width="610" height="63" rx="2" fill="#2d455c" stroke="#84abc7" />
      <rect x="15" y="121" width="610" height="33" fill="#0a141d" />
      <rect x="80" y="102" width={(x + 30) * 8} height="4" fill={warm} />
      {mode === "whole" && <rect x="15" y="125" width="610" height="25" fill="#fab958" />}
      {(mode === "window" || mode === "split") && (
        <>
          {[false, true].map((right, i) => (
            <g key={i}>
              <rect
                x={right ? 320 + horizontal : 15}
                y="125"
                width={305 - horizontal}
                height="25"
                fill={right ? "#ef7546" : "#55b7fb"}
              />
              {mode === "window" && (
                <rect
                  x={right ? 320 + horizontal : 15}
                  y="130"
                  width={305 - horizontal}
                  height={15}
                  fill="#0b1321"
                />
              )}
            </g>
          ))}
          {mode === "window" && <rect x="15" y="134" width="610" height="7" fill="#fab958" />}
        </>
      )}
      <g transform={"translate(" + (320 + x * 8) + " 106)"}>
        <path d="M-14 0 Q -38 -4 -29 -36 Q-22 -61 6 -60 C37 -59 44 -15 24 -3 Q18 0 10 0Z" fill="#8da1b7" />
        <path d="M-25 -34Q -11 -62 15 -49L16 -41Q-7 -48 -23 -26Z" fill="#e7f7ff" />
        <text x="0" textAnchor="middle" y="-70" fill="white" fontSize={17}>
          {x} mm
        </text>
      </g>
      <path d="M80 175v6 H560v-6" fill="none" stroke="#c1d0da" />
      <text x="320" y="201" fill="#c1d0da" textAnchor="middle" fontSize={15}>
        판독 경로 60 mm
      </text>
    </svg>
  );
}

export function Trace() {
  const [kind, pick] = useState<Kind>("soda"),
    [mode, setMode] = useState<Mode>("window");
  const [pos, move] = useState(37),
    [q0, charge] = useState(0),
    [sig, deposit] = useState(1);
  const rows = travel[kind][mode],
    r = rows[pos],
    X = rows.map((v) => v.x);
  const n = mode === "split" ? 1 : 0;
  const signal = (i: number) => rows.map((v) => v.signal[i] * sig + q0 * (v.body[i] - rows[0].body[i]));
  const body = rows.map((v) => v.body[n] * (q0 - v.area * sig) - rows[0].body[n] * q0),
    wall = rows.map((v) => v.surface[n] * sig);
  const Y = signal(n);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>한 부호를 일정하게 남기는 방울</b>
        <span>유리관 하나의 길이 방향 단면</span>
      </div>
      <Switch name="전극의 모양" options={modes} change={setMode} value={mode} />
      <Diagram x={r.x} width={mode === "split" ? 1 : 20} mode={mode} />
      <p className={s.note}>
        방울과 관 지름을 크게 그렸습니다. 위쪽의 얇은 주황선은 방울 뒤에 드러난 자리를, 아래 막대는 관 속의
        금속을 가리킵니다. 모식도는 위치에 따른 전극 연결을 보여 줍니다.
      </p>
      <Range name="지나간 거리" unit="mm" min={0} max={60} value={pos} onChange={move} />
      <div className="picks" role="group" aria-label="대표 위치">
        {[0, 30, 37, 60].map((v, i) => (
          <button key={i} aria-pressed={v === pos} onClick={() => move(v)}>
            {["출발", "한가운데", "중간 판독", "도착"][i]}
          </button>
        ))}
      </div>
      <Switch name="유리 표면" value={kind} options={surfaces} change={pick} />
      <div className={s.two}>
        <Range
          name="벽에 남긴 밀도"
          min={-1.5}
          max={1.5}
          step={0.01}
          unit="µC/m²"
          value={sig}
          onChange={deposit}
        />
        <Range name="방울 초기 전하" min={-40} max={40} unit="pC" value={q0} onChange={charge} />
      </div>
      <Metrics
        items={[
          ["벽의 전하", f(sig * r.area), "pC"],
          ["방울의 전하", f(q0 - sig * r.area), "pC"],
          ["방울 전위", f(sig * r.volt + q0 / r.cap), "V"],
        ]}
      />
      {mode === "empty" ? (
        <>
          <Plot
            title="접지한 바깥 막만 남겼을 때"
            unit="V"
            x={X}
            lines={[["방울 전위", cool, rows.map((v) => v.volt * sig + q0 / v.cap)]]}
            index={pos}
          />
          <p className={s.note}>
            관 속에 전극이 없어서 그 위치에서 전하를 읽을 수 없습니다. 외벽의 도전막은 계속 0 V입니다.
          </p>
        </>
      ) : (
        <>
          <Plot
            title={
              (mode === "split" ? "왼쪽 L" : mode === "window" ? "가운데 C" : "긴 봉") + "의 두 성분과 합"
            }
            unit="pC"
            x={X}
            lines={[
              ["벽", warm, wall],
              ["방울", purple, body],
              ["합", cool, Y],
            ]}
            digits={2}
            index={pos}
          />
          <Grid
            heads={["판독 위치", "방울 1 pC당", "벽의 기여", "합계"]}
            rows={["중앙 C", "왼쪽 L", "오른쪽 R"].flatMap((l, i) =>
              r.body[i] !== 0
                ? [
                    [
                      mode === "whole" ? "긴 봉" : l,
                      f(r.body[i], 6) + " pC",
                      f(r.surface[i] * sig, 3) + " pC",
                      f(signal(i)[pos], 3) + " pC",
                    ],
                  ]
                : [],
            )}
          />
          <p className={s.note}>
            방울 1 pC당 값은 지금 위치에서의 감도입니다. 합계에는 출발 때의 기준 신호를 뺍니다. 벽의 밀도를
            0으로, 방울의 초기 전하를 +40 pC로 두면 순수하게 이동만으로 생기는 신호가 보입니다.
          </p>
        </>
      )}
    </div>
  );
}
export function Selection() {
  const [index, pick] = useState(widths.findIndex((w) => w.length === 20)),
    [limit, change] = useState(40),
    [budget, allow] = useState(0.01);
  const list = widths.map((w) => ({ ...w, bound: (w.c0 + w.c1) * limit }));
  const row = list[index],
    max = list.filter((r) => r.bound <= budget).at(-1);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>가운데 선을 얼마나 드러낼까</b>
        <span>맨유리 · 25개 길이</span>
      </div>
      <Diagram x={30} width={row.length} mode="window" />
      <Range
        name="노출 길이"
        min={0}
        max={widths.length - 1}
        value={index}
        onChange={pick}
        format={(i) => widths[i].length + " mm"}
      />
      <div className="picks" role="group" aria-label="비교할 구간">
        {[12, 20, 24, 40, 56].map((x) => (
          <button
            key={x}
            aria-pressed={row.length === x}
            onClick={() => pick(widths.findIndex((w) => w.length === x))}
          >
            {x} mm
          </button>
        ))}
      </div>
      <div className={s.two}>
        <Range name="양 끝의 방울 전하 한도" min={0} max={400} unit="pC" value={limit} onChange={change} />
        <Range
          name="이동에 허용할 오차"
          min={0}
          max={0.25}
          step={0.001}
          unit="pC"
          value={budget}
          onChange={allow}
        />
      </div>
      <Metrics
        items={[
          ["벽만의 신호", f(row.wall, 3), "pC"],
          ["전체 중 감지 비율", f(100 * row.fraction, 2), "%"],
          ["방울 간섭 상한", f(row.bound, 5), "pC"],
        ]}
      />
      <Plot
        title="가로축은 노출 길이(mm)"
        x={list.map((w) => w.length)}
        unit="pC"
        lines={[
          ["벽만", warm, list.map((v) => v.wall)],
          ["반대 전하 동반", cool, list.map((v) => v.paired)],
        ]}
        index={index}
      />
      <output className={css.result} data-alert={row.bound > budget}>
        <strong>
          {row.bound <= budget ? "설정한 한도 안에 듭니다" : "방울의 영향이 한도를 넘을 수 있습니다"}
        </strong>
        {max
          ? "시험한 길이 중 조건에 맞는 가장 긴 구간은 " + max.length + " mm입니다."
          : "시험한 길이 중 조건을 만족하는 값이 없습니다."}{" "}
        오차 계산에는 출발 위치 −32, −30, −28 mm와 도착 위치 +28, +30, +32 mm에서 구한 값을 조합합니다.
      </output>
      <p className={s.note}>
        곡선은 60 mm를 지나며 +1 µC/m²를 남긴 경우입니다. 청록색 곡선은 초기에 중성인 방울이 반대 전하를 모두
        받는다고 둡니다. 위의 방울 전하 슬라이더는 별도 간섭 계산에만 씁니다.
      </p>
    </div>
  );
}
