"use client";
import { useState } from "react";
import { Switch, cool, warm, f, Plot } from "../tilt/Chart";
import { Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { angles, budget, integrate, row, type Mode, type Wall } from "./budget";
import ui from "./rail.module.css";
import s from "../loupe/loupe.module.css";
const modes = { linear: "서서히 변함", round: "일찍 포화됨" };
const walls = { af: "Teflon AF", soda: "소다석회 유리" };
const col = (p: number) => "rgb(" + [117 + 138 * p, 227 - 63 * p, 213 - 116 * p].map(Math.round).join(",") + ")";
export function Trail() {
  const [wall, pick] = useState<Wall>("af"),
    [state, change] = useState("onset"),
    [pos, select] = useState(40);
  const [a, b] = angles[wall];
  const r = row(wall, state),
    old = row(wall, "level");
  const pt = ([s, x]: number[]) => [+(301 + x * 134).toFixed(2), +(149 - s * 134).toFixed(2)];
  const points = r.border.map(pt),
    [x, y] = points[pos];
  const h = r.border.map((p) => p[2]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>한쪽 접촉선을 펼쳐 보기</b>
        <span>내리막 →</span>
      </div>
      <Switch value={wall} change={pick} name="관의 표면" options={walls} />
      <Switch
        value={state}
        change={change}
        name="접촉 각도를 정하는 방법"
        options={{ level: "수평", onset: "첫 이탈", ...modes }}
      />
      <svg
        className={ui.diagram}
        role="img"
        aria-label="관 표면에 찍힌 테두리의 160곳을 접촉각으로 표시"
        viewBox="0 0 600 300"
      >
        <path d="M301 22V272 M20 149H579" stroke="#344955" strokeDasharray="4 4" />
        <polygon
          points={old.border.map(pt).join(" ")}
          stroke="#99abba"
          fill="none"
          strokeDasharray="4 6"
          strokeWidth="1.7"
        />
        <polygon points={points.join(" ")} fill="#a3d5ff13" />
        {points.map(([u, v], i) => (
          <circle key={i} cx={u} cy={v} r="4.1" fill={col((h[i] - b) / (a - b))} />
        ))}
        <circle cx={x} cy={y} r={9} stroke="white" strokeWidth="2" fill="none" />
        <text x="18" y="29">
          뒤 · 후퇴
        </text>
        <text x="582" y="29" textAnchor="end">
          앞 · 전진
        </text>
        <text x="18" y="279">
          점선은 수평일 때
        </text>
        <path d="M440 268v7h134v-7" stroke="#bbb" fill="none" />
        <text x="507" y="261" textAnchor="middle">
          1 mm
        </text>
      </svg>
      <div className={ui.legend}>
        <span>
          <i style={{ color: cool }} />
          후퇴각 {b}°
        </span>
        <span>
          <i style={{ color: warm }} />
          전진각 {a}°
        </span>
        <span>선택한 점 {f(h[pos], 2)}°</span>
      </div>
      <Range
        name="접촉선을 따라 한 바퀴"
        min={0}
        max={159}
        value={pos}
        onChange={select}
        format={(n) => n + 1 + " / 160"}
      />
      <Plot
        title="점의 순서에 따른 접촉각"
        unit="°"
        lines={[
          ["현재", warm, h],
          ["수평", cool, old.border.map((p) => p[2])],
        ]}
        index={pos}
        domain={["바깥 옆면", "다시 옆면"]}
        range={[b, a]}
      />
      <Metrics
        items={[
          ["기울기", f(r.tilt, 3), "°"],
          ["테두리의 힘", f(r.lineY, 4), "mN"],
          ["두 띠의 폭", f(r.swept, 3), "mm"],
        ]}
      />
      <p className={s.note}>
        최솟값 {f(r.low, 3)}°, 최댓값 {f(r.high, 3)}°입니다. 점 사이의 꼭짓점도 추정합니다. 160점을 직선으로 이으면 길이
        방향 힘은 {f(integrate(r.border), 5)} mN, 곡선으로 풀면 {f(r.lineY, 5)} mN입니다. 음수는 위쪽 경사로 당기는
        힘입니다.
      </p>
      <p className={s.note}>
        {state === "onset"
          ? "테두리가 수평일 때와 겹쳐도 방울의 무게중심은 내리막으로 " +
            f(r.comy, 3) +
            " mm 움직였습니다. 앞이 먼저 전진각에 닿습니다."
          : state === "level"
            ? "수평에서는 둘레의 모든 점에 같은 각도를 두어 양쪽 힘이 상쇄됩니다."
            : "여기서는 무게중심을 원점에 맞췄습니다. 남은 점선과의 차이가 늘어난 쪽을 보여 줍니다."}
      </p>
    </div>
  );
}
export function Charge() {
  const [mode, setMode] = useState<Mode>("round"),
    [u, angle] = useState(5),
    [l, length] = useState(60);
  const [sg, metal] = useState(5),
    [ratio, alter] = useState(50),
    [sep, lose] = useState(70),
    [cap, box] = useState(20);
  const a = budget("af", mode, u, l, (sg * ratio) / 100, sep / 100, cap),
    b = budget("soda", mode, u, l, sg, sep / 100, cap);
  const d = [a, b];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>같은 무게로 새 길을 한 번 지날 때</b>
        <span>0.22 g</span>
      </div>
      <Switch value={mode} change={setMode} options={modes} name="힘 비교에 쓸 분포" />
      <div className={s.two}>
        <Range name="경사" min={0} max={18} step={0.1} value={u} onChange={angle} unit="°" />
        <Range name="길이" min={1} max={60} value={l} onChange={length} unit="mm" />
        <Range name="유리의 대전 밀도 가정" min={0} max={50} step={0.5} value={sg} onChange={metal} unit="µC/m²" />
        <Range name="유리 대비 AF 대전 밀도" min={0} max={200} value={ratio} onChange={alter} unit="%" />
        <Range name="순전하가 남는 비율" min={0} max={100} value={sep} onChange={lose} unit="%" />
        <Range name="가상 축전기 용량" min={1} max={100} value={cap} onChange={box} unit="pF" />
      </div>
      <Metrics
        items={[
          ["같은 일당 전하의 경계", f((100 * a.per) / b.per, 1), "%"],
          ["같은 거리당 전하의 경계", f((100 * b.fresh) / a.fresh, 1), "%"],
          ["중력이 하는 일", f(a.gravity), "µJ"],
        ]}
      />
      <p className={s.note}>
        남는 비율은 두 표면에서 같다고 둡니다. 유리에서 순전하가 생긴다면 AF가 유리의 {f((100 * a.per) / b.per, 1)}
        %만큼만 대전되어도 걸림을 이기는 일당 남기는 양은 같습니다. 같은 길이에서 남기는 총량까지 같으려면{" "}
        {f((100 * b.fresh) / a.fresh, 1)}%가 필요합니다.
      </p>
      <Grid
        heads={["전 구간을 지나는 데 필요한 양", "AF", "유리"]}
        rows={[
          ["새로 닿는 면적 mm²", ...d.map((z) => f(z.fresh))],
          ["걸림에 쓴 일 µJ", ...d.map((z) => f(z.work, 3))],
          ["순전하 가정 pC", ...d.map((z) => f(z.charge, 1))],
          ["전하 / 걸림에 쓴 일 pC/µJ", ...d.map((z) => f(z.workRatio, 1))],
          ["축전기에 필요한 일 µJ", ...d.map((z) => (z.cost > 0 && z.cost < 0.0005 ? "<0.0005" : f(z.cost, 4)))],
          ["두 항만 채우는 경사", ...d.map((z) => (Number.isFinite(z.minTilt) ? f(z.minTilt, 2) + "°" : "불가능"))],
          ["잔여 에너지 µJ", ...d.map((z) => f(z.rest, 3))],
        ]}
      />
      <div className={ui.ratio}>
        {d.map((z, i) => (
          <div key={i}>
            <strong>
              {i === 0 ? "AF" : "유리"} · {z.rest < 0 ? "중력만으로 부족" : "두 항은 충족"}
            </strong>
            <div className={ui.scale}>
              {[z.work, z.cost, Math.max(0, z.rest)].map((n, j) => (
                <span
                  key={j}
                  style={{
                    width: (100 * n) / Math.max(a.gravity, a.cost + a.work, b.cost + b.work) + "%",
                    background: [warm, "#b09af5", cool][j],
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={ui.legend}>
        <span>
          <i style={{ color: warm }} />
          걸림
        </span>
        <span>
          <i style={{ color: "#b09af5" }} />
          전하 분리
        </span>
        <span>
          <i style={{ color: cool }} />
          남는 일
        </span>
      </div>
      <p className={s.note}>
        두 항을 충족해도 마찰, 산화막 변형, 유동 손실을 더 내야 합니다. 부족한 조건에서 같은 순전하를 요구하면 손으로
        일을 더 해 줘야 합니다. 이 검사는 운동이 가능한 조건을 좁힙니다.
      </p>
    </div>
  );
}
