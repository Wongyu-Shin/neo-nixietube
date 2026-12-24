"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple, pale } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import ctl from "./controls.json";
import arc from "./arc.json";
import shapes from "./shapes.json";
import { rad } from "./geometry";
export function Controls() {
  const [film, switchTo] = useState("81"),
    [i, move] = useState(282),
    [variant, choose] = useState(1);
  const clear = film === "81" || film === "91" ? ctl.withdrawal[film] : null;
  const reservoir = film === "82",
    grid = clear?.data ?? (reservoir ? ctl.levels : ctl.channel);
  const v = grid[i];
  return (
    <div className={s.lab} data-bowl="controls">
      <div className={s.head}>
        <b>바닥에서 떨어지거나 통로를 움직인 흔적</b>
        <span>총 {grid.length}장</span>
      </div>
      <Switch<string>
        name="비교 영상"
        value={film}
        change={(k) => {
          switchTo(k);
          move(({ 81: 282, 91: 294, 82: 112, 94: 18 } as Record<string, number>)[k]);
          choose(1);
        }}
        options={{ "81": "J1 · 당기기", "82": "J2 · 누르기", "91": "C1 · 당기기", "94": "C4 · 공기압" }}
      />
      {clear ? (
        <>
          <Plot
            title="벽 근처 가로선에서 본 폭"
            unit="px"
            lines={[["어두운 폭", cool, grid.map((q) => q[1])]]}
            index={i}
          />
          <Plot
            title="중앙의 세로 띠에 빛이 들어오는 높이"
            unit="px"
            lines={[["가장 긴 밝은 구간", warm, grid.map((q) => q[3 + variant])]]}
            index={i}
            band={clear.clear[variant].at(-1) as [number, number]}
          />
          <Range
            name="밝다고 판단할 경계"
            value={variant}
            min={0}
            max={2}
            format={(v) => String([143, 167, 192][v])}
            onChange={choose}
          />
          <p className={s.note}>
            옅은 배경은 마지막에 5장 이상, 연속 4 px 이상 밝아진 구간입니다.{" "}
            {clear.clear[variant].at(-1)?.join("~")}번에 해당합니다. 한가운데 폭 11 px의 녹색 중간값을
            썼습니다.
          </p>
        </>
      ) : reservoir ? (
        <>
          <Plot
            title="가운데와 양옆의 붉은 성분 차이"
            unit="계조"
            lines={[
              ["통로 명암", cool, grid.map((q) => q[variant])],
              ["분할 기준", purple, grid.map(() => 7)],
            ]}
            index={i}
          />
          <Range
            name="통로의 측정 위치"
            min={0}
            max={2}
            unit="px"
            format={(v) => String(4 * (v - 1))}
            value={variant}
            onChange={choose}
          />
          <p className={s.note}>
            7단계 넘게 어두운 상태가 8장 이상 이어진 구간은{" "}
            {ctl.strokes[3 * variant + 1].spans.map((q) => q.join("~")).join(", ")}번입니다. 임계값에 따라 두
            구간으로 쪼개지기도 합니다.
          </p>
        </>
      ) : (
        <>
          <Plot
            title="왼쪽에서 잰 금속 구간"
            unit="px"
            lines={[
              ["중심", warm, grid.map((q) => q[0])],
              ["가로 길이", cool, grid.map((q) => q[1])],
            ]}
            band={[11, 36]}
            index={i}
          />
          <p className={s.note}>
            옅은 배경은 위치가 거의 일정한 11~36번입니다. 66줄의 평균에서 적색과 청색의 차를 구하고, 각
            위치에서 밝을 때의 64%보다 낮은 가장 긴 구간을 찾았습니다.
          </p>
        </>
      )}
      <Range name="비교 영상의 번호" value={i} min={0} max={grid.length - 1} onChange={move} />
      <Metrics
        items={
          clear
            ? [
                ["폭", v[1], "px"],
                ["빛이 들어온 높이", v[3 + variant], "px"],
              ]
            : reservoir
              ? [
                  ["명암 차이", f(v[variant])],
                  ["7단계 초과", v[variant] > 7 ? "예" : "아니요"],
                ]
              : [
                  ["중심", v[0], "px"],
                  ["길이", v[1], "px"],
                ]
        }
      />
    </div>
  );
}
export function Jump() {
  const [level, cut] = useState(1),
    [from, take] = useState(0),
    [to, land] = useState(0),
    [tick, move] = useState(72);
  const c = ctl.bounce.cases[level],
    a = c.down[from],
    d = c.up[to];
  const r = -d.v / a.v;
  const jump = ctl.strike.slice(29, 159);
  const datum = ctl.strike[tick];
  return (
    <div className={s.lab} data-bowl="impact">
      <div className={s.head}>
        <b>튄 높이보다 먼저 속도를 읽습니다</b>
        <span>C2 · 3,600 Hz</span>
      </div>
      <Plot
        x={jump.map((v) => v[1])}
        domain={["10", "54.72"]}
        title="바닥 부근의 영상 폭과 높이 · 시간(ms)"
        unit="px"
        lines={[
          ["가로", cool, jump.map((q) => q[3])],
          ["세로", warm, jump.map((q) => q[4])],
        ]}
        index={tick - 29}
        band={[ctl.strike[59][1], ctl.strike[126][1]]}
      />
      <Range name="튕김 영상의 번호" value={tick} min={29} max={158} onChange={move} />
      <Metrics
        items={[
          ["시각", f(datum[1], 3), "ms"],
          ["가로", datum[3], "px"],
          ["아래쪽 밝은 길이", datum[9], "px"],
        ]}
      />
      <p className={s.note}>
        이 그래프는 녹색 경계값 146을 썼습니다. 옅은 배경은 충돌과 분리가 일어나는 구간입니다. 936번째 줄 바로
        위에서 영상을 잘라 벽을 제외했으므로 납작할 때의 높이는 보이는 부분만 나타냅니다.
      </p>
      <p className={u.rule}>
        방울이 공중에 온전히 보이는 구간에만 포물선을 맞춘 뒤, 그 궤적에서 떠나고 돌아오는 경계의 속도를
        계산합니다. 아래 설정을 바꾸면 두 번의 추정에 들어가는 영상 번호가 바뀝니다.
      </p>
      <Range
        name="튕김 윤곽의 경계값"
        value={level}
        min={0}
        max={2}
        onChange={cut}
        format={(j) => String(ctl.bounce.cases[j].cut)}
      />
      <div className={s.two}>
        <Range
          name="내려오는 구간"
          value={from}
          min={0}
          max={5}
          onChange={take}
          format={(j) => c.down[j].lo + "~" + c.down[j].hi + " → " + c.down[j].event}
        />
        <Range
          name="올라가는 구간"
          value={to}
          min={0}
          max={5}
          onChange={land}
          format={(j) => c.up[j].lo + "~" + c.up[j].hi + " → " + c.up[j].event}
        />
      </div>
      <Metrics
        items={[
          ["충돌 직전 속력", f(a.v / 1000, 2), "px/ms"],
          ["다시 떠날 때", f(-d.v / 1000, 2), "px/ms"],
          ["속력 비", f(r * 100, 2), "%"],
        ]}
      />
      <div className={b.list}>
        {(
          [
            ["접근", 100],
            ["반발", r * 100],
            ["에너지 비", r * r * 100],
          ] as const
        ).map(([name, k]) => (
          <div key={name}>
            {name}
            <span>
              <i style={{ width: f(k, 4) + "%" }} />
            </span>
            <b>{f(k, k < 1 ? 3 : 1)}%</b>
          </div>
        ))}
      </div>
      <p className={s.note}>
        이번 경계에서 36개 조합의 속력 비는 {f(100 * c.lo)}~{f(100 * c.hi)}%입니다. 에너지는 질량이 같다고
        두고 질량중심의 세로 운동에 대해서만 계산합니다.
      </p>
    </div>
  );
}
export function Shape() {
  const [frame, seek] = useState(58),
    [j, set] = useState(43),
    [style, show] = useState("volume");
  const n = frame - 27,
    p = arc.points[n],
    form = shapes.forms[n];
  const pos = (x: number, y: number) => f(163 + 42 * x, 4) + "," + f(72 + 42 * y, 4);
  const point = (r: number, d: number) => pos(r * Math.sin(d * rad), r * Math.cos(d * rad));
  const end = ([z, h, r]: number[], side: number) =>
    pos(
      z * Math.cos(form.alpha * rad) + (h + r * side) * Math.sin(form.alpha * rad),
      -z * Math.sin(form.alpha * rad) + (h + r * side) * Math.cos(form.alpha * rad),
    );
  const band = (side: number) => form.rows.map((r) => end(r, side));
  const [q, , h] = form.rows[j];
  const index =
    style === "area" ? "area" : style === "circle" ? "axis" : style === "flat" ? "horizontal" : "deg";
  const center = point(p.radius_px / arc.ppm, p.deg);
  return (
    <div className={s.lab} data-bowl="slice">
      <div className={s.head}>
        <b>옆모습에 앞뒤 두께를 붙이는 과정</b>
        <span>
          번호 {frame} · {p.ms} ms
        </span>
      </div>
      <div className={b.aim}>
        <svg
          className={b.diagram}
          viewBox="0 0 326 248"
          role="img"
          aria-label="홈 안의 금속 옆모습과 선택한 절단면"
        >
          <path d="M23 72a140 140 0 0 0 280 0" stroke="#74909b" strokeWidth="5" fill="none" />
          <text data-small="" x="14" y="22">
            정면 · 홈 반지름 3.33 mm
          </text>
          <path d="M163 72V219" stroke="#5d737e" strokeDasharray="3 3" />
          <polygon
            points={band(-1).concat(band(1).reverse()).join(" ")}
            fill="#375867"
            stroke={cool}
            strokeWidth="1.5"
          />
          {form.rows.map((r, k) =>
            k % 5 === 0 ? (
              <polyline key={k} points={[end(r, 1), end(r, -1)].join(" ")} stroke="#77adbc" opacity=".6" />
            ) : null,
          )}
          <polyline points={["163,72", center].join(" ")} stroke={pale} strokeWidth="1.3" />
          <circle cx={center.split(",")[0]} cy={center.split(",")[1]} r="3" fill={pale} />
          <polyline
            points={Array.from({ length: 51 }, (_, k) =>
              point(3.333 - 6 / arc.ppm, p.lower + ((p.upper - p.lower) * k) / 50),
            ).join(" ")}
            stroke={purple}
            strokeWidth="4"
            fill="none"
          />
          <polyline
            points={[end(form.rows[j], 1), end(form.rows[j], -1)].join(" ")}
            stroke={warm}
            strokeWidth="3"
          />
          <text x="163" y="46" textAnchor="middle">
            방향 {f(p.deg)}°
          </text>
        </svg>
        <svg className={b.diagram} viewBox="0 0 326 248" role="img" aria-label="두께를 보정한 타원 단면">
          <text data-small="" x="14" y="22">
            주황색 위치에서 자른 단면
          </text>
          <ellipse
            cx={163}
            cy={125}
            rx={f(h * form.depth * 77, 4)}
            ry={f(h * 77, 4)}
            fill="#5a452f"
            stroke={warm}
            strokeWidth="2"
          />
          <circle cx={163} cy={125} r={f(h * 77, 4)} stroke={pale} strokeDasharray="4 4" fill="none" />
          <path d="M163 33V215M52 125H274" stroke="#ccdbdd" opacity=".4" />
          <text x="163" y="239" textAnchor="middle">
            앞뒤 폭 {f(2 * h * form.depth, 3)} mm
          </text>
        </svg>
      </div>
      <Range name="절단할 영상의 번호" value={frame} min={27} max={123} onChange={seek} />
      <Range name="절단면 위치" value={j} min={1} max={79} format={(i) => i + " / 80"} onChange={set} />
      <Metrics
        items={[
          ["접선 위치", f(q, 3), "mm"],
          ["보정 전 둥근 단면의 부피", f(p.raw_ul, 3), "µL"],
          ["광학용 앞뒤 폭 배율", f(form.depth, 4), "배"],
        ]}
      />
      <p className={s.note}>
        흰 선은 원호 중심과 무게중심을 잇습니다. 보라색은 벽에서 약 63 µm 떨어진 곳에서 어두워진 구간입니다.
        두 번째 그림의 흰 점선은 단면을 원이라고 가정할 때입니다.
      </p>
      <Switch<string>
        name="방울 중심을 구하는 방법"
        options={{
          volume: "접선에 수직으로 자르기",
          flat: "화면에 수직선 긋기",
          circle: "원 맞추기",
          area: "면적 중심",
        }}
        value={style}
        change={show}
      />
      <Plot
        x={arc.points.map((k) => k.ms)}
        index={n}
        lines={[["선택한 각도", cool, arc.points.map((k) => k[index])]]}
        title="질량중심의 방향과 시간(ms)"
        unit="°"
        digits={2}
      />
      <Plot
        x={arc.points.map((k) => k.ms)}
        index={n}
        lines={[["기준과의 차이", warm, arc.points.map((k) => k[index] - k.deg)]]}
        title="접선에 수직인 단면 기준"
        unit="°"
        range={index === "deg" ? [-1, 1] : undefined}
        digits={2}
      />
      <p className={u.read}>
        현재 화면에서 선택한 중심 방향은 {f(p[index], 3)}°입니다. 97장 가운데 기준과 가장 큰 차이는{" "}
        {f(Math.max(...arc.points.map((k) => Math.abs(k[index] - k.deg))), 2)}°입니다.
      </p>
    </div>
  );
}
