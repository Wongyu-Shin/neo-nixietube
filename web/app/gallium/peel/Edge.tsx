"use client";
import { useState } from "react";
import data from "./evidence.json";
import { Grid } from "../../lab/ui";
import { Plot, f, cool, warm, purple, Switch } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";

export function Markers() {
  const [film, setFilm] = useState<"4" | "5">("5"),
    [pos, set] = useState(79);
  const a = data.marks[Number(film) - 4],
    seq = a.frames;
  const r = seq[pos],
    front = (x: typeof r) => x.front - seq[0].front - x.glass;
  const x0 = 135,
    x1 = x0 + front(r) * 1.65,
    x2 = 164 + (r.film - r.glass) * 1.65;
  return (
    <div className={s.lab + " " + c.labcontrol} data-testid="peel-marks">
      <Switch
        name="현미경의 접촉각"
        value={film}
        change={(v) => {
          setFilm(v);
          set(data.marks[Number(v) - 4].frames.length - 1);
        }}
        options={{ "4": "④ 30°에서 파단", "5": "⑤ 50°에서 분리" }}
      />
      <svg
        viewBox="0 0 590 235"
        className={c.figure}
        role="img"
        aria-label="처음 경계와 지금 경계, 유리와 막 쪽 무늬의 이동량"
      >
        <rect x={16} y={47} width={x1 - 16} height={132} rx={4} fill="#606d7b" />
        <rect x={x1} y={47} width={574 - x1} height={132} fill="#18222f" />
        <rect x={x0} width={Math.max(0, x1 - x0)} y={47} height={132} fill={cool} opacity=".21" />
        <path stroke={cool} strokeWidth={3} d={"M" + x1 + " 40V186"} />
        <path stroke="#e2e9ea" strokeDasharray="5 4" d={"M" + x0 + " 39V188"} />
        <text x={20} y={27}>
          처음 경계
        </text>
        <text x={572} y={27} textAnchor="end">
          경계 +{f(front(r), 1)} px
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <circle cx={58} cy={70 + i * 22} r="4" fill={purple} />
            <circle cx={164} cy={70 + i * 22} r="4" fill="none" stroke="#b9c6db" />
            <line x1={164} x2={x2} y1={70 + i * 22} y2={70 + i * 22} stroke={warm} opacity=".46" />
            <circle cx={x2} cy={70 + i * 22} r="4" fill={warm} />
          </g>
        ))}
        <text x={16} y={217}>
          유리 표식
        </text>
        <text x={574} y={217} textAnchor="end">
          막 쪽 표식 {f(r.film - r.glass, 1)} px
        </text>
      </svg>
      <label>
        영상 {film} · {r.i}번 · {f(r.t, 2)}초
        <input
          type="range"
          min={0}
          max={seq.length - 1}
          value={pos}
          onChange={(e) => set(+e.target.value)}
          aria-label="현미경 시점"
        />
      </label>
      <div className={s.note}>
        점들은 다섯 위치에서 읽은 대표 이동량을 나란히 그린 기호입니다. 현재 막 쪽 {r.nFilm}개, 유리 쪽{" "}
        {r.nGlass}개가 상관계수 0.85 이상입니다. 흰 점선은 처음 경계입니다.
      </div>
      <Plot
        title="유리 쪽 이동을 뺀 수평 변위"
        x={seq.map((v) => v.t)}
        index={pos}
        unit="픽셀"
        digits={0}
        domain={["시작", f(seq[seq.length - 1].t, 1) + "초"]}
        lines={[
          ["접촉선", cool, seq.map(front)],
          ["막 쪽 무늬", warm, seq.map((v) => v.film - v.glass)],
          ["유리 쪽 무늬", purple, seq.map((v) => v.glass)],
        ]}
      />
      <div className={d.result}>
        <strong>표시 눈금상 {f(front(r) / 178, 3)} mm 이동</strong>유리 배경의 움직임을 빼고 1 mm 눈금의
        길이인 178픽셀로 나눴습니다. 전체 구간의 판독 조건을 바꾸면 {f(a.tests[0], 1)}~{f(a.tests[4], 1)}
        픽셀입니다.
      </div>
    </div>
  );
}

export function Projection() {
  const [angle, set] = useState(34);
  const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
  const dl = 93 / 178 / cos(angle),
    ds = (201.5 - 93) / 178 / cos(50 - angle);
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <label>
        화면의 가로축이 유리와 이루는 각 β · {angle}°
        <input
          type="range"
          aria-label="투영 각도"
          min="0"
          max="60"
          value={angle}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <div className={c.actions}>
        <button onClick={() => set(0)}>유리와 평행</button>
        <button onClick={() => set(34)}>34°</button>
        <button onClick={() => set(50)}>막과 평행</button>
      </div>
      <div className={c.metrics}>
        <div>
          <span>유리가 드러난 길이 b</span>
          <b>{f(dl, 3)} mm</b>
        </div>
        <div>
          <span>막 방향 길이 ℓ</span>
          <b>{f(ds, 3)} mm</b>
        </div>
        <div>
          <span>두 길이의 비 ℓ/b</span>
          <b>{f(ds / dl, 2)}배</b>
        </div>
      </div>
      <div className={s.note}>
        ⑤의 끝에 찍힌 두 이동량을 고정했습니다.{" "}
        {ds > dl ? "막 방향으로 더 길게 보입니다." : "막 방향으로 더 짧게 보입니다."} 이는 단순한 투영
        가정에서 필요한 길이입니다.
      </div>
    </div>
  );
}

export function TipTracks() {
  const seq = data.belt.rows;
  const [k, set] = useState(155),
    row = seq[k];
  const get = (i: number) => seq.map((q) => (seq[0].y[i] - q.y[i]) / 73);
  const dt = row.t - seq[0].t;
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <div className={s.head}>
        <b>폴리이미드 필름 위 은빛 세 줄</b>
        <span>⑥ · {row.i}번</span>
      </div>
      <Plot
        x={seq.map((r) => r.t)}
        index={k}
        title="줄 끝의 세로 이동량"
        unit="mm"
        domain={["120번", "290번"]}
        lines={[
          ["왼쪽", cool, get(0)],
          ["가운데", warm, get(1)],
          ["오른쪽", purple, get(2)],
        ]}
      />
      <label>
        120번부터 {f(dt, 1)}초 경과
        <input
          type="range"
          aria-label="벨트 시점"
          min={0}
          max={seq.length - 1}
          value={k}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <Grid
        heads={["그림 속 위치", "왼쪽", "가운데", "오른쪽"]}
        rows={[
          ["이동 거리 mm", ...[0, 1, 2].map((j) => f(get(j)[k]))],
          ["평균 속도 mm/s", ...[0, 1, 2].map((j) => (dt === 0 ? "—" : f(get(j)[k] / dt, 3)))],
        ]}
      />
    </div>
  );
}
