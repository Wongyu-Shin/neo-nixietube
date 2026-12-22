"use client";
import { useId, useState } from "react";
import { Choice, Metrics, Motion, Range } from "../study/Controls";
import s from "../study/study.module.css";
import profiles from "./profiles.json";
import fusion from "./fusion.json";
import { cellFootprint, rail } from "./model";

export function Fusion() {
  return (
    <Motion
      title="갈륨계 방울 두 개가 이어진 뒤 표면이 안정되는 과정"
      kind="gallium"
      rate={20}
      count={fusion.frames.length}
    >
      {(n) => {
        const f = fusion.frames[n];
        return (
          <>
            <Metrics
              items={[
                ["가로 길이", f.length.toFixed(2), "mm"],
                ["가운데 폭", f.neck.toFixed(2), "mm"],
                ["높이", f.height.toFixed(2), "mm"],
                ["자유에너지", f.energy.toFixed(2), "µJ"],
              ]}
            />
            <p className={s.quiet}>
              계산 {f.step.toLocaleString("ko-KR")}회 · 부피 {f.volume.toFixed(3)} µL · 두 방울은 첫 단계부터
              연결되어 있습니다.
            </p>
          </>
        );
      }}
    </Motion>
  );
}
export function Shape() {
  const [surface, set] = useState("soda"),
    [mass, pick] = useState(1),
    [angle, tilt] = useState(10),
    [k, adjust] = useState(1);
  const d = profiles.shapes[(surface === "soda" ? 0 : 3) + mass];
  const id = useId();
  const active = 9.80665 * d.mass * Math.sin((angle * Math.PI) / 180);
  const held = k * d.pin;
  const deg = held < 9.80665 * d.mass ? (Math.asin(held / (9.80665 * d.mass)) * 180) / Math.PI : Infinity;
  const f = cellFootprint(d.points, 318, 244, 44);
  const reach = 22 * d.width;
  return (
    <div className={s.plot}>
      <h3>바닥을 바꾸면 방울이 얼마나 둥글어질까</h3>
      <div className={s.panes}>
        <Choice
          name="접촉각의 출처"
          value={surface}
          onChange={set}
          options={{ soda: "소다석회 유리", af: "Teflon AF" }}
        />
        <Choice
          name="질량"
          value={String(mass)}
          onChange={(v) => pick(+v)}
          options={{ 0: "0.25 g", 1: "0.50 g", 2: "1.00 g" }}
        />
      </div>
      <div className={s.plate}>
        <svg viewBox="0 0 636 320" role="img" aria-label="축대칭 방울 단면과 바닥 접촉 길이">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2=".25" y2="1">
              <stop stopColor="#9eacbf" />
              <stop offset=".18" stopColor="#435363" />
              <stop offset=".3" stopColor="#d8ecf5" />
              <stop offset=".4" stopColor="#567184" />
              <stop offset=".66" stopColor="#253441" />
              <stop offset="1" stopColor="#0c1017" />
            </linearGradient>
          </defs>
          <rect y="244" width="636" height="76" fill="#101821" />
          {surface === "af" && <path d="M0 242H636" stroke="#84cfe8" strokeWidth={4} />}
          {Array.from({ length: 6 }, (_, n) => (
            <g key={n}>
              <text x={25} y={250 - n * 44} fontSize="16">
                {n}
              </text>
              <path d={"M52 " + (244 - n * 44) + "H613"} stroke="#41505c" strokeDasharray={n ? "3 5" : ""} />
            </g>
          ))}
          <text x="58" y="30" fontSize="15">
            mm
          </text>
          <path d={f} stroke="#d9e9f3" strokeWidth={1.3} fill={"url(#" + id + ")"} />
          <path d="M318 30V245" stroke="#eee7" strokeDasharray="4 6" />
          <path d={"M" + (318 - reach) + " 245h" + 2 * reach} stroke="#ff9559" strokeWidth={5} />
          <path d={"M" + (318 - reach) + " 258v14m0 -7h" + 2 * reach + "m0 -7v14"} stroke="#ff9559" />
          <text x="318" y="299" textAnchor="middle" fontSize={20} data-emphasis>
            접촉 폭 {d.width.toFixed(2)} mm
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["접촉 면적", d.area.toFixed(2), "mm²"],
          ["가장 넓은 지름", d.diameter.toFixed(2), "mm"],
          ["높이", d.height.toFixed(2), "mm"],
          ["부피", d.volume.toFixed(2), "µL"],
        ]}
      />
      <div className={s.panes} style={{ marginTop: 19 }}>
        <Range name="경사" min={0} max={30} step={0.5} value={angle} onChange={tilt} unit="°" />
        <Range name="형상계수 k" min={0.5} max={2} step={0.1} value={k} onChange={adjust} />
      </div>
      <div className={s.status}>
        움직임을 시작할 것으로 계산한 각도는 {deg.toFixed(1)}°입니다. 아래로 당기는 힘 {active.toFixed(2)}{" "}
        mN이 붙잡는 힘 {held.toFixed(2)} mN{active > held ? "보다 커졌습니다." : "을 넘지 못했습니다."}
      </div>
      <p className={s.quiet}>
        수평 상태의 단면입니다. 경사 슬라이더는 힘만 비교합니다. 전진각 {d.adv}°, 후퇴각 {d.rec}°의 중간값{" "}
        {d.theta.toFixed(2)}°를 대표각으로 정했습니다. 산화막이 발달하면 이 계산을 벗어납니다.
      </p>
    </div>
  );
}
export function Ridges() {
  const [w, set] = useState(120),
    [land, pick] = useState(180),
    [angle, choose] = useState(125),
    [v, speed] = useState(100);
  const d = profiles.shapes[1];
  const a = rail(w, land, angle, d.height, v, d.apexRadius);
  const length = w + land;
  const g = (120 * w) / length,
    flat = 120 - g;
  const sag = a.sag === null ? 60 : Math.min(60, (a.sag * 120) / length);
  const path =
    "M0 85" +
    Array.from({ length: 5 }, () => "h" + flat + " q" + g / 2 + " " + sag * 2 + " " + g + " 0").join(" ");
  return (
    <div className={s.plot}>
      <h3>금속 자국이 길게 이어지지 않도록</h3>
      <div className={s.plate}>
        <svg viewBox="0 0 600 210" role="img" aria-label="평행한 받침과 그 사이로 조금 처지는 금속의 표면">
          <path d={path + "L600 0H0Z"} fill="#4f626d" stroke="#cbdde8" strokeWidth="2" />
          <text x="300" y={43} textAnchor="middle" fontSize="18">
            액체 금속 · 이동 방향 →
          </text>
          <path d="M0 161H600V210H0Z" fill="#212e39" />
          {Array.from({ length: 5 }, (_, i) => (
            <g key={i}>
              <rect x={120 * i} y={85} width={flat} height="77" fill="#293b47" />
              <rect x={120 * i} y={85} width={flat} height="6" fill="#ff975f" />
            </g>
          ))}
          <text x="300" y={192} textAnchor="middle" fontSize="18">
            주황 부분에서만 접촉한다고 가정
          </text>
        </svg>
      </div>
      <div className={s.panes}>
        <Range name="홈 폭" min={40} max={800} step={10} value={w} onChange={set} unit="µm" />
        <Range name="받침 폭" min={40} max={800} step={10} value={land} onChange={pick} unit="µm" />
        <Range name="가정한 전진각" min={80} max={160} value={angle} onChange={choose} unit="°" />
        <Range name="속도" min={0} max={500} step={10} value={v} onChange={speed} unit="mm/s" />
      </div>
      <Metrics
        items={[
          ["접촉 비율", (100 * a.fraction).toFixed(0), "%"],
          ["홈 진입압", a.entry.toFixed(0), "Pa"],
          ["하중 환산압", a.p.toFixed(0), "Pa"],
          ["필요 대전 밀도", (1 / a.fraction).toFixed(2), "배"],
        ]}
      />
      <p className={a.entry > a.p ? s.status : s.warn}>
        {a.entry > a.p
          ? "이상적인 틈은 침투압에 여유가 있습니다."
          : "이 가정에서는 홈에 금속이 들어갈 수 있습니다."}{" "}
        폭이 {w} µm일 때 원호가 아래로 처지는 길이는{" "}
        {a.sag === null ? "계산 범위를 벗어납니다." : a.sag.toFixed(1) + " µm입니다."} 4 mm에 주기가{" "}
        {(4000 / length).toFixed(1)}개 들어갑니다.
      </p>
      <p className={s.quiet}>
        이상적인 긴 홈의 단면 계산입니다. 홈의 깊이와 가장자리 모양, 산화막, 실제 충돌과 전기장의 미세 분포는
        따로 검증합니다. 같은 면적 평균 전하를 만들려면 닿은 곳의 대전 밀도가 접촉 비율의 역수만큼 필요합니다.
      </p>
    </div>
  );
}
