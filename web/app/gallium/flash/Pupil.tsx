"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Bars, f, num, pct, inks, short } from "../charts";
import { base } from "../../lab/ui";
import {
  views,
  models,
  powers,
  matrix,
  lifetime,
  labels,
  W,
  H,
  u,
  v,
  dx,
  diameter,
  decode,
  aperture,
  lookup,
} from "./model";
function sensor(x: number) {
  const k = Math.min(1, Math.max(0, x));
  const stops = [
    [8, 12, 18],
    [28, 43, 65],
    [25, 103, 125],
    [108, 211, 204],
    [254, 247, 208],
  ];
  const a = Math.min(3, Math.floor(k * 4)),
    t = 4 * k - a;
  return stops[a].map((b, i) => b * (1 - t) + t * stops[a + 1][i]);
}
export function Pupil() {
  const [dist, distance] = useState(300),
    [a, elevation] = useState(90),
    [b, bearing] = useState(-90),
    [g, windowPlate] = useState(1);
  const [p, pupil] = useState(7),
    [norm, mode] = useState("auto"),
    [width, diam] = useState(10);
  const [focus, point] = useState<[number, number] | null>(null);
  const [file, load] = useState<Uint8Array | null>(null),
    [err, failed] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null),
    index = lookup(dist, a, b, g),
    row = views[index];
  const [x, y] = focus ?? [row.u, row.v],
    area = (p / 7) ** 2,
    d = diameter(dist, width);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(base + "/optics/photons.bin", { signal: ctl.signal })
      .then(async (r) => {
        if (!r.ok) throw Error("file");
        const data = new Uint8Array(await r.arrayBuffer());
        decode(data, 0);
        load(data);
      })
      .catch(() => {
        if (!ctl.signal.aborted) failed(true);
      });
    return () => ctl.abort();
  }, []);
  const vals = useMemo(() => (file ? decode(file, index) : null), [file, index]);
  const max = vals ? Math.max(...vals) * area : 0;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !vals) return;
    const frame = ctx.createImageData(W, H);
    for (let i = 0; i < vals.length; i++) {
      const rgb = sensor(Math.pow((vals[i] * area) / (norm === "auto" ? max || 1 : 1), 0.34));
      frame.data.set([...rgb, 255], i * 4);
    }
    ctx.putImageData(frame, 0, 0);
  }, [vals, area, max, norm]);
  const score = vals ? aperture(vals, x, y, d) * area : 0;
  const partial = Math.abs(x) + d / 2 > (W * dx) / 2 || Math.abs(y) + d / 2 > (H * dx) / 2;
  return (
    <div className={s.plot}>
      <h3>한 면에 남은 −95 pC · 첫 경로</h3>
      <div className={s.panes}>
        <Choice
          name="관찰 거리"
          value={String(dist)}
          onChange={(z) => {
            distance(+z);
            point(null);
          }}
          options={{ 150: "15 cm", 300: "30 cm", 600: "60 cm", 1000: "1 m" }}
        />
        <Choice
          name="바닥에서 올려 잰 각도"
          value={String(a)}
          options={{ 20: "20°", 35: "35°", 50: "50°", 70: "70°", 90: "90° · 바로 위" }}
          onChange={(z) => {
            elevation(+z);
            point(null);
          }}
        />
        {a < 90 && (
          <Choice
            name="보는 쪽"
            value={String(b)}
            options={{ 0: "방울 쪽 · +x", 180: "자국 쪽 · −x", 90: "옆 · +y", "-90": "옆 · −y" }}
            onChange={(z) => {
              bearing(+z);
              point(null);
            }}
          />
        )}
        <Choice
          name="유리창"
          value={String(g)}
          options={{ 1: "1 mm 창과 테두리", 0: "창을 제거한 광학 대조" }}
          onChange={(z) => {
            windowPlate(+z);
            point(null);
          }}
        />
        <Choice
          name="화면 명암"
          value={norm}
          options={{ auto: "각 장면에서 최댓값에 맞춤", fixed: "모든 장면에 같은 척도" }}
          onChange={mode}
        />
      </div>
      <Range name="입구 지름" min={2} max={8} step={0.5} value={p} unit="mm" onChange={pupil} />
      <div className={css.graph}>
        <canvas
          width={W}
          height={H}
          ref={ref}
          role="img"
          aria-label="510 nm로 환산한 화소별 입사량의 분포"
          style={{ display: "block", width: "100%" }}
        />
        <svg
          viewBox="0 0 200 140"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          aria-hidden="true"
          onClick={(e) => {
            const q = e.currentTarget.getBoundingClientRect();
            point([
              ((e.clientX - q.left) / q.width - 0.5) * W * dx,
              (0.5 - (e.clientY - q.top) / q.height) * H * dx,
            ]);
          }}
        >
          <circle cx={u(x)} cy={v(y)} r={d / 2 / dx} stroke="#111b" strokeWidth={1.25} fill="none" />
          <circle cx={u(x)} cy={v(y)} r={d / 2 / dx} stroke={inks[0]} strokeWidth={0.55} fill="none" />
          <g stroke="#cfdae4" strokeWidth={0.42}>
            <path d="M9 128v3m0 -1.5h31.25m0 -1.5v3" />
          </g>
          <text x={9} y={125} style={{ fontSize: 4, fill: "#cfdae4" }}>
            5 mm
          </text>
        </svg>
      </div>
      {!vals && (
        <p role="status">
          {err
            ? "지도 파일을 읽지 못했습니다. 아래 원본 집계는 계속 확인할 수 있습니다."
            : "입사량 지도를 불러옵니다."}
        </p>
      )}
      <p className={s.quiet}>
        중앙 32 × 22.4 mm를 나타냅니다. 밝은 색일수록 어두운 곳의 시감도로 환산한 입사량이 많습니다. 가장 밝은
        화소는 {short(max)}개 상당입니다. {norm === "fixed" ? "1개 이상이면 같은 밝기로 표시합니다." : ""}
      </p>
      <div className={s.toolbar}>
        <button
          onClick={() => {
            diam(10);
            point(null);
          }}
        >
          가장 밝은 10분각으로
        </button>
      </div>
      <Range
        name="가로 위치"
        min={-16}
        max={16}
        step={0.04}
        value={x}
        format={(k) => f(k)}
        unit="mm"
        onChange={(z) => point([z, y])}
      />
      <Range
        name="세로 위치"
        min={-11.2}
        max={11.2}
        step={0.04}
        value={y}
        format={(k) => f(k)}
        unit="mm"
        onChange={(z) => point([x, z])}
      />
      <Range name="원의 겉보기 지름" min={5} max={60} value={width} unit="분각" onChange={diam} />
      <p className={s.status}>
        주황색 원의 지름은 {f(d, 3)} mm입니다.{" "}
        {vals ? (
          <>
            표시한 원 안에는 510 nm 광자 <b>{short(score)}개</b> 상당이 들어옵니다.
          </>
        ) : null}{" "}
        {partial ? "화면 밖 부분은 제외했습니다." : ""}
      </p>
      <Metrics
        items={[
          ["전체 광자", num(row.photons * area), "개"],
          ["그중 금속 반사", num(row.mirror * area), "개"],
          ["전체 510 nm 환산", short(row.rod * area), "개"],
          ["최대 10분각 환산", short(row.best_rod * area), "개"],
        ]}
      />
      <p className={s.quiet}>
        화면에서 점을 누르면 중심이 바뀝니다. 지도는 0.16 mm 간격으로 줄이고 밝기를 256단계로 저장했습니다.
        아래 네 값은 원본의 0.08 mm 간격으로 따로 계산했으므로 약간 다를 수 있습니다. 입구 지름을 바꾸면
        면적에 비례해서 조정합니다.
      </p>
    </div>
  );
}

export function Spectrum() {
  const [k, pick] = useState("reference"),
    [j, choose] = useState(1),
    [lev, set] = useState(7);
  const a = models.find((z) => z.name === "pulse-one0" && z.model === k)!,
    v = powers.filter((z) => z.model === k),
    line = v[j];
  const top = Math.max(...powers.map((z) => z.photons));
  return (
    <div className={s.plot}>
      <h3>30개 방출선의 분포</h3>
      <Choice name="충돌에 의한 준위 이동" value={k} onChange={pick} options={labels} />
      <div className={css.graph}>
        <svg
          role="img"
          aria-label="네온 방출 파장별 광자 수"
          viewBox="0 0 720 248"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect(),
              nm = 530 + ((((e.clientX - r.left) / r.width) * 720 - 44) * 290) / 640;
            choose(v.reduce((b, l, h) => (Math.abs(l.nm - nm) < Math.abs(v[b].nm - nm) ? h : b), 0));
          }}
        >
          {[550, 600, 650, 700, 750, 800].map((s) => (
            <g key={s} transform={"translate(" + (44 + (640 * (s - 530)) / 290) + ",0)"}>
              <path d="M0 20V205" stroke="#313b46" />
              <text y={232} textAnchor="middle">
                {s}
              </text>
            </g>
          ))}
          {v.map((z, h) => {
            const x = 44 + (640 * (z.nm - 530)) / 290;
            return (
              <line
                key={h}
                x1={x}
                x2={x}
                y1={205}
                y2={Math.min(203, 205 - (177 * z.photons) / top)}
                stroke={h === j ? inks[1] : inks[0]}
                strokeWidth={h === j ? 5 : 2.5}
              />
            );
          })}
          <text x="46" y="18">
            광자 수
          </text>
          <text x="697" y="232" textAnchor="end">
            nm
          </text>
        </svg>
      </div>
      <Range
        name="방출선"
        min={0}
        max={29}
        value={j}
        format={(z) => f(v[z].nm, 3)}
        unit="nm"
        onChange={choose}
      />
      <Metrics
        items={[
          ["선택한 선", num(line.photons), "개"],
          ["밝은 곳 상대 감도", short(line.v), ""],
          ["어두운 곳 상대 감도", short(line.dark), ""],
          ["출발 준위", "2p" + line.state, ""],
        ]}
      />
      <p>
        선택한 선의 에너지는 {f(line.pJ, 4)} pJ입니다. 30개를 합치면 {f(a.pJ, 4)} pJ이며, 광자 수 기준{" "}
        {pct(a.red, 2)}가 600 nm보다 긴 파장입니다.
      </p>
      <Metrics
        items={[
          ["밝은 곳", f(a.nlms, 3), "nlm·s"],
          ["어두운 곳", f(a.scotopic_nlms, 3), "nlm·s"],
          ["510 nm 환산", num(a.rod510), "개"],
          ["550 nm 환산", num(a.cone550), "개"],
        ]}
      />
      <details>
        <summary>처음 들뜬 원자가 어느 준위에서 빛을 내는지 보기</summary>
        <p>
          아래는 20 Torr에서 측정 계수의 중앙값을 쓴 기본 모형입니다. 위의 옵션과 무관하게 같은 전이 확률을
          보여 줍니다. 네온 분광에서 쓰는 파셴 표기로 2p₁부터 2p₁₀까지가 여기서 다룬 3p 껍질의 열 가지
          상태입니다.
        </p>
        <Range min={1} max={10} value={lev} onChange={set} format={(z) => "2p" + z} name="처음 들뜬 준위" />
        <Bars
          rows={matrix[10 - lev].map((v, i) => ({
            name: "2p" + (10 - i),
            v,
            color: 10 - i === lev ? inks[0] : inks[1],
          }))}
          limit={1}
          format={(z) => pct(z, 3)}
        />
        <p className={s.quiet}>
          이 준위에서 시작해 방출할 때까지 평균 {f(lifetime[10 - lev])} ns가 걸립니다. 들뜬 원자가 빛 없이
          바닥상태로 떨어지는 손실은 제외했습니다.
        </p>
      </details>
    </div>
  );
}
