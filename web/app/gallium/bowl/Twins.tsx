"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple, pale } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import info from "./twin.json";

const open = info.examples[0];
const time = open.theta.map((_, i) => i);
const picks = { "0.01": "1%", "0.1": "10%", "0.5": "50%", "1": "100%" };
const zero = { "0": "0%", "0.1": "10%", "1": "100%" };
const thresholds = [0.1, 1, 10];
export function Twin() {
  const [c, choose] = useState("on"),
    [portion, configure] = useState("0.1"),
    [pf, farads] = useState(1),
    [t, focus] = useState(36);
  const closed = c === "on";
  const q = info.examples.find((z) => z.eta === Number(portion) && z.closed === closed)!;
  const v = q.voltage.map((x) => x / Math.sqrt(pf)),
    charge = v.map((z) => z * pf);
  const loss = q.energy.map((x) => x[t]);
  const draw = (q.theta[t] * Math.PI) / 180,
    ref = (open.theta[t] * Math.PI) / 180;
  const geometry = (r: number) => [141 + 117 * Math.sin(r), 40 + 117 * Math.cos(r)];
  const [x, y] = geometry(draw),
    [x0, y0] = geometry(ref);
  const on = closed && t >= 24;
  return (
    <div className={s.lab} data-bowl="spring">
      <Switch<string>
        name="외부 저항"
        value={c}
        options={{ off: "그대로 놓기", on: "24 ms에 연결" }}
        change={(v) => {
          choose(v);
          if (![0.1, 1].includes(Number(portion))) configure("0.1");
        }}
      />
      <Switch<string>
        name="복원 강성 중 전기로 둔 비율"
        value={portion}
        options={(closed ? picks : zero) as Record<string, string>}
        change={configure}
      />
      <Switch<string>
        name="전극과 배선의 전체 용량"
        options={Object.fromEntries(thresholds.map((v) => [String(v), v + " pF"]))}
        value={String(pf)}
        change={(j) => farads(Number(j))}
      />
      <div className={b.aim}>
        <svg
          viewBox="0 0 282 211"
          className={b.diagram}
          role="img"
          aria-label="기준 궤적에 겹쳐 그린 방울의 위치"
        >
          <path d="M12 89A138 138 0 0 0 270 89" fill="none" stroke="#365567" strokeWidth="5" />
          <path d="M141 40V181 M141 40L128.4 164" stroke="#87a5b4" strokeDasharray="3 5" />
          <path d={`M141 40L${x0} ${y0}`} stroke={purple} strokeWidth="1.2" />
          <path d={`M141 40L${x} ${y}`} stroke={warm} strokeWidth="2.4" />
          <circle cx="141" cy="40" r="4" fill={pale} />
          <circle cx={x} cy={y} r="19" fill="#995332" stroke={warm} strokeWidth="2.5" />
          <circle cx={x0} cy={y0} r="22" fill="none" stroke={purple} strokeDasharray="4 3" strokeWidth="2" />
          <text x="14" y="21">
            위치 · 각도만 반영
          </text>
          <text x="141" y="199" textAnchor="middle" data-bold="">
            {f(q.theta[t], 2)}°
          </text>
        </svg>
        <svg
          viewBox="0 0 282 211"
          className={b.diagram}
          role="img"
          aria-label="움직임과 힘을 전기 신호에 연결한 등가 회로"
        >
          <text x={13} y={21}>
            전극 양단 · {f(v[t], 1)} V
          </text>
          <g fill="none" stroke="#92abba" strokeWidth={2}>
            <path d="M35 82V54H229V68 M35 124V159H229V136 M99 54V98 M83 98H115 M83 106H115 M99 106V159 M162 54V83 H155V125H169V83H162 M162 125V159 M229 99V106H222V136H236V106H229" />
            <circle cx={35} cy={103} r={21} />
            <path d="M35 115V91L31 96M35 91L39 96" />
            <path d={on ? "M229 99V68" : "M229 99L211 68"} stroke={on ? warm : "#92abba"} strokeWidth="3" />
          </g>
          <g textAnchor="middle">
            <text x={35} y={145} data-small="">
              유도
            </text>
            <text x={99} y={145} data-small="">
              축전
            </text>
            <text x={162} y={145} data-small="">
              내부 손실
            </text>
            <text x={229} y={183} data-small="">
              외부 저항
            </text>
            <text x={74} y={185} data-bold="">
              {on ? "연결됨" : "열림"}
            </text>
          </g>
        </svg>
      </div>
      <Range name="첫 번째 꼭대기 이후" min={0} max={112} value={t} unit="ms" onChange={focus} />
      <Metrics
        items={[
          ["기준과의 위치 차이", f(q.px[t], 3), "px"],
          ["축전기에 남은 전하", f(charge[t], 2), "pC"],
          ["가정한 결합 Γ", f(q.scale.pCmm * Math.sqrt(pf), 2), "pC/mm"],
        ]}
      />
      <p className={s.note}>
        모든 전압은 모형이 요구하는 값입니다. 전체 용량을 바꿀 때도 선택한 복원 강성과 전압이 줄어드는 시간을
        유지하도록 결합과 저항을 함께 바꿉니다. 외부 저항은 {f((info.tau * 1000) / pf, 1)} MΩ에 해당합니다.
      </p>
      <Plot
        title="정지 기준을 더한 방울 각도 · 꼭대기 이후(ms)"
        x={time}
        unit="°"
        lines={[
          ["전기 성분 0%", purple, open.theta],
          ["선택한 가정", warm, q.theta],
        ]}
        index={t}
        digits={2}
        band={closed ? [24, 112] : undefined}
      />
      <Plot
        title="회로에 들어온 전압 · 꼭대기 이후(ms)"
        x={time}
        unit="V"
        lines={[["단자 전압", cool, v]]}
        index={t}
        digits={2}
        band={closed ? [24, 112] : undefined}
      />
      <Plot
        title="시작 에너지가 어디로 갔을까 · 시간(ms)"
        x={time}
        unit="nJ"
        lines={[
          ["남은 에너지", pale, q.stored],
          ["기계 손실", warm, q.energy[0]],
          ["내부 전기 손실", cool, q.energy[1]],
          ["외부 저항", purple, q.energy[2]],
        ]}
        index={t}
        digits={2}
      />
      <p className={u.read}>
        이때 남은 {f(q.stored[t], 2)} nJ와 세 손실 {f(loss[0], 2)} · {f(loss[1], 2)} · {f(loss[2], 2)} nJ를
        합하면 <b>{f(q.stored[t] + loss.reduce((a, b) => a + b), 3)} nJ</b>입니다.{" "}
        {closed
          ? "저항에 에너지가 흘러도 내부 손실과 남는 양이 함께 바뀝니다."
          : "내부 손실의 배분만 달라집니다. 전압이 달라도 두 궤적은 겹칩니다."}
      </p>
    </div>
  );
}
export function Schedule() {
  const [portion, select] = useState("0.1"),
    [instant, set] = useState(24);
  const rows = info.test.filter((r) => r.eta === +portion);
  const row = rows.find((r) => r.at === instant)!;
  const norm = rows.map((r) => Math.hypot(...r.after));
  const strong = rows[norm.indexOf(Math.max(...norm))];
  const x = rows.map((q) => q.at);
  return (
    <div className={s.lab} data-bowl="delay">
      <Switch<string> name="가정한 전기 강성 비율" options={picks} value={portion} change={select} />
      <Range name="전기 연결 시각" value={instant} onChange={set} min={0} max={68} step={2} unit="ms" />
      <Plot
        title="연결 후 여섯 장의 차이 · 연결한 뒤(ms)"
        lines={[["위치 차이", cool, [0, ...row.after]]]}
        unit="px"
        x={[0, 2, 4, 6, 8, 10, 12]}
        markers
        digits={3}
      />
      <Metrics
        items={[
          ["12 ms 뒤", f(row.after[5], 3), "px"],
          ["112 ms까지 외부 손실", f(row.nJ, 2), "nJ"],
          ["여섯 장 차이가 큰 시각", strong.at, "ms"],
        ]}
      />
      <Plot
        title="먼저 연결해도 더 잘 보일까 · 연결 시각(ms)"
        x={x}
        unit="px"
        lines={[["여섯 차이의 제곱합 제곱근", warm, norm]]}
        index={rows.indexOf(row)}
        digits={2}
      />
      <p className={s.note}>
        ‘연결한 뒤’는 스위치가 바뀐 때를 0으로 둡니다. 아래쪽 그래프의 가로축은 방울의 첫 꼭대기가 0입니다.
        전체 112 ms에서 절댓값이 가장 큰 차이는 {f(row.when, 2)} ms의 {f(row.peak, 2)} px입니다.
      </p>
    </div>
  );
}
