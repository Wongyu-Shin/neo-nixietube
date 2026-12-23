"use client";
import { useState } from "react";
import { Cut } from "./SectionView";
import { Switch, cool, warm, f } from "../tilt/Chart";
import { Metrics, Range } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import ui from "./rail.module.css";
import data from "./level.json";
const keys = { af: "Teflon AF", soda: "소다석회 유리" };
export function Footprint() {
  const [i, select] = useState(3),
    [mass, choose] = useState(1),
    [material, pick] = useState("af"),
    [run, move] = useState(3);
  const amounts = [0.16, 0.22, 0.3],
    pitches = [2.5, 2.7, 2.8, 3, 3.2, 3.4];
  const D = data.levels.find((r) => r.dose === amounts[mass] && r.material === material && r.pitch === pitches[i])!;
  const flat = data.floor.find((r) => r.mass === D.dose && r.surface === material)!;
  const area = D.swept * run;
  const P = D.shape.border;
  const plot = (x: number, y: number) => [x * 57 + 171, 90 + y * 57];
  const stamp = P.map(([a, b]) => plot(b, a));
  const y0 = Math.min(...stamp.map((p) => p[1])),
    y1 = Math.max(...stamp.map((p) => p[1]));
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 관을 정면에서 본 단면</b>
        <span>외경 2 mm</span>
      </div>
      <Switch name="레일에 가정한 표면" value={material} change={pick} options={keys} />
      <div className={s.two}>
        <Range
          name="합금의 질량"
          min={0}
          max={2}
          value={mass}
          format={(i) => amounts[i].toFixed(2)}
          unit="g"
          onChange={choose}
        />
        <Range
          name="두 관의 중심 간격"
          min={0}
          max={5}
          value={i}
          format={(i) => pitches[i].toFixed(2)}
          unit="mm"
          onChange={select}
        />
      </div>
      <Cut data={D} />
      <div className={ui.legend}>
        <span>
          <i style={{ color: warm }} />
          젖은 표면
        </span>
        <span>
          <i style={{ color: cool }} />
          무게중심
        </span>
      </div>
      <p className={s.note}>
        {D.bottom < 0
          ? "방울 아래가 두 관의 중심선보다 내려왔습니다. 이 상태에서도 위로 받치는 힘이 무게와 맞을 수 있습니다."
          : "아랫면은 두 관의 중심선보다 위에 있습니다."}{" "}
        지지하는 압력 {f(D.pressureZ, 3)} mN에 접촉선의 힘 {f(D.lineZ, 3)} mN을 더하면 {f(D.dose * 9.80665, 3)}{" "}
        mN입니다.
      </p>
      <Metrics
        items={[
          ["자유 표면", f(D.free), "mm²"],
          ["두 관과 닿은 면적", f(D.solid), "mm²"],
          ["맨 아래 여유", f(D.bottom + 3.25), "mm"],
        ]}
      />
      <h3>한 가닥을 펼쳐 놓고 옆으로 옮깁니다</h3>
      <Range name="방울을 옮긴 거리" min={0} max={5} step={0.1} value={run} unit="mm" onChange={move} />
      <svg className={ui.diagram} viewBox="0 0 624 202" role="img" aria-label="한 가닥을 펼친 접촉면과 새로 쓸고 간 띠">
        <path d="M21 90H581" stroke="#6a869b" strokeDasharray="2 5" />
        <polygon points={stamp.join(" ")} fill="#49647a" stroke="#a9c3d1" strokeDasharray="4 4" />
        <rect x={171} y={y0} width={run * 57} height={y1 - y0} fill={cool} fillOpacity=".35" />
        <polygon
          points={stamp.join(" ")}
          transform={"translate(" + run * 57 + " 0)"}
          fill={warm}
          fillOpacity=".52"
          stroke={warm}
          strokeWidth="2"
        />
        <path d={"M572 " + y0 + "h14 M579 " + y0 + "V" + y1 + " M572 " + y1 + "h14"} stroke="#e0eee4" fill="none" />
        <text x="22" y="184">
          시작
        </text>
        <text x="312" y="184" textAnchor="middle">
          이동 {run.toFixed(1)} mm →
        </text>
        <text x="608" y="184" textAnchor="end">
          폭 {f(D.swept / 2, 3)}
        </text>
      </svg>
      <p className={s.note}>
        파랑은 처음 접촉한 자리, 주황은 마지막 자리입니다. 가운데 직사각형은 새로 만난 면적과 같은 넓이입니다. 실제로
        새로 젖은 띠의 양 끝은 곡선입니다. 두 관은 대칭입니다.
      </p>
      <Metrics
        items={[
          ["두 띠의 총폭", f(D.swept, 3), "mm"],
          ["두 띠의 새 면적", f(area), "mm²"],
          ["평판의 새 면적", f(flat.width * run), "mm²"],
        ]}
      />
      <p className={s.note}>
        같은 재료를 평평하게 두었을 때의 접촉 지름은 {f(flat.width, 3)} mm입니다. 두 관으로 바꾸면 정지 면적은{" "}
        {f((D.solid / flat.area - 1) * 100, 1)}%, 같은 거리에서 새로 닿는 면적은{" "}
        {f((D.swept / flat.width - 1) * 100, 1)}% 변합니다. 처음 지나가는 길에서 형상과 접촉 폭을 유지한 경우입니다.
      </p>
    </div>
  );
}
