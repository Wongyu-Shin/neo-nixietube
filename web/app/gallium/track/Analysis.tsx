"use client";
import { useState } from "react";
import { Choice, Metrics, Range, saveText } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { velocity, csv, parse, type Mode, type Observation } from "./model";
import pix from "../orbit-pixels.json";
import v from "../orbit/drum.module.css";
import s from "./track.module.css";

export const f = (v: number, p = 2) => v.toFixed(p);
export const labels = { drop: "직선 · 기포나 구", orbit: "회전 · 축이 원점" };
export const msg = (x: unknown) => (x instanceof Error ? x.message : "파일을 확인하세요.");
const blue = "#79e4da",
  gold = "#ffb06d";
function Chart({ rows, mode }: { rows: Observation[]; mode: Mode }) {
  const start = rows[0];
  if (rows.length < 2) return null;
  const x = rows.map((q) => (mode === "drop" ? q.t - start.t : q.x));
  const y = rows.map((q) => q.y);
  const left = Math.min(0, ...x),
    bottom = Math.min(0, ...y);
  const rx = Math.max(...x, 0) - left,
    ry = Math.max(0, ...y) - bottom;
  const z = Math.min(338 / Math.max(rx, 1e-4), 168 / Math.max(ry, 1e-4));
  const dx = mode === "drop" ? 338 / Math.max(rx, 1e-4) : z,
    dy = mode === "drop" ? 168 / Math.max(ry, 1e-4) : z;
  const X = (n: number) => 51 + (338 - rx * dx) * 0.5 + (n - left) * dx;
  const Y = (n: number) => 199 - (168 - ry * dy) * 0.5 - (n - bottom) * dy;
  return (
    <div className={v.chart}>
      <svg
        viewBox="0 0 424 243"
        className={v.diagram}
        role="img"
        aria-label={mode === "drop" ? "시간에 따른 높이" : "회전축을 원점으로 한 가로와 세로"}
      >
        <path d={"M44 " + Y(0) + "H399M" + X(0) + " 26V209"} stroke="#51606c" strokeDasharray="4 4" />
        <text x={40} y={17} className={v.tiny}>
          높이 mm
        </text>
        <text x={39} y={Y(bottom + ry) + 4} className={v.tiny} textAnchor="end">
          {f(bottom + ry, 1)}
        </text>
        {ry * dy > 29 && (
          <text x={39} y={Y(bottom) + 4} className={v.tiny} textAnchor="end">
            {f(bottom, 1)}
          </text>
        )}
        <text x="46" y="232" className={v.tiny}>
          {f(left)} ~ {f(left + rx)} {mode === "drop" ? "s" : "mm"}
        </text>
        <text x="395" y="232" className={v.tiny} textAnchor="end">
          {mode === "drop" ? "경과 시간" : "가로 거리"}
        </text>
        <polyline
          points={rows.map((q, i) => f(X(x[i])) + "," + f(Y(q.y))).join(" ")}
          stroke={blue}
          strokeWidth="2"
          fill="none"
        />
        {x.length < 81 && x.map((q, i) => <circle key={i} cx={X(q)} cy={Y(y[i])} r="2.7" fill={blue} />)}
        <circle cx={X(x[0])} cy={Y(y[0])} r="4.5" fill={gold} />
      </svg>
    </div>
  );
}
export function Analysis({ rows, mode, filename }: { rows: Observation[]; mode: Mode; filename: string }) {
  const [width, move] = useState(0.65);
  let out = null,
    err = "";
  try {
    out = velocity(rows, mode, width);
  } catch (e) {
    err = msg(e);
  }
  return (
    <>
      <Chart rows={rows} mode={mode} />
      {mode === "orbit" && rows.length >= 3 && (
        <Range
          name="두 위치 사이 목표 시간"
          min={0.1}
          max={2}
          step={0.05}
          value={width}
          unit="s"
          format={(x) => f(x)}
          onChange={move}
        />
      )}
      {out ? (
        <>
          <Metrics
            items={[
              ["추정 속도", f(out.u, 3), "mm/s"],
              ["관찰 시간", f(out.duration), "s"],
              [
                mode === "orbit" ? "회전식 잔차" : "직선 잔차",
                f(out.err, 3),
                mode === "orbit" ? "mm²" : "mm",
              ],
            ]}
          />
          <p className={v.note} data-bad={out.misfit > 0.1 || Math.abs(out.u) < 0.001}>
            {Math.abs(out.u) < 0.001
              ? "거의 정지했습니다."
              : out.u < 0
                ? "위로 뜨는 방향입니다."
                : "가라앉는 방향입니다."}{" "}
            {mode === "orbit" ? out.count + "개 시간 구간의 적분" : out.count + "점의 높이"}에서 상대 잔차는{" "}
            {f(100 * out.misfit, 1)}%입니다.{" "}
            {out.misfit > 0.1
              ? "기준점과 시간, 흔들림을 먼저 확인하세요."
              : "첫 점은 주황색으로 표시했습니다."}
          </p>
        </>
      ) : (
        <p className={v.caption}>{err}</p>
      )}
      <div className={s.control}>
        <button disabled={!rows.length} onClick={() => saveText(filename, csv(rows))}>
          위치 CSV 저장
        </button>
        <span className={s.caption}>{rows.length.toLocaleString("ko-KR")}개 위치</span>
      </div>
      {!!rows.length && (
        <details>
          <summary>최근 기록과 좌표</summary>
          <Grid
            heads={["시간 s", "오른쪽 mm", "위쪽 mm"]}
            rows={rows.slice(-8).map((q) => [f(q.t, 4), f(q.x, 3), f(q.y, 3)])}
          />
        </details>
      )}
    </>
  );
}
export function Import() {
  const [index, set] = useState(0),
    [source, take] = useState(6),
    [mode, choose] = useState<Mode>("orbit");
  const [data, store] = useState<Observation[] | null>(null),
    [error, alert] = useState("");
  const demo = pix[index].values.map((r) => ({ t: r[1], x: r[source], y: r[source + 1] }));
  async function read(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1000000) throw new RangeError("CSV는 1 MB까지 읽습니다.");
      const r = parse(await file.text());
      if (r.length < 3) throw new RangeError("세 점 이상을 입력하세요.");
      store(r);
      alert("");
    } catch (e) {
      alert(msg(e));
    }
  }
  return (
    <div className={v.lab}>
      <div className={s.control}>
        {pix.map((_, i) => (
          <button
            key={i}
            aria-pressed={!data && i === index}
            onClick={() => {
              set(i);
              store(null);
              choose("orbit");
              alert("");
            }}
          >
            {i === 0 ? "2 mm" : "4 mm"} 예제
          </button>
        ))}
      </div>
      <div className={s.panel}>
        <label className={s.file}>
          좌표 파일 불러오기
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {!data && (
          <Choice
            name="예제 좌표"
            options={{
              4: "굴절 생략",
              6: "굴절 보정 · 중앙 가정",
              8: "굴절 보정 · 깊이 사용",
              10: "계산에 넣은 위치",
            }}
            value={String(source)}
            onChange={(q) => take(+q)}
          />
        )}
        <Choice name="운동 종류" options={labels} value={mode} onChange={(q) => choose(q as Mode)} />
      </div>
      {!!error && (
        <p className={v.note} data-bad="true" role="alert">
          {error} 직전 자료를 계속 표시합니다.
        </p>
      )}
      <p className={v.caption}>
        {data
          ? "가져온 CSV를 사용합니다."
          : "영상에서 구한 위치와 원래 좌표를 바꿔 보세요. 점 사이는 0.05초입니다."}
      </p>
      <Analysis mode={mode} rows={data ?? demo} filename="measured-path.csv" />
    </div>
  );
}

export function Bias() {
  const [index, choose] = useState(0),
    [dx, left] = useState(0.5),
    [dy, up] = useState(0),
    [size, change] = useState(0),
    [angle, turn] = useState(0);
  const demo = pix[index],
    phi = (angle * Math.PI) / 180,
    k = 1 + size * 0.01;
  const samples = demo.values.map((r) => {
    const a = r[6] - dx,
      b = r[7] - dy;
    return {
      t: r[1],
      x: k * (Math.cos(phi) * a + Math.sin(phi) * b),
      y: k * (Math.cos(phi) * b - Math.sin(phi) * a),
    };
  });
  const out = velocity(samples, "orbit"),
    nominal = demo.checks[1].fit;
  return (
    <div className={v.lab}>
      <div className={s.control}>
        {["2 mm", "4 mm"].map((q, i) => (
          <button key={q} onClick={() => choose(i)} aria-pressed={i === index}>
            {q} 영상
          </button>
        ))}
        <button
          onClick={() => {
            left(0);
            up(0);
            change(0);
            turn(0);
          }}
        >
          오차 지우기
        </button>
      </div>
      <div className={v.pair}>
        <Range name="원점의 가로 오차" value={dx} onChange={left} min={-1} max={1} step={0.05} unit="mm" />
        <Range name="원점의 세로 오차" value={dy} onChange={up} min={-1} max={1} step={0.05} unit="mm" />
        <Range name="눈금 길이 오차" value={size} onChange={change} min={-10} max={10} step={0.5} unit="%" />
        <Range name="수평선 오차" value={angle} onChange={turn} min={-5} max={5} step={0.25} unit="°" />
      </div>
      <Metrics
        items={[
          ["보정 기준", f(nominal.u, 3), "mm/s"],
          ["오차 적용", f(out.u, 3), "mm/s"],
          ["추정 변화", f((out.u / nominal.u - 1) * 100), "%"],
          ["상대 잔차", f(out.misfit * 100), "%"],
        ]}
      />
      <p className={v.note} data-bad={Math.abs(out.u / nominal.u - 1) > 0.07}>
        {Math.abs(out.u / nominal.u - 1) > 0.07
          ? "속도 오차가 4 mm 시험에서 가정한 ±7%를 넘었습니다."
          : "속도 변화가 ±7% 이내입니다."}{" "}
        눈금의 길이만 바꾸면 속도가 바뀌어도 상대 잔차는 그대로입니다.
      </p>
    </div>
  );
}
