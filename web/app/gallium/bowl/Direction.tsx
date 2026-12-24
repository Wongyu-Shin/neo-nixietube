"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple, pale } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import { freeFall, missing, slack } from "./turn";
import fall from "./descent.json";
import depth from "./depth.json";
import arc from "./arc.json";
import model from "./model.json";
const windowed = arc.points.filter((p) => p.i >= fall.frame && p.i <= fall.last);
const times = windowed.map((p) => p.ms),
  angles = windowed.map((p) => p.deg);
const settled = model.setup.ref;

function Retreat({
  lo,
  hi,
  down,
  rlo,
  rhi,
}: {
  lo: number[];
  hi: number[];
  down: { lo: number; hi: number };
  rlo: number;
  rhi: number;
}) {
  const p = missing(times, lo, hi, down.lo, rlo, rhi);
  const min = Math.min(...lo, down.lo, settled) - 0.3,
    max = Math.max(...hi, down.hi) + 0.3;
  const X = (t: number) => +f(47 + (466 * (t - times[0])) / (times.at(-1)! - times[0]), 3),
    Y = (v: number) => +f(24 + (235 * (max - v)) / (max - min), 3);
  return (
    <>
      <figure>
        <svg
          className={b.diagram}
          role="img"
          viewBox="0 0 544 303"
          aria-label="곡면 위 각도의 허용 범위와 중력 방향 추정 범위"
        >
          <rect
            x={47}
            y={Y(down.hi)}
            width="466"
            height={f(Y(down.lo) - Y(down.hi), 3)}
            fill={cool}
            opacity=".19"
          />
          {Array.from(
            { length: Math.floor(max / 2) - Math.ceil(min / 2) + 1 },
            (_, i) => 2 * (Math.ceil(min / 2) + i),
          ).map((v) => (
            <g key={v}>
              <path stroke="#30424d" d={"M47 " + Y(v) + " h466"} />
              <text x="39" textAnchor="end" y={Y(v) + 5}>
                {v}°
              </text>
            </g>
          ))}
          <path stroke={cool} d={"M47 " + Y(down.lo) + "h466 M47 " + Y(down.hi) + "h466"} opacity=".8" />
          <path stroke={purple} strokeDasharray="6 4" d={"M47 " + Y(settled) + " h466"} />
          {[162, 174, 188, 200, 214].map((t) => (
            <text key={t} x={X(t)} y="288" textAnchor="middle">
              {t}
            </text>
          ))}
          {times.map((t, z) => {
            const pick = p && [p.i, p.j, p.k].includes(z);
            return (
              <g key={t}>
                {pick && (
                  <rect x={X(t) - 9} y="15" width="18" height="252" rx="4" fill={warm} opacity=".08" />
                )}
                <path
                  stroke={pick ? warm : "#7c939d"}
                  d={
                    "M" +
                    X(t) +
                    " " +
                    Y(hi[z]) +
                    "V" +
                    Y(lo[z]) +
                    "m-4 0h8M" +
                    (X(t) - 4) +
                    " " +
                    Y(hi[z]) +
                    "h8"
                  }
                />
                <circle cx={X(t)} cy={Y(angles[z])} r={pick ? 4 : 2.4} fill={pick ? warm : pale} />
                {pick && (
                  <text data-bold="" x={X(t)} y={Y(hi[z]) - 9} textAnchor="middle">
                    {windowed[z].i}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <figcaption className={s.note}>
          가로축은 촬영 시작 뒤 시간(ms), 흰 점은 기준 무게중심, 세로선은 각도 허용 범위입니다. 청록은
          낙하에서 찾은 아래 방향, 보라 점선은 정지 뒤 평균입니다. 주황은 가장 큰 하한을 주는 세 장입니다.
        </figcaption>
      </figure>
      <Metrics
        items={[
          ["아래 방향", f(down.lo) + " ~ " + f(down.hi), "°"],
          ["추가 가속도 하한", p ? f(p.force, 3) : "판정 보류", p ? "m/s²" : ""],
          [
            "질량 " + f(model.setup.mg, 1) + " mg 가정",
            p ? f(p.force * model.setup.mg, 2) : "—",
            p ? "µN" : "",
          ],
        ]}
      />
      {p ? (
        <>
          <p className={u.read}>
            {p.force > 0
              ? "중력과 방향을 거스르는 저항만으로는 이 되돌림이 나오지 않습니다."
              : "이 허용 범위에서는 이 시험으로 다른 힘이 필요하다고 결론 내릴 수 없습니다."}{" "}
            {times[p.i]}~{times[p.k]} ms를 보세요. {windowed[p.j].i}번의 최소 각도 {f(lo[p.j])}°가 앞뒤 두
            장의 최대 각도 {f(hi[p.i])}°, {f(hi[p.k])}°보다 큽니다.
          </p>
          <p className={s.note}>
            아래 식에 넣은 값은 q = {f(p.q, 4)} m/s², U = {f(p.U, 3)}°, Bq = {f(p.testAngle - p.U, 4)}°입니다.{" "}
            {p.down_min !== null
              ? "이 세 장에 추가 힘이 없으려면 중력 방향이 " + f(p.down_min, 3) + "° 이하여야 합니다."
              : ""}
          </p>
        </>
      ) : (
        <p className={u.warn}>
          앞뒤보다 확실히 큰 각도가 하나도 남지 않았습니다. 추가 힘을 판정할 수 없습니다.
        </p>
      )}
    </>
  );
}

export function Down() {
  const [cut, setCut] = useState(2),
    [col, select] = useState("0"),
    [e, change] = useState(0.5),
    [err, margin] = useState(0.5),
    [dr, vary] = useState(0.115);
  const t = fall.t,
    track = fall.tracks[cut],
    x = track.xy.map((v) => v[+col]),
    y = track.xy.map((v) => v[4]);
  const down = freeFall(t, x, fall.gp, e);
  const fixed = slack(t, x, fall.gp, settled);
  const lo = angles.map((a) => a - err),
    hi = angles.map((a) => a + err);
  const rlo = 2.365 - dr,
    rhi = 2.365 + dr;
  const test = down && missing(times, lo, hi, down.lo, rlo, rhi);
  const candidates = Array.from({ length: 61 }, (_, i) => -9 + i * 0.2);
  const axis = x.map((v, i) => v - x[0] - ((x.at(-1)! - x[0]) * (t[i] - t[0])) / (t.at(-1)! - t[0]));
  return (
    <div className={s.lab} data-bowl="direction">
      <div className={s.head}>
        <b>어느 쪽이 아래인지 바꿔 보기</b>
        <span>17~25번 → 65~86번</span>
      </div>
      <Switch<string>
        name="낙하 중심의 가로 위치"
        options={{ "0": "75줄 평균", "1": "안쪽 22줄", "2": "중간 22줄", "3": "끝쪽 22줄" }}
        value={col}
        change={select}
      />
      <div className={s.two}>
        <Range
          name="낙하 윤곽의 녹색 경계값"
          min={0}
          max={4}
          value={cut}
          format={(v) => String(fall.tracks[v].cut)}
          onChange={setCut}
        />
        <Range
          name="낙하 가로 위치 오차"
          min={0.05}
          max={2.5}
          step={0.05}
          unit="px"
          value={e}
          onChange={change}
        />
      </div>
      <div className={b.aim}>
        <Plot
          x={t}
          title="첫 점과 끝 점을 잇는 직선을 뺀 가로 위치"
          unit="px"
          lines={[["가로 편차", warm, axis]]}
          digits={2}
          markers
        />
        <Plot x={t} title="카메라 위에서 잰 세로 위치" unit="px" lines={[["아래쪽 끝", cool, y]]} markers />
      </div>
      <p className={s.note}>
        가로축은 ms입니다. 가로 편차는 작은 휘어짐을 보기 위해서만 사용합니다. 두 축의 배율이 다릅니다. 원래
        위치에 이차식을 맞추면 가로 가속도는 {f(track.acc[+col], 4)}, 끝점의 세로 가속도는{" "}
        {f(track.acc[4], 4)} px/ms²입니다.
      </p>
      <Plot
        x={candidates}
        title="특정 방향을 설명하려면 가로로 최소 얼마나 틀려야 할까"
        unit="px"
        domain={["−9°", "3°"]}
        lines={[
          ["필요한 오차", warm, candidates.map((a) => slack(t, x, fall.gp, a))],
          ["허용 오차", cool, candidates.map(() => e)],
        ]}
        digits={2}
      />
      <p className={u.rule}>
        정지 방향 {f(settled)}°가 아래라면 적어도 한 장은 가로로 {f(fixed, 3)} px 틀려야 합니다.{" "}
        {test && test.down_min !== null
          ? "세 장으로 구한 한계 방향에 필요한 오차는 " +
            f(slack(t, x, fall.gp, test.down_min), 3) +
            " px입니다."
          : ""}
      </p>
      <div className={s.two}>
        <Range
          name="곡면에서 방향 오차"
          min={0}
          max={1.4}
          step={0.05}
          unit="°"
          value={err}
          onChange={margin}
        />
        <Range
          name="중심 거리의 여유"
          min={0.02}
          max={0.3}
          step={0.005}
          unit="mm"
          value={dr}
          onChange={vary}
        />
      </div>
      <p className={s.note}>
        곡면의 고정 중심에서 방울 무게중심까지 거리가 {f(rlo, 3)}~{f(rhi, 3)} mm 안에 계속 있다고 둡니다.
      </p>
      {down ? (
        <Retreat lo={lo} hi={hi} down={down} rlo={rlo} rhi={rhi} />
      ) : (
        <p className={u.warn}>
          이 오차로는 아홉 위치를 통과하는 일정한 가속도 운동이 존재하지 않습니다. 가로 오차를 늘리거나 다른
          측정 띠를 선택하세요.
        </p>
      )}
    </div>
  );
}
function Thickness({ i }: { i: number }) {
  const cross = depth.station,
    ratio = depth.series[i].ratio;
  const foot = (scale: number[]) =>
    [1, -1]
      .flatMap((z) =>
        cross
          .map(([x, , r], k) => [f(151 + 110 * x, 3), f(152 + z * 110 * r * scale[k], 3)].join(","))
          .sort((a, b) => z * (parseFloat(a) - parseFloat(b))),
      )
      .join(" ");
  return (
    <svg
      className={b.diagram}
      role="img"
      viewBox="0 0 302 303"
      aria-label="한쪽 두께를 덜어 다른 쪽으로 옮긴 위쪽 투영"
    >
      <polygon points={foot(ratio)} fill="#234450" stroke={cool} strokeWidth="2" />
      <polygon
        points={foot(ratio.map(() => 1))}
        fill="none"
        stroke={pale}
        strokeWidth="1.4"
        strokeDasharray="3 4"
      />
      {cross.map(([x, , r], k) =>
        k % 4 === 0 ? (
          <path
            key={k}
            d={
              "M" +
              f(151 + 110 * x, 3) +
              " " +
              f(152 - 110 * r * ratio[k], 3) +
              "v" +
              f(220 * r * ratio[k], 3)
            }
            stroke={ratio[k] < 1 ? purple : warm}
            opacity=".67"
          />
        ) : null,
      )}
      <text x="12" y="21" data-small="">
        71번 · 위에서 본 단면 폭
      </text>
      <text x="151" y="289" textAnchor="middle">
        ← 덜어 낸 쪽　더한 쪽 →
      </text>
    </svg>
  );
}
export function Hidden() {
  const [i, set] = useState(5),
    [d, pick] = useState(3);
  const g = depth.directions[d],
    v = depth.bands[i];
  const sweep = depth.bands.map((o) => missing(times, o.lo, o.hi, g.lo)?.force ?? 0);
  return (
    <div className={s.lab} data-bowl="depth">
      <div className={s.head}>
        <b>옆모습이 같아도 무게중심은 다릅니다</b>
        <span>윤곽 12가지 × 앞뒤 두께</span>
      </div>
      <div className={b.aim}>
        <Thickness i={i} />
        <div>
          <Range name="단면마다 허용할 두께 차이" min={0} max={14} unit="%" value={i} onChange={set} />
          <Range
            name="여러 윤곽의 가로 오차"
            min={0}
            max={depth.directions.length - 1}
            value={d}
            format={(j) => f(depth.directions[j].e, 1)}
            onChange={pick}
            unit="px"
          />
          <p className={s.note}>
            흰 점선은 둥근 단면을 가정한 폭입니다. 청록은 같은 부피를 유지하면서 오른쪽으로 가장 기울인
            예입니다. 이때 71번의 기준 방향은 {f(angles[6])}°에서 {f(depth.series[i].angle)}°가 됩니다.
          </p>
        </div>
      </div>
      <Retreat rlo={fall.rlo} rhi={fall.rhi} lo={v.lo} hi={v.hi} down={g} />
      <Plot
        x={depth.bands.map((a) => a.percent)}
        unit="µN"
        lines={[["하한", warm, sweep.map((a) => a * model.setup.mg)]]}
        title="허용한 두께 변화(%)와 검출 가능한 추가 힘"
        index={i}
        digits={2}
        markers
      />
      <p className={s.note}>
        낙하 판독 40가지 중 {g.count}가지가 주어진 오차에서 등가속도와 맞습니다. 이들의 범위를 모두
        포함했습니다. 계산한 표본에서 중심 거리의 범위는 {f(v.rmin, 3)}~{f(v.rmax, 3)} mm 이내입니다. 선으로
        이은 곳은 중간 추정이며 하한 0은 검출 실패를 포함합니다.
      </p>
    </div>
  );
}
