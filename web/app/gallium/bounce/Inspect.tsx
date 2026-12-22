"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";

import { Trace, short, f, inks } from "../charts";
import u from "./bounce.module.css";
import {
  area,
  basic,
  choices,
  coefficient,
  coupled,
  g,
  mass,
  path,
  verify,
  recorded,
  satellite,
  transfer,
  type Settings,
} from "./model";

export function Height() {
  const [i, pick] = useState(path.indexOf(recorded(2)));
  const [q, charge] = useState(1);
  const [net, step] = useState(0.25);
  const r = path[i],
    z = (d: number) => 350 - d * 8,
    dx = (p: number) => 145 + 128 * p;
  return (
    <div className={s.plot}>
      <div className={u.pair}>
        <svg
          viewBox="0 0 299 397"
          role="img"
          className={u.sketch}
          aria-label="왼쪽은 안쪽 반지름 4 mm 유리관과 감지 전극, 오른쪽은 방울 중심 높이별 옆면 전극의 감도"
        >
          <rect
            x="17"
            y="22"
            width="128"
            height="360"
            fill="#121922"
            stroke="#53677d"
            strokeDasharray="3 3"
          />
          <rect x="41" y={z(38)} width="80" height="312" fill="#79cced28" stroke="#81deed" />
          <rect x="49" y={z(37)} width="64" height="296" fill="#111920" stroke="#62818c" />
          {[40, 122].map((x) => (
            <g key={x}>
              {[
                [4, 7.7],
                [8, 13.7],
                [14, 23.7],
              ].map(([a, b]) => (
                <path key={a} d={`M${x} ${z(a)} V ${z(b)}`} stroke="#f6b973" strokeWidth="5" />
              ))}
              <path d={`M${x} ${z(24)} V${z(37)}`} stroke="#8497a9" strokeWidth="4" />
            </g>
          ))}
          <path d="M43 359h21 m2 0h30 m2 0h21" stroke="#d5a163" strokeWidth="3" />
          {[2, 14, 32].map((v) => (
            <g key={v}>
              <path d={`M 17 ${z(v)}H277`} stroke="#606b7d" strokeDasharray="2 4" />
              <text x="20" y={z(v) - 5}>
                {v}
              </text>
            </g>
          ))}
          <text x="81" y="15" textAnchor="middle" className={u.body}>
            높이 · mm
          </text>
          <text x="215" y="15" textAnchor="middle" className={u.body}>
            옆면 감도 S
          </text>
          <path d="M145 54V350H273V54" fill="none" stroke="#334355" />
          <text x="145" y="372">
            0
          </text>
          <text x="273" y="372" textAnchor="end">
            100%
          </text>
          <polyline
            points={path.map((t) => dx(t.sleeve) + "," + z(t.d)).join(" ")}
            stroke={inks[1]}
            strokeWidth="2.7"
            fill="none"
          />
          <path d={`M81 ${z(r.d)}H${dx(r.sleeve)}`} stroke={inks[0]} strokeWidth="1.4" />
          <circle cx="81" cy={z(r.d)} r={0.98 * 8} fill="#e7efef" stroke="#a1b6c8" />
          <circle cx={dx(r.sleeve)} cy={z(r.d)} r="4.8" fill={inks[0]} />
        </svg>
        <div className={u.readers}>
          <Range
            name="방울 중심 높이"
            value={i}
            min={0}
            max={path.length - 1}
            format={() => f(r.d, 3)}
            unit="mm"
            onChange={pick}
          />
          <div className={u.actions}>
            {[32, 14, 1.5, 2, 2.5].map((v) => (
              <button key={v} onClick={() => pick(path.indexOf(recorded(v)))} aria-pressed={v === r.d}>
                {v} mm
              </button>
            ))}
          </div>
          <Range name="들어오는 전하" value={q} min={-10} max={10} step={0.1} unit="pC" onChange={charge} />
          <Range name="방울이 얻은 전하" value={net} min={-2} max={2} step={0.05} unit="pC" onChange={step} />
          <p>
            옆면 전극에서 방울 전하의 <b>{f(100 * r.sleeve)}%</b>가 반대 부호로 보입니다. 균일한 유리 자국의
            감도는 <b>{f(100 * (r.sleeve - r.gain))}%</b>입니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["전극의 충돌 전 전하", f(-q * r.sleeve, 4), "pC"],
          ["같은 위치에서 충돌 후", f(-q * r.sleeve - net * r.gain, 4), "pC"],
          ["부호를 뒤집은 차이", f(net * r.gain, 4), "pC"],
        ]}
      />
      <p className="hint">
        높이를 직접 바꿔 위쪽의 감도와 비교할 수 있습니다. 금속과 유리가 같은 양을 반대 부호로 나눠 가졌고
        이전 자국이 없을 때의 비교입니다. 높은 위치로 되돌아갈 수 있는지는 운동 조건에 달려 있습니다.
      </p>
    </div>
  );
}

const shape = (v: number) => verify.find((r) => r.d === 2 && r.stretch === v && r.h === 0.05)!;
export function Ghost() {
  const [q, set] = useState(10),
    [t, setT] = useState("1.25"),
    [x, move] = useState(10);
  const sat = satellite;
  const z = shape(1);
  const fake = (sat.metal - sat.values[x]) / sat.gain;
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Range name="원래 전하" value={q} onChange={set} min={-20} max={20} step={0.5} unit="pC" />
        <Choice
          name="반발 후 세로 반지름"
          options={{ ".75": "0.75배", "1": "같은 구", "1.25": "1.25배" }}
          value={t}
          onChange={setT}
        />
      </div>
      <Grid
        heads={["형상만 바꾼 경우", "중앙 원판", "바닥 전체", "옆면 전체"]}
        rows={([1, 0.75, 1.25] as const)
          .filter((v) => v === 1 || v === +t)
          .map((v) => {
            const r = shape(v);
            return [
              f(v) + "배",
              ...[r.disk, r.base, r.sleeve].map(
                (b, j) => f(q * ([z.disk, z.base, z.sleeve][j] - b), 4) + " pC",
              ),
            ];
          })}
      />
      <p className="hint">
        중심 높이 2 mm를 고정한 상태에서 충돌 후 전극 전하에서 그 전을 뺐습니다. 구와 타원체는 부피가
        같습니다. 금속과 유리 사이에 새로 오간 전하는 0입니다.
      </p>
      <h3>주 방울에서 작은 입자로 옮겨 간 전하</h3>
      <Range
        name="입자의 높이"
        min={0}
        max={sat.z.length - 1}
        step={1}
        value={x}
        format={() => f(sat.z[x])}
        unit="mm"
        onChange={move}
      />
      <Trace
        x={sat.z}
        label="주 방울 아래 중심축"
        unit="mm"
        marker={x}
        cursor={move}
        series={[
          {
            name: "유리로 갔다고 오인하는 비율 · %",
            values: sat.values.map((v) => (100 * (sat.metal - v)) / sat.gain),
          },
        ]}
      />
      <p>
        주 방울이 다른 입자에 준 1 pC는 현재 높이에서 유리로 <b>{f(fake, 3)} pC</b>를 준 것처럼 보입니다.
        입자는 전기장을 바꾸지 않는 점전하로 근사했습니다. 금속으로 된 큰 위성 방울의 크기와 유도 전하는 이
        환산에 들어 있지 않습니다.
      </p>
    </div>
  );
}

export function Budget() {
  const [h, change] = useState<Settings>(basic);
  const set = (field: keyof Settings) => (v: number) => change((p) => ({ ...p, [field]: v }));
  const r = transfer(h),
    a = r.answer;
  const stop = !a || (a.lo <= 0 && a.hi >= 0);
  return (
    <div className={s.plot}>
      <div className={u.actions}>
        {(
          [
            ["기준 예시", basic],
            ["신호 없음", { ...basic, signal: 0 }],
            ["큰 초기 전하", { ...basic, pre: 9.86 }],
            ["남은 자국 없음", { ...basic, old: 0 }],
            ["서로 다른 부호", { ...basic, reverse: 0.9 }],
          ] as const
        ).map(([label, ex]) => (
          <button key={label} onClick={() => change(ex)}>
            {label}
          </button>
        ))}
      </div>
      <Choice name="계산한 용기" value={String(h.cell)} options={choices} onChange={(v) => set("cell")(+v)} />
      <div className={s.panes}>
        <Range name="판독 높이" min={1.5} max={2.5} step={0.5} value={h.d} unit="mm" onChange={set("d")} />
        <Range
          name="중심에서 벗어난 거리 한도"
          min={0}
          max={1}
          step={0.5}
          value={h.x}
          unit="mm"
          onChange={set("x")}
        />
        <Range
          name="낙하 중 신호"
          min={-10}
          max={10}
          step={0.01}
          value={h.pre}
          unit="pC"
          onChange={set("pre")}
        />
        <Range
          name="충돌 전후 신호"
          min={-1}
          max={1}
          step={0.005}
          value={h.signal}
          unit="pC"
          onChange={set("signal")}
        />
        <Range
          name="이전 자국의 전하 합계 한도"
          min={0}
          max={10}
          step={0.1}
          value={h.old}
          unit="pC"
          onChange={set("old")}
        />
        <Range
          name="구간당 전하 측정 오차"
          min={0}
          max={0.2}
          step={0.001}
          value={h.err}
          unit="pC"
          onChange={set("err")}
        />
        <Range
          name="전극의 고정 전위 오차"
          min={0}
          max={50}
          step={0.1}
          value={h.bias}
          unit="mV"
          onChange={set("bias")}
        />
        <Range
          name="기타 원인의 신호 한도"
          min={0}
          max={0.3}
          step={0.001}
          value={h.extra}
          unit="pC"
          onChange={set("extra")}
        />
        <Range
          name="반대 부호 전하의 최대 비율"
          min={0}
          max={1}
          step={0.01}
          value={h.reverse}
          format={(v) => f(100 * v, 0)}
          unit="%"
          onChange={set("reverse")}
        />
      </div>
      <Metrics
        items={[
          ["들어온 전하의 상한", f(r.prior, 4), "pC"],
          ["가장 작은 낙하 감도", f(r.ref.lo * 100, 2), "%"],
          ["충돌 감도 · 한 부호", f(r.local.lo * 100, 1) + "–" + f(r.local.hi * 100, 1), "%"],
        ]}
      />
      <div className={u.track}>
        {["처음의 전하", "오래된 자국", "고정 전위차", "계측 오차", "기타 원인"].map((v, i) => (
          <div key={v}>
            {v}
            <span>
              <i style={{ width: (r.E === 0 ? 0 : (r.loss[i] / r.E) * 100) + "%", background: inks[i] }} />
            </span>
            <output>{short(1000 * r.loss[i])}</output>
          </div>
        ))}
      </div>
      <div className={u.small}>
        오른쪽 수치는 전극에서 보이는 오차의 한도입니다. 단위는 fC입니다. 1,000 fC가 1 pC입니다.
      </div>
      <div className={u.result} data-stop={stop} aria-live="polite">
        <b>
          {!a
            ? "부호가 섞여 환산할 수 없음"
            : stop
              ? "전하가 0인 경우도 포함"
              : a.lo > 0
                ? "주 방울이 양전하를 얻음"
                : "주 방울이 음전하를 얻음"}
        </b>
        {a ? (
          <>
            <strong>
              {short(a.lo)} ~ {short(a.hi)} pC
            </strong>
            <span>
              전극에서 보일 수 있는 가짜 신호는 최대 ±{short(1000 * r.E)} fC입니다. 전하가 0인 경우와 허용
              구간이 완전히 갈라지려면 남은 순전하의 크기가 {short(a.step)} pC를 넘어야 합니다.
            </span>
          </>
        ) : (
          <p>두 부호의 전하가 서로 다른 위치에 남으면 순전하와 측정 부호의 관계가 뒤집힐 수 있습니다.</p>
        )}
      </div>
      <p className="hint">
        낙하와 충돌 모두 전극 전하의 변화에 마이너스를 붙인 값입니다. 두 신호는 직접 넣은 가상 값입니다.
        확인되지 않은 교란을 임의로 0으로 두면 실물에 대한 판정은 성립하지 않습니다.
      </p>
    </div>
  );
}

export function Delay() {
  const [h, setH] = useState(2),
    [v, setV] = useState(0.22),
    [q, setQ] = useState(1);
  const [log, setT] = useState(1),
    [b, setB] = useState(0);
  const life = log === 4 ? 0 : 10 ** log;
  const c = coefficient(q, recorded(h));
  const { t, left, reach, arrival, work, ball } = coupled(h, v, life, b, q);
  const fixed = transfer({ ...basic, d: h, signal: 0 }).answer!;
  const fail = t === null || left === 0;
  const u0 = coefficient(q, recorded(1.1));
  const grav = g * mass * (h - 1.1) * 1e9;
  const avail = 0.5 * mass * v * v * 1e12;
  const deficit = avail < grav + c.energy - u0.energy;
  return (
    <div className={s.plot}>
      <div className={u.actions}>
        <button
          onClick={() => {
            setH(2);
            setV(0.135);
            setQ(75);
            setT(4);
            setB(0);
          }}
        >
          75 pC · 전기력에 다시 끌려가기
        </button>
        <button
          onClick={() => {
            setH(2);
            setV(0.22);
            setQ(1);
            setT(-1);
            setB(0);
          }}
        >
          1 pC · 오르는 동안 사라지기
        </button>
        <button
          onClick={() => {
            setH(2);
            setV(0.22);
            setQ(1);
            setT(1);
            setB(0);
          }}
        >
          기본값
        </button>
      </div>
      <div className={s.panes}>
        <Range name="되돌아올 높이" min={1.5} max={2.5} step={0.5} value={h} unit="mm" onChange={setH} />
        <Range name="시작 속도" min={0.04} max={0.4} step={0.005} value={v} unit="m/s" onChange={setV} />
        <Range name="시작할 때 나눈 전하" min={0} max={80} step={0.1} value={q} unit="pC" onChange={setQ} />
        <Range
          name="초기 소실률"
          min={0}
          max={1}
          step={0.005}
          value={b}
          unit="%"
          format={(v) => f(100 * v, 1)}
          onChange={setB}
        />
        <Range
          name="전하가 37%까지 줄어드는 시간"
          min={-2}
          max={4}
          step={0.1}
          value={log}
          format={() => (life ? short(life) + " ms" : "감쇠 끄기")}
          onChange={setT}
        />
      </div>
      <Metrics
        items={[
          ["중력만 · 도달 시간", ball.t === null ? "도달 불가" : f(ball.t, 3), ball.t === null ? "" : "ms"],
          ["전기력 포함", t === null ? f(reach, 3) + " mm에서 멈춤" : f(t, 3), t === null ? "" : "ms"],
          ["판독 때 남은 전하", t === null ? "미판정" : short(q * left), t === null ? "" : "pC"],
        ]}
      />
      <div className={u.result} data-stop={fail || q * left <= fixed.step}>
        <b>
          {t === null
            ? "반발 높이 부족"
            : !left
              ? "남아 있는 전하 없음"
              : q * left > fixed.step
                ? "기준 모형에서 0과 분리 가능"
                : "0과 허용 범위가 겹침"}
        </b>
        <strong>{fail ? "생성량 환산 불가" : "판독 시점에 " + short(q * left) + " pC"}</strong>
        <div>
          기준 관에서 남아야 하는 전하는 {f(fixed.step, 3)} pC입니다. 밀도 환산에 사용한 자국은 반지름 1.56
          mm의 원으로 가정합니다.
          {!fail ? " 선택한 시작 전하 밀도는 " + short(q / area) + " µC/m²입니다." : ""}
        </div>
      </div>
      <p>
        처음 1.10 mm에서 {short(v)} m/s로 출발합니다. 유리 쪽으로 당기는 힘에 맞서 쓴 에너지는{" "}
        {short(work * 0.001)} nJ입니다.{" "}
        {t !== null
          ? "판독 순간의 상승 속도는 " + short(arrival) + " m/s입니다."
          : "올라갔다가 목표 높이 전에 돌아섭니다."}
      </p>
      <Trace
        label="전하가 유지될 때의 위치별 에너지"
        x={path.filter((r) => r.d >= 1.1 && r.d <= 3).map((r) => r.d)}
        marker={path.filter((r) => r.d >= 1.1 && r.d <= 3).findIndex((r) => r.d === h)}
        series={[
          {
            name: "위치 에너지 증가 · nJ",
            values: path.filter((r) => r.d >= 1.1 && r.d <= 3).map((r) => mass * g * (r.d - 1.1) * 1e6),
          },
          {
            name: "전기장 에너지 증가 · nJ",
            values: path
              .filter((r) => r.d >= 1.1 && r.d <= 3)
              .map((r) => (coefficient(q, r).energy - u0.energy) * 0.001),
          },
        ]}
        unit="mm"
      />
      <p>
        전하가 그대로 남는 별도 조건에서, 운동 에너지 {short(avail * 0.001)} nJ 중 중력을 거스르는 데{" "}
        {short(grav * 0.001)} nJ, 전기장에 {short((c.energy - u0.energy) * 0.001)} nJ가 더 필요합니다.{" "}
        <b>{deficit ? "에너지 부족" : "두 항을 감당할 수 있음"}</b>. 이때 방울과 유리 중심의 전위차는{" "}
        {short(c.voltage)} V입니다.
      </p>
      <p className="hint">
        시간 계산에서는 처음에 잃은 전하와 그 뒤의 감쇠를 반영합니다. 아래 그래프에서는 같은 시작 전하를
        끝까지 유지합니다. 두 계산 모두 방울이 구형이고 유리와 한 쌍인 전하 외에는 없다고 가정합니다.
      </p>
    </div>
  );
}
