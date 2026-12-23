"use client";
import { useRef, useState, useMemo } from "react";
import { Grid, base } from "../../lab/ui";
import { Switch } from "../tilt/Chart";
import { type Kind, surfaces } from "../core/charge";
import { Limits, fmt } from "./Decision";
import { decode, errorBound, sampling, budget, type Setup, type Budget } from "./sample";
import { cases } from "./scene";
import s from "../loupe/loupe.module.css";
import c from "../core/slate.module.css";
import lab from "./stagger.module.css";
const settings: Record<keyof Setup, string> = {
  end: "도착 시각 (ms)",
  gap: "가장 긴 허용 간격 (ms)",
  ca: "A 축전기 (pF)",
  cb: "B 축전기 (pF)",
  ra: "A 저항 (GΩ)",
  rb: "B 저항 (GΩ)",
};
const errors: Record<keyof Budget, string> = {
  lsb: "반올림 최대 (µV)",
  add: "그 밖의 전압 오차 (µV)",
  aperture: "평균을 낸 폭 (ms)",
  curvature: "전압의 곡률 상한 (V/s²)",
  input: "입력 전위 오차 (µV)",
  cap: "입력 용량 상한 (pF)",
  leak: "잔류 전류 (pA)",
  tol: "용량과 전도도의 상대 오차 (%)",
  extra: "동기 등 추가 오차 (pC)",
};
type Trace = ReturnType<typeof decode>;
function Wave({ data }: { data: Trace }) {
  const lines = [data.a.curve, data.b.curve],
    palette = ["#73c9ff", "#ff975d"];
  const extent = lines.flat().reduce((a, [, v]) => Math.max(a, Math.abs(v)), 0.001);
  const end = lines[0].at(-1)![0];
  return (
    <figure>
      <svg
        className={lab.wave}
        role="img"
        viewBox="0 0 640 258"
        aria-label="전압 기록에서 구한 두 채널의 시간별 전하량"
      >
        <path d="M90 24v186m0-93h520" stroke="#7894ae" />
        <g fill="#e2edf6" fontSize={15}>
          <text x="18" y="18">
            pC
          </text>
          {[1, 0, -1].map((a) => (
            <text key={a} x={81} y={122 - 88 * a} textAnchor="end">
              {fmt(extent * a, 2)}
            </text>
          ))}
          <text x="90" y="240">
            0 s
          </text>
          <text x="610" y="240" textAnchor="end">
            {fmt(end, 4)} s
          </text>
        </g>
        {lines.map((pts, i) => {
          const visible = pts.filter(([t]) => t >= 0);
          const keep = Math.max(1, Math.ceil(visible.length / 1300));
          const points = visible
            .filter((_, j) => j % keep === 0 || j === visible.length - 1)
            .map(([t, y]) => [90 + (520 * t) / end, 117 - (88 * y) / extent].join(","))
            .join(" ");
          return (
            <g key={i}>
              <text x={301 + 87 * i} y={240} fontSize={16} fill={palette[i]}>
                {i ? "B" : "A"}
              </text>
              <polyline
                stroke={palette[i]}
                points={points}
                strokeWidth={2.3}
                fill="none"
                strokeDasharray={i ? "6 3" : undefined}
              />
            </g>
          );
        })}
      </svg>
      <figcaption className={s.note}>
        실선 A, 점선 B입니다. 긴 기록은 표시할 때만 일부 표본을 건너뜁니다. 적분은 두 채널의 모든 해당 표본을
        씁니다.
      </figcaption>
    </figure>
  );
}
export default function Meter() {
  const [p, set] = useState(sampling),
    [b, update] = useState(budget);
  const [source, keep] = useState({ name: "", raw: "", error: "", kind: "" as string });
  const [kind, choose] = useState<Kind>("soda");
  const seq = useRef(0);
  const r = useMemo(() => {
    if (!source.raw) return null;
    try {
      const data = decode(source.raw, p);
      const v = [data.a, data.b].map((r) => errorBound(r, b));
      return { data, v };
    } catch (err) {
      return { error: (err as Error).message };
    }
  }, [source, p, b]);
  const issue = source.error || r?.error;
  async function load(name: string, open: () => Promise<string>, from = "") {
    const token = ++seq.current;
    keep({ name, raw: "", error: "", kind: from });
    try {
      const raw = await open();
      if (!raw.trim()) throw Error("빈 파일입니다.");
      if (token === seq.current) keep({ name, raw, error: "", kind: from });
    } catch (err) {
      if (token === seq.current) keep({ name, raw: "", error: (err as Error).message, kind: from });
    }
  }
  const current = r?.data,
    display = r?.v;
  const noise = display ? Math.max(...display.map((e) => e.total)) : 0;
  const ready = display?.every((a) => a.consistent);
  const below = display ? Math.max(...display.map((e) => e.needed)) : 0;
  const report =
    current && display
      ? [
          "channel,Y_pC,error_pC,duration_s,largest_gap_ms,curvature_floor_V_s2",
          ...[current.a, current.b].map((v, i) =>
            [i ? "B" : "A", v.y, display[i].total, v.duration, v.maxGap, display[i].needed].join(","),
          ),
        ].join("\n") + "\n"
      : "";
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>A · B 원시 전압</b>
        <span>브라우저에서만 처리</span>
      </div>
      <Switch
        name="측정한 표면"
        options={surfaces}
        value={kind}
        change={(k) => {
          if (k !== kind && source.kind) {
            seq.current++;
            keep({ name: "", raw: "", error: "", kind: "" });
          }
          choose(k);
        }}
      />
      <div className="picks">
        {Object.entries(cases).map(([id, title]) => (
          <button
            key={id}
            onClick={() => {
              set(sampling);
              update(budget);
              void load(
                "모의 신호 · " + surfaces[kind] + " · " + title,
                async () => {
                  const a = await fetch(base + "/lab/metal-stagger-" + kind + "-" + id + ".csv");
                  if (!a.ok) throw Error("예시를 불러오지 못했습니다.");
                  return a.text();
                },
                kind,
              );
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <label>
        전압 기록 열기 · 최대 1 MiB
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              void load(file.name, async () => {
                if (file.size > 1048576) throw Error("1 MiB 이하로 잘라 주세요.");
                return file.text();
              });
          }}
        />
      </label>
      <p className={s.note} style={{ overflowWrap: "anywhere" }}>
        {source.name || "예시를 고르거나 t_s,channel,out_V 순서의 파일을 여세요."}
      </p>
      <div className={lab.inputs}>
        {(Object.keys(settings) as (keyof Setup)[]).map((k) => (
          <label key={k}>
            {settings[k]}
            <input
              type="number"
              step="any"
              min="0"
              value={Number.isFinite(p[k]) ? p[k] : ""}
              onChange={(e) => set({ ...p, [k]: e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      <details>
        <summary>전압과 시간 오차의 상한 변경</summary>
        <div className={lab.inputs}>
          {(Object.keys(errors) as (keyof Budget)[]).map((k) => (
            <label key={k}>
              {errors[k]}
              <input
                type="number"
                step="any"
                min="0"
                value={Number.isFinite(b[k]) ? b[k] : ""}
                onChange={(e) => update({ ...b, [k]: e.target.valueAsNumber })}
              />
            </label>
          ))}
        </div>
        <button className="btn" onClick={() => update(budget)}>
          오차값 복원
        </button>
      </details>
      {issue ? (
        <p role="alert" className={c.result} data-alert="true">
          {issue}
        </p>
      ) : current && display ? (
        <>
          <Wave data={current} />
          <Grid
            heads={["판독 항목", "A", "B"]}
            rows={[
              ["기준 전압 (mV)", ...[current.a, current.b].map((x) => fmt(x.mean * 1000, 4))],
              ["정지 중 최대 편차 (µV)", ...[current.a, current.b].map((x) => fmt(x.peak * 1e6))],
              ["가장 긴 표본 간격 (ms)", ...[current.a, current.b].map((x) => fmt(x.maxGap, 5))],
              ["축전기 (pC)", ...[current.a, current.b].map((x) => fmt(x.capacitive, 5))],
              ["저항을 통해 이동 (pC)", ...[current.a, current.b].map((x) => fmt(x.resistive, 5))],
              ["도착 판독 (pC)", ...current.y.map((x) => fmt(x, 5))],
              ["자료가 요구하는 최소 곡률 상한 (V/s²)", ...display.map((x) => fmt(x.needed, 2))],
            ]}
          />
          {!ready ? (
            <p role="alert" className={c.result} data-alert="true">
              입력한 곡률 상한이 기록과 맞지 않습니다. 자료상 최소 {fmt(below, 3)} V/s²가 필요합니다. 측정
              시간, 오차와 대역폭을 확인하세요. 이 하한을 그대로 상한으로 사용하면 안 됩니다.
            </p>
          ) : (
            <>
              <Grid
                heads={["오차 (pC)", "A", "B"]}
                rows={[
                  ["전압과 보간", ...display.map((x) => fmt(x.measurement, 5))],
                  ["부품 오차", ...display.map((x) => fmt(x.coefficients, 5))],
                  ["입력 전위", ...display.map((x) => fmt(x.virtual, 5))],
                  ["잔류 전류", ...display.map((x) => fmt(x.leakage, 5))],
                  ["동기 등 추가", fmt(b.extra), fmt(b.extra)],
                  ["합계", ...display.map((x) => fmt(x.total, 5))],
                ]}
              />
              <div className="actions">
                <a
                  className="btn"
                  href={"data:text/csv;charset=utf-8," + encodeURIComponent(report)}
                  download="stagger-reading.csv"
                >
                  두 채널 복원 결과 CSV
                </a>
              </div>
              <p className={s.note}>
                두 오차 중 큰 {fmt(noise, 5)} pC를 양쪽에 적용합니다. 모의 기록도 실물과 마찬가지로 실제 곡률
                상한과 전위·전류 한도가 따로 확인됐을 때의 판정입니다.
              </p>
              <Limits received={noise} kind={kind} y={current.y} key={kind + source.name} />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
