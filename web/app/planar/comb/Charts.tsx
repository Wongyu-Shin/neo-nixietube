"use client";

import { Fragment } from "react";
import { base } from "../../lab/ui";
import gas from "../comb-gas.json";
import b from "./comb.module.css";
import { address, digits, pct, type Beam } from "./model";

export function Switch({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: string[];
  value: number;
  onChange: (i: number) => void;
}) {
  return (
    <div className={b.toggle} role="group" aria-label={name}>
      {options.map((k, i) => (
        <button type="button" key={k} aria-pressed={value === i} onClick={() => onChange(i)}>
          {k}
        </button>
      ))}
    </div>
  );
}
export function Dial({ d, set }: { d: number; set: (v: number) => void }) {
  return (
    <div className={b.address} role="group" aria-label="숫자 선택">
      {digits.map((k) => (
        <button type="button" key={k} aria-label={"숫자 " + k} aria-pressed={k === d} onClick={() => set(k)}>
          {k}
        </button>
      ))}
    </div>
  );
}
function atlas(n: number, which: "front" | "potential" | "views", suffix = "", maps = gas.maps) {
  const rows = which === "views" ? 23 : (which === "front" ? maps : gas.cuts) / 4;
  return {
    backgroundImage: "url(" + base + "/lab/p10-comb-" + which + suffix + ".png)",
    backgroundSize: "400% " + rows * 100 + "%",
    backgroundPosition: ((n % 4) * 100) / 3 + "% " + (Math.floor(n / 4) * 100) / (rows - 1) + "%",
    aspectRatio: which === "potential" ? "540/190" : "288/180",
  };
}
export function Project({
  r,
  window = true,
  suffix = "",
  maps,
}: {
  r: Beam;
  window?: boolean;
  suffix?: string;
  maps?: number;
}) {
  if (r.tile < 0) return null;
  const width = r.key.startsWith("progression-") ? (r.key.includes("wall") ? 12 : 9.2) : 9.6;
  return (
    <div
      role="img"
      aria-label={r.d + "의 발광 위치, 같은 밝기 눈금"}
      className={b.tile}
      style={atlas(r.tile, "front", suffix, maps)}
    >
      {window && (
        <svg viewBox="-14.4 -9 28.8 18" aria-hidden>
          <rect
            x={-width / 2}
            y={-7.2}
            width={width}
            height={14.4}
            fill="none"
            stroke="#b9d3d8"
            strokeOpacity=".64"
            strokeDasharray=".45 .36"
            strokeWidth=".06"
          />
        </svg>
      )}
    </div>
  );
}
export function FromSeat({ d, ax, ay }: { d: number; ax: number; ay: number }) {
  const tile = d * 9 + (ax / 25 + 1) * 3 + (ay / 25 + 1);
  const tx = Math.tan((ax * Math.PI) / 180),
    ty = Math.tan((ay * Math.PI) / 180);
  const a = Math.hypot(1, tx),
    n = Math.hypot(a, ty);
  const skew = (tx * ty) / (a * n);
  return (
    <div className={b.seat}>
      <div
        className={b.tile}
        role="img"
        aria-label={`숫자 ${d} · 좌우 ${ax}도, 상하 ${ay}도`}
        style={{ ...atlas(tile, "views"), transform: `matrix(${1 / a},${skew},0,${a / n},0,0)` }}
      >
        <svg viewBox="-14.4 -9 28.8 18" aria-hidden>
          <rect
            x="-4.8"
            y="-7.2"
            width="9.6"
            height="14.4"
            fill="none"
            stroke="#b6dbed"
            strokeOpacity=".52"
            strokeDasharray=".45 .36"
            strokeWidth=".07"
          />
        </svg>
      </div>
    </div>
  );
}
export function Cuts({ d }: { d: number }) {
  const record = gas.history.find((r) => r.d === d)!;
  return (
    <>
      <div className={b.mark}>위는 전위, 아래는 전자와 이온이 더한 변화량입니다.</div>
      <div
        className={b.tile}
        style={atlas(record.cut, "potential")}
        role="img"
        aria-label={"숫자 " + d + "의 중심 단면 전위와 공간전하에 의한 전위 변화"}
      >
        <svg viewBox="0 0 540 190" aria-hidden>
          {[0, 95].map((y) => (
            <g key={y} transform={"translate(0 " + y + ")"}>
              <path d="M0 0H540M0 95H540" stroke="#77818a" strokeWidth=".7" />
              {[180, 360].map((x) => (
                <circle key={x} fill="#f8e9d7" r="2" cx={x} cy="24.7" />
              ))}
              <path d="M10 47H50M490 47H530" stroke="#8297ad" strokeWidth="5" />
            </g>
          ))}
        </svg>
      </div>
      <div className={b.ticks}>
        <span>−5.4 mm</span>
        <span>숫자 중심</span>
        <span>+5.4 mm</span>
      </div>
      <div className={b.split}>
        <div>
          <div className={b.volt} />
          <div className={b.ticks}>
            <span>−0.5 V</span>
            <span>전위</span>
            <span>21 V</span>
          </div>
        </div>
        <div>
          <div className={b.cool} />
          <div className={b.ticks}>
            <span>−2 V</span>
            <span>변화</span>
            <span>0 V</span>
          </div>
        </div>
      </div>
      <p className={b.mute}>
        두 단면 모두 위가 전도막, 아래가 뒷판입니다. 두 흰 점은 열선 위치를 키워 표시했습니다. 회색은 가림판의
        단면입니다. y = {record.y.toFixed(3)} mm, 폭 10.8 mm, 두께 1.9 mm.
      </p>
    </>
  );
}
export function Scale() {
  return (
    <>
      <div className={b.scale} />
      <div className={b.ticks}>
        <span>0</span>
        <span>0.094</span>
        <span>0.37</span>
        <span>1.15</span>
        <span>3.43</span>
        <span>10</span>
      </div>
      <div className={b.mute}>
        같은 로그 눈금 · cd/m² · 표시 시간 50%, 유리 통과 전. 점선은 한 숫자의 판정 영역입니다. 화면용 흐림의 표준편차는
        0.15 mm입니다.
      </div>
    </>
  );
}
export function Flow({ items }: { items: [string, number, string][] }) {
  const sum = items.reduce((s, i) => s + i[1], 0);
  return (
    <>
      <div className={b.tape} aria-hidden>
        {items.map(([k, v, c]) => (
          <i key={k} style={{ backgroundColor: c, width: pct(v / sum, 5) }} />
        ))}
      </div>
      <div className={b.parts}>
        {items.map(([k, v, c]) => (
          <Fragment key={k}>
            <span>
              <i style={{ backgroundColor: c }} />
              {k}
            </span>
            <b>{pct(v / sum, v / sum < 0.001 ? 4 : 2)}</b>
          </Fragment>
        ))}
      </div>
    </>
  );
}
export function Pair({ r }: { r: Beam }) {
  const { row, column } = address(r.d);
  return (
    <span>
      R{row} · H{column} · 숫자 {r.d}
    </span>
  );
}
