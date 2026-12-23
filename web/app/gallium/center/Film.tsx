"use client";
import { useId, useState } from "react";
import { Choice, Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { film, labels, modes, results, select, slices, tilts } from "./model";
import v from "../orbit/drum.module.css";

const f = (x: number, n = 2) => x.toFixed(n);
const list = (l: string[]) => Object.fromEntries(l.map((s, i) => [i, s]));
const blue = "#77e4d9",
  gold = "#ffb679",
  grey = "#8ca1ba";
export function Back() {
  const [temp, T] = useState(25),
    [radius, R] = useState(19),
    [tau, N] = useState(15),
    [bias, B] = useState(0),
    [support, S] = useState("free");
  const m = film(temp, radius, tau, support === "free", bias);
  const gain = Math.min(174, 123 / Math.max(0.01, m.high, -m.low));
  const line = m.cross
    .map((d, i) => (i % 8 === 0 ? f(193 + d * gain) + "," + f(150 - (i / 400 - 1) * 115) : ""))
    .filter(Boolean)
    .join(" ");
  const bound = m.dry <= 0 || m.slope > 0.15;
  return (
    <div className={v.lab}>
      <h3>막 한 장이 받아야 할 부피</h3>
      <div className={v.pair}>
        <Range name="용기 온도" value={temp} min={15} max={30} onChange={T} unit="°C" />
        <Range name="막의 유효 반지름" value={radius} min={6} max={19} step={0.25} onChange={R} unit="mm" />
        <Range name="초기 장력" value={tau} min={5} max={80} step={5} onChange={N} unit="N/m" />
        <Range name="초기 충전 오차" value={bias} min={-50} max={50} step={5} onChange={B} unit="µL" />
        <Choice
          name="벽의 열팽창"
          value={support}
          options={{ free: "아크릴 자유 팽창", fixed: "부피 고정" }}
          onChange={S}
        />
      </div>
      <Metrics
        items={[
          ["글리세롤", f(m.liquid, 1), "µL"],
          ["용기", f(m.shell, 1), "µL"],
          ["막이 받을 차이", f(m.net, 1), "µL"],
        ]}
      />
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox="0 0 438 306"
          role="img"
          aria-label="위쪽보다 아래쪽이 더 바깥으로 휘는 막의 세로 단면"
        >
          <rect x="60" y="35" width="133" height="230" fill="#173342" />
          <polygon points={"193,35 " + line + " 193,265"} fill="#437a82" opacity=".5" />
          <text x="124" y="22" textAnchor="middle" className={v.name}>
            액체
          </text>
          <text x="291" y="22" textAnchor="middle" className={v.name}>
            바깥 공기
          </text>
          <path d="M60 35H193V265H60 M60 150H361" stroke="#627888" strokeDasharray="4 4" fill="none" />
          <polyline points={line} stroke={blue} strokeWidth="2.7" fill="none" />
          {[-1, -0.5, 0, 0.5, 1].map((y) => (
            <g key={y}>
              <text x="52" y={155 - 115 * y} textAnchor="end">
                {f(y * radius, 1)}
              </text>
              <circle cx={193 + m.cross[(y + 1) * 400] * gain} cy={150 - 115 * y} r="3.1" fill={gold} />
              <text x="423" y={155 - 115 * y} textAnchor="end" className={v.gold}>
                {f(m.cross[(y + 1) * 400], 3)}
              </text>
            </g>
          ))}
          <text x="14" y="290" className={v.tiny}>
            높이 mm
          </text>
          <text x="420" textAnchor="end" y="290" className={v.tiny}>
            바깥쪽 변위 mm
          </text>
        </svg>
      </div>
      <p className={v.caption}>
        가로 변위를 {f((gain * radius) / 115, 1)}배 확대했습니다. 금색 숫자가 실제 계산값입니다. 수직 점선은
        막이 휘기 전 위치입니다. 양수는 마른 쪽으로 밀린 거리입니다.
      </p>
      <Metrics
        items={[
          ["가장 안쪽", f(-m.low, 3), "mm"],
          ["가장 바깥", f(m.high, 3), "mm"],
          ["남은 뒤 공간", f(m.dry, 2), "mm"],
          ["중앙 압력차", f(m.pressure, 1), "Pa"],
          ["위아래 압력차", f(m.head, 1), "Pa"],
          ["앞뒤 변형 속도", f(m.speed, 3), "mm/s"],
        ]}
      />
      <p className={v.note} data-bad={bound}>
        기울기 상한 {f(m.slope, 3)}.{" "}
        {m.dry <= 0
          ? "막이 뒤쪽 판이 차지하는 공간까지 들어갑니다. 이 선형 해는 사용할 수 없습니다."
          : bound
            ? "기울기 상한이 0.15를 넘습니다. 이 연구의 작은 변형 선별 범위를 벗어납니다."
            : "공칭 변형 범위 안입니다. 장력이 유지되는지, 접합부가 버티는지는 별도 시험입니다."}
      </p>
      <button
        className="btn"
        onClick={() => {
          T(25);
          R(19);
          N(15);
          B(0);
          S("free");
        }}
      >
        기준 막으로 복원
      </button>
    </div>
  );
}
export function Influence() {
  const [index, pick] = useState(3),
    [k, move] = useState(5),
    [depth, place] = useState(4);
  const [t, set] = useState(300);
  const angle = tilts[k];
  const series = select(index, angle, depth);
  const compared = [...new Set([0, 1, index])];
  const stroke = (i: number) => (i === index ? blue : i === 1 ? gold : grey);
  const X = (n: number) => 48 + (377 * n) / 300,
    Y = (n: number) => 127 - 11.5 * n;
  const marker = Math.min(t / 10, series.depth.length - 1);
  const last = t >= series.limit;
  const result = results[index];
  return (
    <div className={v.lab}>
      <div className="picks">
        {labels.slice(0, 4).map((n, i) => (
          <button key={n} aria-pressed={i === index} onClick={() => pick(i)}>
            {n}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Choice
          name="뒤 막과 앞 막의 반응"
          options={list(labels)}
          value={String(index)}
          onChange={(q) => pick(+q)}
        />
        <Choice
          name="시작 깊이"
          options={{ "-4": "뒤쪽 4 mm", "0": "중앙", "4": "앞쪽 4 mm" }}
          value={String(depth)}
          onChange={(q) => place(+q)}
        />
        <Range
          name="축 각도"
          value={k}
          min={0}
          max={tilts.length - 1}
          onChange={move}
          format={(n) => String(tilts[n])}
          unit="°"
        />
        <Range name="관찰 시점" value={t} min={0} max={300} step={10} onChange={set} unit="s" />
      </div>
      <div className={v.legend}>
        {compared.map((i) => (
          <span key={i}>
            <i style={{ background: stroke(i) }} />
            {labels[i]}
          </span>
        ))}
      </div>
      <div className={v.chart}>
        <svg
          viewBox="0 0 445 261"
          className={v.diagram}
          role="img"
          aria-label="각각의 창에서 첫 5분간 중앙으로부터 벗어난 앞뒤 방향 거리"
        >
          {[-8, -4, 0, 4, 8].map((d) => (
            <g key={d}>
              <text x="38" textAnchor="end" y={Y(d) + 4}>
                {d}
              </text>
              <path d={"M48 " + Y(d) + "H425"} stroke={d === 0 ? "#697684" : "#293745"} />
            </g>
          ))}
          <text x="48" y="19" className={v.tiny}>
            앞창 쪽 · mm
          </text>
          <text x="48" y="237" className={v.tiny}>
            뒤 막 쪽
          </text>
          {[0, 60, 120, 180, 240, 300].map((s) => (
            <text key={s} x={X(s)} y="255" textAnchor="middle" className={v.tiny}>
              {s}s
            </text>
          ))}
          {compared.map((i) => (
            <polyline
              key={i}
              points={select(i, angle, depth)
                .depth.map((d, j) => f(X(10 * j)) + "," + f(Y(d)))
                .join(" ")}
              fill="none"
              stroke={stroke(i)}
              strokeWidth={i === index ? 3 : 1.8}
              strokeDasharray={i === index ? "" : "5 4"}
            />
          ))}
          <path d={"M" + X(t) + " 29V225"} stroke="white" opacity=".58" />
          {!last && (
            <circle
              cx={X(t)}
              cy={Y(series.depth[marker])}
              r={5.8}
              stroke="#101a22"
              strokeWidth={2}
              fill={blue}
            />
          )}
        </svg>
      </div>
      <Metrics
        items={[
          ["선택 시점의 깊이", last ? "중단" : f(series.depth[marker], 3), last ? "" : "mm"],
          ["5분 뒤 깊이", series.z === null ? "중단" : f(series.z, 3), series.z === null ? "" : "mm"],
          ["후반 반경 오차", series.rms === null ? "—" : f(series.rms, 3), "mm"],
        ]}
      />
      <p className={v.note} data-bad={!series.ok}>
        {series.ok
          ? "이 조건에서는 300초 동안 범위 안에 있습니다."
          : f(series.limit, 2) + "초에 계산 범위를 벗어났습니다."}{" "}
        각 선은 10초 간격의 좌표만 표시하므로 작은 주기 운동은 생략됩니다.
      </p>
      <p className={v.caption}>
        반응 {modes[index].map((x) => Math.round(x * 100) + "%").join(" / ")}는 같은 압력에서 뒤와 앞 막이
        각각 휘는 정도입니다. 100%는 15 N/m, 50%는 두 배 팽팽한 30 N/m입니다. 하나를 0%로 놓으면 그쪽은 고정
        창입니다.
      </p>
      <Grid
        heads={["다른 출발 오차까지 넣은 시험", "통과", "앞뒤 한계 이탈"]}
        rows={[
          [labels[index] + " · ±1°", result.ok + " / " + result.n, result.axial],
          ["그중 기울기 ±0.5°", result.kept + " / " + result.inside, result.inside - result.kept],
        ]}
      />
    </div>
  );
}

export function Cross() {
  const [mode, show] = useState("two"),
    [i, choose] = useState(4);
  const id = useId(),
    rr = [...new Set(slices.map((q) => q.r))];

  const point = (a: number, b: number) => slices.find((u) => u.r === a && u.z === b)!;
  const speed = (q: (typeof slices)[number]) => 0.86 * 0.708 * (mode === "two" ? q.both : q.rear);
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="액체를 미는 막"
          options={{ two: "양쪽 막", one: "뒤 막 하나" }}
          value={mode}
          onChange={show}
        />
        <Range
          name="회전축 오른쪽 거리"
          value={i}
          format={(j) => String(rr[j])}
          min={0}
          max={rr.length - 1}
          onChange={choose}
          unit="mm"
        />
      </div>
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox="0 0 430 262"
          role="img"
          aria-label="위에서 본 액체의 앞뒤 속도. 파란 화살표는 앞쪽, 주황 화살표는 뒤쪽입니다."
        >
          <defs>
            {[blue, gold].map((c, j) => (
              <marker id={id + j} key={j} markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                <path d="M0 0L4 2L0 4Z" fill={c} />
              </marker>
            ))}
          </defs>
          <rect x="31" y="28" width="363" height="203" rx="4" fill="#152532" />
          <text x="28" y="19" className={v.tiny}>
            뒤 막
          </text>
          <text x="30" y="249" className={v.tiny}>
            앞창
          </text>
          <text x="394" y="249" textAnchor="end" className={v.tiny}>
            회전축에서 18 mm
          </text>
          <path d="M32 28H394" stroke={gold} strokeWidth="4" />
          <path d="M32 231H394" stroke={mode === "two" ? blue : grey} strokeWidth="4" />
          <rect
            x={34 + 18 * rr[i]}
            y="34"
            width="16"
            height="190"
            fill="#87efe81c"
            stroke={blue}
            strokeWidth="1"
            rx="4"
          />
          {slices
            .filter((q) => [-8.5, -6, -4, -2, 0, 2, 4, 6, 8.5].includes(q.z))
            .map((q) => {
              const w = speed(q),
                x = 42 + 18 * q.r,
                y = 129 + 9.5 * q.z;
              const c = w > 0 ? 0 : 1,
                len = Math.sign(w) * Math.min(15, Math.sqrt(Math.abs(w)) * 38);
              return Math.abs(w) < 1e-6 ? (
                <circle key={q.r + "," + q.z} cx={x} cy={y} r="1.6" fill={grey} />
              ) : (
                <path
                  key={q.r + "," + q.z}
                  d={"M" + x + " " + (y - 0.5 * len) + "v" + len}
                  strokeWidth="1.8"
                  stroke={c ? gold : blue}
                  markerEnd={"url(#" + id + c + ")"}
                />
              );
            })}
          <text x="404" y="58">
            −
          </text>
          <text x="404" y="133">
            0
          </text>
          <text x="404" y="213">
            +
          </text>
        </svg>
      </div>
      <p className={v.caption}>
        가운데 수평선에서 오른쪽 부분만 위에서 본 단면입니다. 화살표는 휘어진 막이 만드는 앞뒤 속도의
        방향입니다. 작은 값도 보이도록 길이를 제곱근에 비례시켜 제한했습니다. 중력의 직접 효과는 여기에서
        뺐습니다.
      </p>
      <Metrics
        items={[-4, 0, 4].map(
          (q) =>
            [(q > 0 ? "+" : "") + q + " mm 위치", f(speed(point(rr[i], q)), 4), "mm/s"] as [
              string,
              string,
              string,
            ],
        )}
      />
    </div>
  );
}
