"use client";
import { useState, useId, useEffect } from "react";
import { base } from "../../lab/ui";
import { Motion, Range, Choice, Metrics } from "../../study/Controls";
import { slices, reading, frameTime, end } from "../../study/turnTime";
import info from "../orbit-turn.json";
import { F } from "../memory/model";
import v from "../orbit/drum.module.css";

const orange = "#ffb068",
  cyan = "#66dadb",
  white = "#f1f4fd",
  grid = "#30434d";

function SectionView({ ms }: { ms: number }) {
  const id = useId().replaceAll(":", "");
  const [line, set] = useState<ReturnType<typeof slices>>();
  const [fail, error] = useState(false);
  useEffect(() => {
    const active = new AbortController();
    fetch(base + "/optics/turn.bin", { signal: active.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.arrayBuffer();
      })
      .then((b) => {
        const sample = slices(b);
        if (!active.signal.aborted) set(() => sample);
      })
      .catch(() => {
        if (!active.signal.aborted) error(true);
      });
    return () => active.abort();
  }, []);
  const state = reading(ms);
  const profile = line?.(ms) ?? [];
  const cut = profile.slice(0, 481);
  const x = (r: number) => 39 + (350 * r) / 1.5;
  const y = (h: number) => 466 - 38 * Math.log10(h / 0.1);
  const area = [
    ...profile,
    ...profile
      .slice(1, -1)
      .reverse()
      .map(([r, z]) => [-r, z]),
  ]
    .map(([r, z]) => F(129 + 45 * r) + "," + F(34 + 45 * z))
    .join(" ");
  const gap = cut.map(([r, z]) => F(x(r)) + "," + F(y(z * 1000))).join(" ");
  const mid = 34 + state.cm * 45;
  const shade = (r: number) => 318 + (67 * r) / 1.5;
  const pocket = cut.filter(([r, z]) => z <= 0.001 && r < 1.5);
  return (
    <>
      <svg
        className={v.diagram}
        viewBox="0 0 424 508"
        role="img"
        aria-label="실제 비율의 방울과 유리를 통해 본 1 마이크로미터 이내 영역, 반지름별 유막 두께"
      >
        <defs>
          <linearGradient id={id} x2="23%" y2="100%">
            {["#d0dbec", "#3c4556", "#b2afac", "#656879", "#424c5c", "#e6f4ff", "#476384"].map((s, i) => (
              <stop key={i} stopColor={s} offset={i / 6} />
            ))}
          </linearGradient>
        </defs>
        <rect x="15" y="24" width="227" height="10" rx="1" fill="#55778a" />
        <text x={129} y={16} textAnchor="middle" className={v.name}>
          옆면 · 실제 비율
        </text>
        <text x="318" y="16" textAnchor="middle" className={v.name}>
          위에서 본 틈
        </text>
        <circle cx="318" cy="115" r="67" fill="#121b23" stroke={grid} />
        <path d="M251 115h134M318 48v134" stroke={grid} fill="none" />
        {pocket.map(([r]) => (
          <circle key={r} cx="318" cy="115" r={shade(r) - 318} strokeWidth=".38" stroke={orange} fill="none" />
        ))}
        <circle cx={shade(state.r)} cy="115" r="3" fill={cyan} />
        <text x="318" y="205" textAnchor="middle" className={v.gold}>
          {pocket.length ? "주황 · 1 µm 이내" : "1 µm 이내 없음"}
        </text>
        <text x="318" y="226" textAnchor="middle" className={v.blue}>
          최저점 반경
        </text>
        <text x="318" y="243" textAnchor="middle">
          {F(state.r, 3)} mm
        </text>
        {area && <polygon fill={"url(#" + id + ")"} stroke={white} strokeWidth="1" points={area} />}
        <path d={"M16 " + (34 + 45 * info.series[0][4]) + "h222"} stroke={white} strokeDasharray="4 6" opacity=".66" />
        <circle cx="129" cy={mid} r="5" fill={cyan} stroke="#11252d" strokeWidth="2" />
        <text x="128" y="264" className={v.blue} textAnchor="middle">
          중심이 {F(state.move, 1)} µm 이동
        </text>
        <text x="39" y="290" className={v.name}>
          유리에서 금속까지의 틈 · µm
        </text>
        {[0.1, 1, 10, 100, 1000].map((h) => (
          <g key={h}>
            <line x1="39" x2="389" y1={y(h)} y2={y(h)} stroke={grid} />
            <text x="32" y={y(h) + 4} textAnchor="end">
              {h}
            </text>
          </g>
        ))}
        {[0, 0.5, 1, 1.5].map((r) => (
          <g key={r}>
            <line x1={x(r)} x2={x(r)} y1="303" y2="467" stroke={grid} />
            <text x={x(r)} y="485" textAnchor="middle">
              {r}
            </text>
          </g>
        ))}
        <text x="214" y="504" textAnchor="middle">
          중심축에서 잰 거리 · mm
        </text>
        <polyline points={gap} stroke={orange} strokeWidth={2.1} fill="none" />
        <line x1={x(state.r)} x2={x(state.r)} y1={y(state.gap)} y2="466" stroke={cyan} strokeDasharray="3 3" />
        <circle cx={x(state.r)} cy={y(state.gap)} r="3.7" fill={cyan} stroke="#141a22" />
      </svg>
      {fail && <p role="alert">단면 좌표를 읽지 못했습니다. 아래의 단면 표에서 같은 시각을 확인하세요.</p>}
    </>
  );
}
export function LiftFilm() {
  return (
    <Motion kind="turn" rate={25} count={166} title="오일 속 금속이 유리 천장에서 물러나는 5.64초">
      {(i) => {
        const q = reading(frameTime(i));
        return (
          <>
            <Metrics
              items={[
                ["실제 시간", F(q.t, 4), "초"],
                ["중심 이동", F(q.move, 1), "µm"],
                ["최소 틈", F(q.gap, 3), "µm"],
              ]}
            />
            <p className={v.caption}>
              {i >= 140 ? "마지막 약 35 ms를 1초로 늘렸습니다." : "141번째 장면까지 실제 시간으로 재생합니다."} 시간
              막대와 화살표로 한 장씩 볼 수 있습니다.
            </p>
          </>
        );
      }}
    </Motion>
  );
}
export function Explore() {
  const [t, set] = useState(1712.88);
  const [fine, zoom] = useState(false);
  const a = reading(t);
  return (
    <div className={v.lab}>
      <h3>중심과 가장 가까운 지점을 따라가세요</h3>
      <div className="picks">
        {[
          [0, "하중 반전 전"],
          [314.15, "중심 0.1 mm"],
          [1712.88, "가장 얇을 때"],
          [5594.4, "압력 최저"],
          [5632.76, "틈 0.1 mm"],
        ].map(([u, s]) => (
          <button
            key={s}
            aria-pressed={+u === t}
            onClick={() => {
              set(+u);
              zoom(+u > 5500);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <Range
        name="단면 시각"
        value={t}
        min={fine ? 5500 : 0}
        max={Math.floor(end * 100) / 100}
        step={0.01}
        unit="초"
        format={(s) => F(s * 0.001, 5)}
        onChange={set}
      />
      <div className="picks">
        <button
          aria-pressed={fine}
          onClick={() => {
            if (!fine) set(Math.max(5500, t));
            zoom(!fine);
          }}
        >
          5.5초부터 확대
        </button>
      </div>
      <Metrics
        items={[
          ["가장 좁은 틈", F(a.gap, 3), "µm"],
          ["축 위의 틈", F(a.core, 2), "µm"],
          ["가장 낮은 상대압", F(-a.suction / 1e3, 2), "kPa"],
        ]}
      />
      <SectionView ms={t} />
      <p className={v.caption}>
        점선은 처음 중심 높이입니다. 오른쪽 주황 고리는 오일이 1 µm보다 얇은 영역입니다. 아래 곡선은 높이 한 칸마다
        10배가 됩니다. 왼쪽 끝이 중심축이고 가장 낮은 지점이 하늘색입니다.
      </p>
      <p className={v.note}>
        {a.t < 0.3
          ? "바깥쪽부터 모양이 바뀝니다. 중심이 내려가도 유리 가까이의 오일은 거의 움직이지 않습니다."
          : a.t < 1.78
            ? "가장자리의 오일이 곧바로 빈 곳을 채울 수 없어 국소 압력이 낮아집니다. 이곳에 금속이 따라붙어 틈이 잠깐 더 얇아집니다."
            : a.t < 5.3
              ? "가장 얇은 고리가 안으로 좁아집니다. 곡선의 왼쪽 끝을 보면 축 바로 위에 갇힌 오일은 아직 약 10 µm입니다."
              : a.gap < 100
                ? "중심축으로 모였던 가느다란 끝도 유리에서 멀어집니다. 간격은 짧은 시간에 크게 변합니다."
                : "가장 가까운 곳도 유리에서 0.1 mm 이상 떨어졌습니다. 여기서 이후 자유 낙하를 계산하려면 바깥 유동을 별도로 풀어야 합니다."}
      </p>
    </div>
  );
}

const labels: Record<string, string> = {
  rest1: "1초 정지",
  rest60: "1분 정지",
  rest600: "10분 정지",
  rest3600: "1시간 정지",
  rest28800: "8시간 정지",
  rest86400: "24시간 정지",
  cool: "18°C",
  warm: "30°C",
  thin: "점도 1,000 cSt",
  normal50: "당기는 힘 절반",
  normal20: "당기는 힘 1/5",
  ramp05: "0.5초 동안 반전",
  ramp2: "2초 동안 반전",
};
export function Compare() {
  const [choice, set] = useState("rest60");
  const active = info.cases.find((t) => t.name === choice)!;
  const base = info.cases.find((t) => t.name === "rest28800")!;
  const total = Math.max(base.h100, active.h100) * 1.05;
  const dt = active.h100 - base.h100;
  return (
    <div className={v.lab}>
      <Choice name="바꿀 조건" options={labels} value={choice} onChange={set} />
      <Metrics
        items={[
          ["전 구간이 100 µm", F(active.h100, 2), "초"],
          ["가장 좁은 순간", F(active.minimum, 3), "µm"],
          ["중심 100 µm 이동", F(active.cm100, 2), "초"],
        ]}
      />
      <svg
        viewBox="0 0 412 177"
        className={v.diagram}
        role="img"
        aria-label="두 조건에서 같은 거리를 기준으로 방울의 중심 이동 시간과 유막이 열린 시간 비교"
      >
        {[base, active].map((r, i) => (
          <g transform={"translate(9," + (13 + 77 * i) + ")"} key={i}>
            <text y="10" className={v.name}>
              {i ? labels[choice] : "기준 · 8시간 정지"}
            </text>
            {[r.cm100, r.h100].map((a, j) => (
              <g key={j} transform={"translate(0," + (21 + 21 * j) + ")"}>
                <rect x="0" y="0" width={Math.max(1, (322 * a) / total)} height="11" fill={j ? orange : cyan} rx="2" />
                <text x={10 + (322 * a) / total} y="10">
                  {F(a, 2)}초
                </text>
              </g>
            ))}
          </g>
        ))}
      </svg>
      <p className={v.caption}>
        하늘색은 중심이 움직인 시간, 주황색은 가장 좁은 틈이 열린 시간입니다. 두 기준 거리는 100 µm입니다. 선택한
        조건에서 당기는 힘은 기준의 {F(active.factor * 100, 0)}%, 오일 점도는 {F(active.mu, 2)} Pa·s입니다.
      </p>
      <p className={v.note}>
        기준보다 {F(Math.abs(dt), 3)}초 {dt > 0 ? "늦습니다." : dt < 0 ? "빠릅니다." : "차이가 납니다."}{" "}
        {choice === "thin"
          ? "묽은 오일은 빨리 떨어지지만 밤사이 빠져나간 오일도 많습니다. 이득과 손실을 함께 봐야 합니다."
          : active.ramp
            ? "힘의 방향이 바뀌는 시간도 포함합니다. 측면으로 흐르는 오일은 없는 조건입니다."
            : "나머지를 고정하고 한 조건만 바꾼 결과입니다."}
      </p>
    </div>
  );
}
