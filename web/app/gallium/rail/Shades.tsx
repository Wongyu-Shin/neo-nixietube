"use client";
import { useEffect, useRef, useState } from "react";
import { Figure, Grid } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import baffle from "./baffle.json";
import probe from "./probe.json";
import masks from "./mask.json";
import ui from "./rail.module.css";
import s from "../loupe/loupe.module.css";
import { Switch, f, Plot, cool, warm } from "../tilt/Chart";
const X = (v: number) => +(91 + 20 * v).toFixed(3);
const Y = (v: number) => +(361 - 20 * v).toFixed(3);
const cases = { none: "세로 칸막이만", single: "아래만 가림", twin: "두 틈을 남김" };
export function Guard() {
  const [index, move] = useState(70),
    [channel, select] = useState("lower");
  const { lower, upper, gapLow, gapHigh, tolerance: u } = baffle.data[index];
  const low = channel === "lower";
  const origin = (low ? 12.5 : 15) + u,
    h = low ? lower : upper,
    top = (low ? 6.4 : 7.56) - u;
  const dx = 14 - 2 * u,
    dy = origin - h,
    t = dy / dx,
    q = (1 + u) / Math.sqrt(1 + t * t);
  const touch = -1.5 - u - q * t;
  const tail = u + q;
  const a = h - t * (10 + u - 9);
  const b = tail + t * (7.75 + u - touch);
  const ok = gapLow > 0 && gapHigh > 0;
  const path = [
    [touch, tail],
    [7.75 + u, b],
    [9, a],
    [24 - u, origin],
  ]
    .map(([x, z]) => X(x) + "," + Y(z))
    .join(" ");
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>관에 처음 닿는 광선</b>
        <span style={{ color: ok ? cool : warm }}>{ok ? "두 틈 모두 차단" : "직사광 배제 불가"}</span>
      </div>
      <Switch name="선택한 틈" value={channel} change={select} options={{ lower: "아래쪽", upper: "위쪽" }} />
      <svg
        className={ui.diagram}
        viewBox="0 0 620 424"
        role="img"
        aria-label="발광판 상단에서 앞쪽 지지선에 접하는 가상 광선과 가림판"
      >
        {Array.from({ length: 5 }, (_, i) => i * 4).map((z) => (
          <g key={z}>
            <path d={"M25 " + Y(z) + "H594"} stroke="#263543" strokeDasharray="3 5" />
            <text x={26} y={Y(z) - 5}>
              {z}
            </text>
          </g>
        ))}
        <rect x={X(7.75 + u)} y={Y(11.25)} width={20 * (1.25 - u)} height={20 * 13} fill="#658baa40" stroke="#77a2c4" />
        <rect x={X(9.5 + u)} y={Y(16.5)} width="10" height={20 * 7.9} fill="#5d6a75" />
        <rect x={X(10 + u)} y={Y(6.4 - u)} width={10} height={(8.4 - u) * 20} fill="#748495" />
        <rect x={X(24 - u)} y={Y(15 + u)} width={12} height={100} fill="#ffd697" />
        <path
          d={"M" + X(10 + u) + " " + Y(7.5 - u) + " L" + X(24 - u) + " " + Y(12.5 + u)}
          fill="none"
          stroke="#becbd5"
          strokeWidth={2.4}
        />
        {[-1, 1].map((i) => (
          <circle
            key={i}
            cx={X(i * 1.5 - u)}
            cy={Y(u)}
            r={(1 + u) * 20}
            fill="#293c4e"
            stroke="#8cbbd6"
            strokeWidth="1.6"
          />
        ))}
        <polyline points={path} stroke={warm} strokeWidth="2" fill="none" strokeDasharray="5 4" />
        <circle cx={X(touch)} cy={Y(tail)} r={4} fill={warm} />
        <circle cx={X(10 + u)} cy={Y(h)} r={6} stroke={warm} fill="#251c13" />
        <path d={"M96 " + Y(top) + "H" + X(10 + u)} stroke={cool} />
        <text x={54} y={Y(top) - 10} color={cool}>
          막는 높이 {f(top, 3)}
        </text>
        <text x={344} y={258} color={warm}>
          빛이 지날 높이 ≤ {f(h, 3)}
        </text>
        <text x={530} y={34} textAnchor="middle">
          뒤판
        </text>
        <text x={264} y={410} textAnchor="middle">
          유리창
        </text>
        <text x={88} y={410} textAnchor="middle">
          두 관
        </text>
        <text x={29} y={23}>
          mm
        </text>
        <text x={152} y={68}>
          앞쪽
        </text>
        <text x={378} y={68}>
          뒤쪽
        </text>
      </svg>
      <Range
        name="각 치수의 오차 허용폭"
        value={index}
        min={0}
        max={200}
        onChange={move}
        format={(n) => "±" + (n / 1000).toFixed(3)}
        unit="mm"
      />
      <div className="picks">
        {[0, 70, 80, 200].map((j) => (
          <button key={j} aria-pressed={index === j} onClick={() => move(j)}>
            ±{(j / 1000).toFixed(2)}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["아래쪽 차단 여유", f(gapLow, 4), "mm"],
          ["위쪽 차단 여유", f(gapHigh, 4), "mm"],
          ["선택한 틈의 한계", f(baffle.limits[low ? "gapLow" : "gapHigh"], 4), "mm"],
        ]}
      />
      <Plot
        title="각 치수에 같은 오차를 허용할 때"
        unit="mm"
        lines={[
          ["아래쪽", cool, baffle.data.map((d) => d.gapLow)],
          ["위쪽", warm, baffle.data.map((d) => d.gapHigh)],
        ]}
        digits={3}
        domain={["오차 없음", "±0.20 mm"]}
        index={index}
      />
      <p className={s.note}>
        금속 방울을 뺐습니다. 점선은 가림판이 없다고 놓고 계산한 광선의 상한입니다. 주황 원이 민트색 선 아래에 있어야 이
        경로가 막힙니다. 판 두께는 보기 쉽게 표시했습니다.
      </p>
    </div>
  );
}
export function Screen() {
  const [stage, set] = useState("twin"),
    [state, pick] = useState("level");
  const stats = baffle.stats.filter((r) => r.mode === stage && r.state === state);
  const front = stats[4];
  const none = baffle.stats.find((r) => r.mode === "none" && r.elevation === 20 && r.yaw === 0 && r.state === state)!;
  return (
    <div className={s.lab}>
      <Switch name="방울에 가는 빛의 경로" value={stage} change={set} options={cases} />
      <Switch
        name="광량을 구할 방울 모양"
        value={state}
        change={pick}
        options={{ level: "수평일 때", moving: "이동할 때" }}
      />
      <Metrics
        items={[
          ["정면 평균 면적", f(front.mean, 5), "mm²"],
          ["정면에 남는 빛", f((100 * front.mean) / none.mean, 2), "%"],
          ["가장 어두운 곳", f(Math.min(...stats.map((r) => r.minimum)), 5), "mm²"],
        ]}
      />
      <Grid
        heads={["높이", "좌우", "평균 면적 mm²", "목표 구역 몫", "최대 / 최소"]}
        rows={stats.map((r) => [
          r.elevation + "°",
          r.yaw + "°",
          f(r.mean, 5),
          f(100 * r.match, 2) + "%",
          f(r.ratio, 3),
        ])}
      />
      <p className={s.note}>
        수평과 이동은 같은 관을 기준으로 본 모양입니다. 정면은 좌우 0°, 눈높이 20°입니다. 시선마다 방울 위치 121곳을
        계산했습니다.
      </p>
    </div>
  );
}
const tolerances = Array.from(new Set(masks.map((m) => m.tol)));
export function Simple() {
  const [i, choose] = useState(4);
  const options = masks.filter((d) => d.tol === tolerances[i]);
  const good = options.filter((r) => r.match >= 0.9 && r.core >= 0.95);
  const best = good.slice().sort((a, b) => b.minimum - a.minimum)[0];
  const ref = baffle.stats.find((r) => r.state === "level" && r.elevation === 20 && r.yaw === 0 && r.mode === "twin")!;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>평평한 가림판 두 장</b>
        <span>경사판 없음</span>
      </div>
      <Range
        name="직선 가림판의 허용 오차"
        value={i}
        min={0}
        max={tolerances.length - 1}
        onChange={choose}
        format={(k) => "±" + f(tolerances[k])}
        unit="mm"
      />
      {best ? (
        <>
          <Metrics
            items={[
              ["발광 높이", f(best.top - 10), "mm"],
              ["입구 아래판 높이", f(best.sill), "mm"],
              ["정밀 설계와 비교", f((best.normal / ref.mean) * 100, 1), "%"],
            ]}
          />
          <svg
            className={ui.diagram}
            viewBox="0 0 575 235"
            role="img"
            aria-label="직선 가림판으로 광원 위를 가리고 입구의 아래를 막은 모습"
          >
            <rect x={74} y={13} width={16} height={16 * (15.5 - 8.6)} fill="#6d8495" />
            <rect x={74} y={13 + 16 * (15.5 - best.sill)} width={16} height={16 * (best.sill - 2)} fill="#6d8495" />
            <rect x={417} y={21} width={18} height="80" fill="#ffd287" />
            <rect x={405} y={21} width={12} height={(15 - best.top) * 16} fill="#6d8495" />
            <polygon
              points={
                "90," +
                (13 + 16 * (15.5 - best.sill)) +
                " 90," +
                (13 + 16 * (15.5 - 8.6)) +
                " 417," +
                (21 + 16 * (15 - best.top)) +
                " 417,101"
              }
              fill="#ffa96225"
            />
            <text x={102} y={118}>
              8.60
            </text>
            <text x={102} y={20 + 16 * (15.5 - best.sill)}>
              {f(best.sill)}
            </text>
            <text x={451} y={24 + 16 * (15 - best.top)}>
              {f(best.top)}
            </text>
            <text x={451} y={121}>
              10.00
            </text>
            <text x={161} y={216} textAnchor="middle">
              입구
            </text>
            <text x={417} y={216} textAnchor="middle">
              발광판
            </text>
          </svg>
          <p className={s.note}>
            발광 구간을 Z = 10.00~{f(best.top)} mm로 줄입니다. 정면 평균 면적은 {f(best.normal, 5)} mm², 가장 작은
            면적은 {f(best.minimum, 5)} mm²입니다. 계산상 관으로 가는 직사광을 막고 남는 여유는 {f(best.slack, 4)}{" "}
            mm입니다.
          </p>
        </>
      ) : (
        <p className={s.note}>선택한 오차에서 색 분리 기준까지 통과한 후보가 없습니다.</p>
      )}
      <details>
        <summary>
          발광 높이 {options.length}가지 중 {good.length}가지 통과
        </summary>
        <Grid
          heads={["발광 상단", "입구 아래판", "최소 면적 mm²", "평균 중 최저", "안쪽 최저"]}
          rows={options.map((d) => [
            f(d.top),
            f(d.sill),
            f(d.minimum, 5),
            f(100 * d.match, 2) + "%",
            f(100 * d.core, 2) + "%",
          ])}
        />
      </details>
    </div>
  );
}

export function Scenes() {
  const [v, choose] = useState("unshielded");
  const names: Record<string, string> = {
    clear: "세로 칸막이도 뺌",
    unshielded: "세로 칸막이만",
    detail: "두 틈까지 추가",
  };
  return (
    <div className={s.lab}>
      <Switch name="차광판 전후 장면" value={v} change={choose} options={names} />
      <Figure name={"rail-" + v + "-0"} alt={names[v] + " · 중앙 방울 옆 유리관의 주황색 반사광"} />
      <p className={s.note}>
        {v === "detail"
          ? "검은 차광판이 뒤판의 빛을 막은 뒤에도 주변 조명에서 오는 회색 반사가 남습니다."
          : "방울 양옆에 길게 나타나는 색선이 관으로 들어간 빛입니다."}{" "}
        이 비교에서는 카메라와 노출, 주변 조명이 같습니다.
      </p>
    </div>
  );
}
const Z0 = Math.cos(Math.PI / 9);
export function Probe() {
  const [v, choose] = useState("off"),
    [state, show] = useState("bead"),
    [kind, how] = useState("log");
  const [mask, toggle] = useState(true);
  const offset = state === "bead" ? 0 : 2;
  const i = (v === "on" ? 1 : 0) + offset;
  const ref = useRef<HTMLCanvasElement>(null);
  const [a, b, c, d, e, g] = probe.rows;
  const r = probe.rows[i + 2];
  useEffect(() => {
    const canvas = ref.current,
      cx = canvas?.getContext("2d");
    if (!canvas || !cx) return;
    const data = cx.createImageData(216, 108),
      buffer = data.data;
    const rows = probe.maps[i];
    for (let y = 0; y < 108; y++)
      for (let x = 0; x < 216; x++) {
        const p = rows[107 - y][x] / 255;
        const value = kind === "log" ? p : (4096 ** p - 1) / 4095;
        const k = (216 * y + x) * 4;
        buffer[k] = 255 * value;
        buffer[k + 1] = 255 * value;
        buffer[k + 2] = 255 * value;
        buffer[k + 3] = 255;
      }
    cx.putImageData(data, 0, 0);
  }, [i, kind]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>흰 조명 하나로 비교</b>
        <span>폭 16 × 높이 8 mm</span>
      </div>
      <Switch name="흰 조명과 가림판" value={v} change={choose} options={{ off: "세로 칸막이만", on: "두 틈 추가" }} />
      <Switch name="금속 유무" value={state} change={show} options={{ bead: "방울 있음", empty: "방울 없음" }} />
      <div className={ui.map}>
        <canvas width="216" height="108" ref={ref} aria-label="흰 조명으로 추적한 반사광의 세기" role="img" />
        {mask && (
          <svg viewBox="0 0 16 8" aria-hidden="true" strokeWidth=".045" fill="none">
            <rect x="5.6" y={Z0 - 0.2} width="4.8" height="2.4" stroke={cool} />
            {[0, 10.6].map((x) => (
              <rect key={x} x={x} y={Z0 + 2.2} width="5.4" height="3.6" stroke={warm} />
            ))}
          </svg>
        )}
      </div>
      <div className="picks">
        <button type="button" aria-pressed={mask} onClick={() => toggle((m) => !m)}>
          측정 창 표시
        </button>
      </div>
      <Switch
        name="지도의 밝기 표현"
        value={kind}
        change={how}
        options={{ log: "약한 반사까지", linear: "선형 크기" }}
      />
      <Metrics
        items={[
          ["방울 쪽 합", f(r.top, 6)],
          ["양쪽 관의 합", f(r.rails, 6)],
          ["전체 합", f(r.all, 6)],
        ]}
      />
      <p className={s.note}>
        민트색은 방울 윗부분, 주황색은 멀리 떨어진 관입니다. 표시를 바꿔도 합은 원래 해상도에서 셉니다. 광원 밝기를 1로
        둔 상대 적분값이며 같은 측정 창끼리 비교합니다.
      </p>
      <Grid
        heads={["비교", "윗부분에 남은 비율", "관에서 사라진 비율"]}
        rows={[
          ["방울 있음 · 128회", f((100 * b.top) / a.top, 2) + "%", f(100 * (1 - b.rails / a.rails), 2) + "%"],
          ["방울 있음 · 256회", f((100 * d.top) / c.top, 2) + "%", f(100 * (1 - d.rails / c.rails), 2) + "%"],
          ["방울 없음 · 256회", f((100 * g.top) / e.top, 2) + "%", f(100 * (1 - g.rails / e.rails), 2) + "%"],
          ["있을 때와 없을 때의 차이", f((100 * (d.top - g.top)) / (c.top - e.top), 2) + "%", "—"],
        ]}
      />
      <p className={s.note}>
        윗부분은 두 틈을 추가한 뒤에도 {f((100 * d.top) / c.top, 1)}%가 남고, 관 쪽에서는{" "}
        {f(100 * (1 - d.rails / c.rails), 2)}%가 줄었습니다. 빈 장면을 각각 빼고 비교한 윗부분의 차이는{" "}
        {f((100 * (d.top - g.top)) / (c.top - e.top), 1)}% 남습니다. 방울을 넣으면 원래 있던 빛 일부도 가려지므로 마지막
        수치는 방울 하나의 순수 반사율을 뜻하지 않습니다.
      </p>
    </div>
  );
}
