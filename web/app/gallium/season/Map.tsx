"use client";
import { useState } from "react";
import { Choice, Range, Metrics, Motion } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import {
  angles,
  curves,
  grades,
  temperatures,
  heat,
  result,
  counts,
  plan,
  table,
  gradeAt,
  centerSpeed,
  type Grade,
} from "./model";
import view from "../orbit-oil-view.json";
import v from "../orbit/drum.module.css";

const f = (n: number, d = 2) => n.toFixed(d);
const gold = "#ffb678",
  blue = "#77ddd1",
  dark = "#141a23";
const options = { 0: "표면이 굳은 구", 1: "자유롭게 흐르는 표면" };
const col = (n: number, m = 16) =>
  n === m ? "#87e6ce" : n >= 0.75 * m ? "#438c89" : n >= m / 2 ? "#435d6a" : n > 0 ? "#9f654a" : "#4d3430";
const choices = { 1: "속도에 맞춰 중심 이동", 0: "중심 8 mm에 고정" };
export function OilFilm() {
  return (
    <Motion
      kind="oildrum"
      title="두 막 사이에서 움직이는 지름 4 mm 방울의 한 바퀴"
      count={view.poses.length}
      rate={20}
    >
      {(i) => {
        const [x, y, z, w] = view.poses[i];
        return (
          <>
            <Metrics
              items={[
                ["경과 시간", f((view.first + i) / 20), "s"],
                ["앞창 쪽으로", f(z), "mm"],
                ["회전 속도", f((w * 30) / Math.PI), "rpm"],
              ]}
            />
            <p className={v.caption}>
              축에서 오른쪽 {f(x)} mm, {y >= 0 ? "위" : "아래"}로 {f(Math.abs(y))} mm입니다. 영상은 초당
              20장으로 진행합니다.
            </p>
          </>
        );
      }}
    </Motion>
  );
}

export function Map() {
  const [grade, change] = useState<Grade>(10),
    [auto, mode] = useState(true),
    [d, choose] = useState(4),
    [mobile, set] = useState(false),
    [k, shift] = useState(3);
  const all = table(grade, auto),
    idx = all.findIndex((r) => r.d === d),
    row = all[idx],
    subs = counts(row),
    t = temperatures[k];
  const speed = centerSpeed(grade, d, t, mobile),
    path = plan(speed, auto),
    mu = gradeAt(grade, t).mu;
  const X = (n: number) => 65 + 44 * n;
  const Y = (i: number) => 39 + 12 * (all.length - 1 - i);
  const y0 = Y(0) + 21;
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="주변 액체"
          options={grades}
          value={String(grade)}
          onChange={(q) => {
            change(+q as Grade);
            choose(+q === 10 ? 4 : 2);
          }}
        />
        <Choice
          name="원의 위치"
          options={choices}
          value={auto ? "1" : "0"}
          onChange={(q) => mode(+q === 1)}
        />
        <Range
          name="방울 크기"
          min={0}
          max={all.length - 1}
          value={idx}
          onChange={(q) => choose(all[q].d)}
          format={(q) => f(all[q].d)}
          unit="mm"
        />
        <Range
          name="실내 온도"
          min={0}
          max={temperatures.length - 1}
          value={k}
          onChange={shift}
          format={(q) => String(temperatures[q])}
          unit="°C"
        />
      </div>
      <div className={v.legend}>
        {[0, 1, 8, 12, 16].map((a, i) => (
          <span key={a}>
            <i style={{ background: col(a), height: 10 }} />
            {["0", "1~7", "8~11", "12~15", "16 통과"][i]}
          </span>
        ))}
      </div>
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox={"0 0 411 " + y0}
          role="img"
          aria-label="방울의 지름과 온도에 따라 16번 중 몇 번 통과했는지 보여 주는 표"
        >
          <text x="12" y="22" className={v.tiny}>
            mm
          </text>
          {temperatures.map((r, i) => (
            <text key={r} x={X(i) + 20} y="22" textAnchor="middle" className={i === k ? v.gold : v.tiny}>
              {r}°
            </text>
          ))}
          {all.map((a, j) => (
            <g key={a.d}>
              {(j === idx || (j % 4 === 0 && Math.abs(idx - j) > 1)) && (
                <text x="53" y={Y(j) + 4} textAnchor="end" className={idx === j ? v.gold : v.tiny}>
                  {f(a.d)}
                </text>
              )}
              {counts(a).map((n, i) => (
                <rect
                  key={i}
                  x={X(i)}
                  y={Y(j) - 5}
                  width="40"
                  height="10"
                  rx="2"
                  fill={col(n)}
                  style={{ cursor: "crosshair" }}
                  onClick={() => {
                    shift(i);
                    choose(a.d);
                  }}
                >
                  <title>{f(a.d) + " mm · " + temperatures[i] + "°C · " + n + "/16"}</title>
                </rect>
              ))}
            </g>
          ))}
          <rect
            x={X(k) - 2}
            y={Y(idx) - 7}
            width="44"
            height="14"
            rx="3"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            pointerEvents="none"
          />
          <path d={"M376 " + Y(idx) + "h14"} stroke={gold} strokeWidth="2" />
          <circle cx={X(k) + 20} cy={Y(idx)} r="3" fill={dark} pointerEvents="none" />
        </svg>
      </div>
      <Metrics
        items={[
          [t + "°C 통과", subs[k] + "/16"],
          ["일곱 온도 합계", row.passes + "/112"],
          ["가장 어려운 온도", row.worst + "/16"],
        ]}
      />
      <p className={v.note} data-bad={subs[k] !== 16}>
        {f(d)} mm · {grades[grade]}에서 가장 적게 통과한 온도는{" "}
        {temperatures.filter((_, i) => subs[i] === row.worst).join("·")}°C입니다. 112건 중 {112 - row.safe}
        건은 경계를 넘었고 {row.safe - row.passes}건은 경계 안에서 회전 수 또는 반경 기준에 못 미쳤습니다.
      </p>
      <Choice
        name="속도 계산용 표면"
        options={options}
        value={mobile ? "1" : "0"}
        onChange={(q) => set(+q === 1)}
      />
      <Metrics
        items={[
          ["점도", f(mu, 3), "Pa·s"],
          ["중앙 침강", f(speed), "mm/s"],
          ["원의 중심", f(path.x), "mm"],
          ["반경", f(path.radius), "mm"],
          ["기준 회전", f(path.rpm), "rpm"],
          ["합금 질량", f(((6.28 * Math.PI) / 6) * d ** 3, 1), "mg"],
        ]}
      />
      <p className={v.caption}>
        아래 수치는 속도 오차가 없을 때의 기준값입니다. 회전 속도가 12 rpm을 넘으면 명령이 제한됩니다. 색으로
        표시한 통과 수는 두 종류의 표면과 양쪽 속도 오차를 모두 포함합니다.
      </p>
      <details>
        <summary>선택한 지름에서 온도별 결과 읽기</summary>
        <Grid
          heads={["온도", "통과", "표면 고정 · mm/s", "표면 자유 · mm/s"]}
          rows={temperatures.map((q, i) => [
            q + "°C",
            subs[i] + " / 16",
            f(centerSpeed(grade, d, q, false)),
            f(centerSpeed(grade, d, q, true)),
          ])}
        />
      </details>
    </div>
  );
}

export function Tilt() {
  const [t, select] = useState(30),
    [free, set] = useState(true),
    [k, move] = useState(5),
    [gain, pick] = useState(1);
  const rows = curves.filter((c) => c.t === t && c.free === free);
  const r = rows.find((c) => c.gain === gain)!;
  const x = (i: number) => 76 + 19.6 * i,
    y = (i: number) => 53 + 34 * i;
  const estimate = result.find((v) => v.mobile === free && v.t === t && v.style === "variable")!;
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="기울기 시험 온도"
          options={{ 18: "18°C", 24: "24°C", 30: "30°C" }}
          value={String(t)}
          onChange={(q) => select(+q)}
        />
        <Choice
          name="구 표면의 움직임"
          options={options}
          value={free ? "1" : "0"}
          onChange={(q) => set(+q === 1)}
        />
        <Choice
          name="두 막의 평균 변형"
          options={Object.fromEntries(rows.map((c) => [c.gain, f(c.gain * 100, 0) + "%"]))}
          value={String(gain)}
          onChange={(q) => pick(+q)}
        />
        <Range
          name="축이 들린 각도"
          min={0}
          max={angles.length - 1}
          value={k}
          format={(j) => f(angles[j], 1)}
          unit="°"
          onChange={move}
        />
      </div>
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox="0 0 407 243"
          role="img"
          aria-label="축이 들린 각도에 따라 각 막 조합에서 여덟 조건 중 통과한 수"
        >
          <text x="12" y="24" className={v.tiny}>
            변형
          </text>
          {angles.map((a, i) =>
            i % 3 === 0 ? (
              <text key={a} x={x(i) + 8} y="24" textAnchor="middle" className={v.tiny}>
                {f(a, 1)}°
              </text>
            ) : null,
          )}
          {rows.map((c, j) => (
            <g key={c.gain}>
              <text x="62" textAnchor="end" y={y(j) + 5} className={gain === c.gain ? v.gold : v.tiny}>
                {f(c.gain * 100, 0)}%
              </text>
              {c.counts.map((a, i) => (
                <g
                  style={{ cursor: "crosshair" }}
                  key={i}
                  onClick={() => {
                    pick(c.gain);
                    move(i);
                  }}
                >
                  <rect
                    x={x(i)}
                    y={y(j) - 14}
                    width="17.5"
                    height="28"
                    rx="3"
                    fill={col(a, 8)}
                    stroke={gain === c.gain && i === k ? "white" : "none"}
                    strokeWidth="2"
                  />
                  <text
                    x={x(i) + 8.75}
                    y={y(j) + 4}
                    textAnchor="middle"
                    className={v.tiny}
                    style={{ fill: a === 8 ? "#0b3338" : "white" }}
                  >
                    {a}
                  </text>
                </g>
              ))}
            </g>
          ))}
          <text x={x(k) + 8.75} y="225" textAnchor="middle" className={v.gold}>
            ↑
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["선택한 기울기", r.counts[k] + " / 8"],
          ["연속 전부 통과", r.allPass === null ? "없음" : f(r.allPass, 1), r.allPass === null ? "" : "°"],
          ["중앙 침강", f(estimate.speed), "mm/s"],
        ]}
      />
      <p className={v.note} data-bad={r.counts[k] !== 8}>
        {r.counts[k] === 8
          ? "검사한 출발 조건 여덟 가지가 모두 통과했습니다."
          : f(angles[k], 1) + "°에서 " + (8 - r.counts[k]) + "건이 실패했습니다."}{" "}
        연속 통과는 0°부터 0.1° 간격으로 여덟 건이 모두 통과한 마지막 표본입니다. 점과 점 사이는 시험하지
        않았습니다.
      </p>
    </div>
  );
}

export function Volume() {
  const [t, set] = useState(30),
    [diff, swap] = useState(1),
    [bias, offset] = useState(0);
  const sample = heat.find((a) => a.t === t && a.rear === diff && a.bias === bias)!;
  const X = (shift: number, i: number) => 209 + i * (72 + 104 * shift);
  const line = (i: number) =>
    Array.from({ length: 81 }, (_, j) => {
      const a = 1 - j / 40;
      const m = i === 1 ? sample.front : sample.rear;
      return f(X((sample.nominal - sample.B * a) * (1 - a * a) * m, i), 2) + "," + f(141 - 99 * a, 1);
    }).join(" ");
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="오일 온도"
          value={String(t)}
          onChange={(n) => set(+n)}
          options={{ 18: "18°C", 20: "20°C", 25: "25°C", 30: "30°C" }}
        />
        <Choice
          name="충전량 편차"
          value={String(bias)}
          onChange={(n) => offset(+n)}
          options={{ "-50": "−50 µL", 0: "기준", 50: "+50 µL" }}
        />
        <Choice
          name="뒤와 앞의 상대 변형"
          value={String(diff)}
          onChange={(n) => swap(+n)}
          options={{ 1: "100% · 100%", "0.85": "85% · 115%", "1.15": "115% · 85%" }}
        />
      </div>
      <div className={v.chart}>
        <svg
          viewBox="0 0 418 282"
          className={v.diagram}
          role="img"
          aria-label="열팽창과 충전량 편차를 적용한 두 막의 수직 단면"
        >
          <polygon points={line(-1) + " " + line(1).split(" ").reverse().join(" ")} fill="#183544" />
          <path d="M137 42V240M281 42V240" stroke="#63707c" strokeDasharray="4 4" />
          {[-1, 1].map((i) => (
            <g key={i}>
              <polyline points={line(i)} stroke={i === 1 ? blue : gold} fill="none" strokeWidth="3" />
              <text x={X(0, i)} y="25" textAnchor="middle">
                {i === 1 ? "앞막" : "뒷막"}
              </text>
              <text x={X(0.46, i)} y="265" textAnchor="middle" className={v.tiny}>
                공기
              </text>
            </g>
          ))}
          <text x="209" textAnchor="middle" y="146">
            오일
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["액체 팽창", f(sample.liquid, 1), "µL"],
          ["용기 증가", f(sample.housing, 1), "µL"],
          ["두 막의 합계", f(sample.demand, 1), "µL"],
          ["최대 변위", f(sample.maximum, 3), "mm"],
          ["창 여유 하한", f(sample.gap, 2), "mm"],
          ["기울기 상한", f(sample.slope, 3)],
        ]}
      />
      <p className={v.caption}>
        변위만 약 19배 키웠습니다. 창 여유는 방울 중심의 앞뒤 한계 ±7 mm에서, 각 막이 가장 깊게 들어오는 양을
        뺀 보수적인 거리입니다. 회전 중 압력 변동과 늘어짐은 따로 측정해야 합니다.
      </p>
    </div>
  );
}
