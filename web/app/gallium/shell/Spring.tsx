"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Switch, f, Plot, cool, warm, purple } from "../tilt/Chart";
import { cell, geometry, steady, support, weight, type Case } from "./port";
import s from "./shell.module.css";
export function Spring() {
  const [name, pick] = useState<Case>("sheet"),
    [stray, extra] = useState(400),
    [stiff, mount] = useState(0),
    [x, move] = useState(10);
  const r = cell(name),
    z = steady(r.kt0, r.c, r.g0, stray * 0.001, 1000 * stiff);
  const a = -x * z.before * 0.001,
    b = -x * z.after * 0.001;
  const span = Math.max(1, Math.abs(a), Math.abs(b));
  function arrow(y: number, v: number, label: string) {
    const color = v * x < 0 ? cool : v * x > 0 ? warm : "#90a7bd";
    const middle = 319 + x * 3,
      k = middle + (150 * v) / span;
    return (
      <g key={label}>
        <text x="17" y={y - 45} fontSize={20} fill="#d6e7ec">
          {label}
        </text>
        <text x="617" y={y - 45} fontSize={19} fill={color} textAnchor="end">
          {f(v, 2)} nN
        </text>
        <rect x="18" y={y - 15} width="604" height="30" rx="9" fill="#1b2a35" />
        <path d={"M319 " + (y - 27) + "v54"} stroke="#b3c8cb" strokeDasharray="4 3" />
        <circle cx={middle} cy={y} r="19" fill="#425a69" stroke="#c4dce1" />
        {Math.abs(v) > 0.001 && (
          <>
            <path d={"M" + middle + " " + y + "H" + k} stroke={color} strokeWidth={5} strokeLinecap="round" />
            <path d={"M" + k + " " + y + "l" + -Math.sign(v) * 12 + " -9v18z"} fill={color} />
          </>
        )}
      </g>
    );
  }
  const changes = Array.from({ length: 201 }, (_, i) => i * 5),
    after = changes.map((t) => 0.001 * steady(r.kt0, r.c, r.g0, 0.001 * t, 1000 * stiff).after);
  return (
    <div className={s.card} data-shell="spring">
      <div className={s.top}>
        <span>중앙에서 아주 조금 밀 때</span>
        <span>기계적 강성 {stiff} mN/m</span>
      </div>
      <div className={s.panel}>
        <Switch name="방울 조건" value={name} options={geometry} change={pick} />
        <svg
          viewBox="0 0 638 240"
          role="img"
          aria-label={"이었을 때 " + f(a) + " nN, 뗐을 때 " + f(b) + " nN"}
        >
          {arrow(70, a, "원판을 잇기")}
          {arrow(179, b, "원판을 떼기")}
          <text x={319} y={230} textAnchor="middle" fill="#adc2cc" fontSize="17">
            중앙선은 회색 점선 · 오른쪽 힘이 양수
          </text>
        </svg>
        <Range name="옆으로 민 거리" value={x} onChange={move} min={-20} max={20} unit="µm" />
        <div className={s.grid}>
          <Range
            name="배선과 계측기의 추가 용량"
            unit="fF"
            value={stray}
            onChange={extra}
            min={0}
            max={1000}
            step={5}
          />
          <Range
            name="추가 가로 강성"
            unit="mN/m"
            value={stiff}
            onChange={mount}
            step={0.25}
            min={0}
            max={25}
          />
        </div>
        <div className={s.row}>
          {[0, 50, 300, 400, 500, 1000].map((t) => (
            <button key={t} aria-pressed={t === stray} onClick={() => extra(t)}>
              {t} fF
            </button>
          ))}
        </div>
        <Metrics
          items={[
            ["이을 때", f(z.before / 1000, 3), "mN/m"],
            ["떼면", f(z.after / 1000, 3), "mN/m"],
            ["두 힘의 차이", f(Math.abs(a - b)), "nN"],
            ["강성 변화 / 기준", f(z.ratio), "%"],
          ]}
        />
        <p className={s.emph}>
          {x === 0
            ? "정확히 가운데여서 옆 힘은 둘 다 0입니다. 방울을 살짝 밀어 보세요."
            : z.flip
              ? "전극을 이으면 바깥쪽으로 밀고, 떼면 가운데로 당깁니다."
              : z.before >= 0
                ? "이을 때도 중심에서 멀어지지 않습니다. 떼면 되돌리는 힘이 더 커집니다."
                : "원판을 떼어도 중심으로 돌려보낼 힘이 부족합니다."}{" "}
          {z.critical !== null && z.critical > 0
            ? "방향이 바뀌려면 추가 용량이 " + f(1000 * z.critical, 1) + " fF 미만이어야 합니다."
            : ""}
        </p>
        <Plot
          title="추가 용량에 따른 전체 가로 강성"
          unit="mN/m"
          index={stray / 5}
          x={changes}
          domain={["0 fF", "1,000 fF"]}
          lines={[
            ["이을 때", warm, changes.map(() => z.before / 1000)],
            ["떼면", cool, after],
          ]}
        />
        <p className={s.tip}>
          화살표는 두 힘 중 더 큰 쪽을 기준으로 다시 맞춥니다. 옆으로 민 거리도 보기 좋게 키웠습니다. 누설이
          없고 표면이 충분히 천천히 모양을 바꾸는 극한입니다. 힘을 0 근처에서 직선으로 근사했습니다.
        </p>
      </div>
    </div>
  );
}

export function Anchor() {
  const [name, pick] = useState<Case>("sheet"),
    [arm, length] = useState(100),
    [spring, normal] = useState(2),
    [pf, cap] = useState(400),
    [friction, loss] = useState(10);
  const v = support(name, pf / 1000, spring, arm, friction),
    r = cell(name),
    p = v.linear;
  const spans = Array.from({ length: 201 }, (_, j) => 10 * 10 ** (j / 100));
  const before = spans.map((t) => v.load / t + (r.kt - v.bend) / 1000);
  return (
    <div className={s.card} data-shell="support">
      <div className={s.top}>
        <span>위에서 받칠 때</span>
        <span>무게 {f(weight)} µN</span>
      </div>
      <div className={s.panel}>
        <Switch name="방울 조건" value={name} change={pick} options={geometry} />
        <div className={s.grid}>
          <Range
            name="위아래 받침 강성"
            min={0.1}
            max={10}
            step={0.1}
            value={spring}
            onChange={normal}
            unit="N/m"
          />
          <Range name="매단 줄의 길이" min={10} max={1000} step={5} value={arm} onChange={length} unit="mm" />
        </div>
        <Metrics
          items={[
            ["필요한 위쪽 힘", f(v.load), "µN"],
            ["전체 세로 강성", f(v.stable, 3), "N/m"],
            ["줄의 가로 강성", f(v.hang / 1000), "mN/m"],
            ["세로 오차 여유", f(v.deviation), "µN"],
          ]}
        />
        <p className={s.emph} data-issue={v.deviation > 0 && !v.scan.fold ? "no" : "yes"}>
          {v.stable > 0
            ? v.scan.fold
              ? "틈이 20 µm에 이르기 전에 버티는 힘이 줄어듭니다. 계산한 점에서의 첫 한계는 " +
                f(v.deviation, 3) +
                " µN, 남은 틈은 " +
                f(v.limit.room, 2) +
                " µm입니다."
              : "무게와 전기력을 받친 상태에서 아래로 약 " +
                f(v.deviation, 3) +
                " µN이 더해지면 중심은 " +
                f(v.limit.down, 3) +
                " µm 내려가고 남은 틈은 20 µm입니다."
            : "방울이 벽에 가까워지면 끌어당기는 힘이 더 빨리 늘어납니다. 이 받침은 초기 높이를 지키지 못합니다."}
        </p>
        <Plot
          title="중심을 조금씩 내릴 때 더 받을 수 있는 아래쪽 힘"
          x={v.scan.curve.map((t) => t.down)}
          unit="µN"
          digits={3}
          index={v.stable > 0 ? v.scan.end : 0}
          domain={["처음", f(v.scan.curve.at(-1)!.down, 2) + " µm 아래"]}
          lines={[
            ["새 평형", cool, v.scan.curve.map((t) => t.extra)],
            ["초기 기울기", warm, v.scan.curve.map((t) => t.down * v.stable)],
          ]}
        />
        <p className={s.tip}>
          전기력이 늘어나는 만큼 저울의 여유가 줄어듭니다. 방울 중심을 0.1 µm씩 내리며 표면 모양을 다시
          구했습니다. 20 µm에 닿는 마지막 구간만 직선으로 이었습니다.
        </p>
        <div className={s.grid}>
          <Range name="덧붙인 용량" min={0} max={1000} value={pf} onChange={cap} unit="fF" step={10} />
          <Range name="한 번에 읽기 힘든 차이" unit="nN" min={0} max={120} value={friction} onChange={loss} />
        </div>
        <Plot
          title="줄 길이를 열 배씩 늘리기"
          x={spans.map((t) => Math.log10(t))}
          unit="mN/m"
          domain={["10 mm", "1,000 mm"]}
          index={Math.round(100 * Math.log10(arm / 10))}
          lines={[
            ["이을 때", warm, before],
            ["뗐을 때", purple, before.map((t) => t + p.delta / 1000)],
          ]}
        />
        <p className={s.tip}>
          가운데 눈금은 100 mm입니다. 줄이 짧으면 중심으로 끌어당기는 힘이 강합니다.{" "}
          {Number.isFinite(v.lower)
            ? "이은 상태에서 바깥으로 밀려나려면 " + f(v.lower, 1) + " mm보다 길어야 합니다."
            : "이 장치는 전극을 이었을 때도 방울을 가운데로 당깁니다."}
        </p>
        <Metrics
          items={[
            ["추가 가로 힘의 차이", f(v.diff), "nN"],
            ["10 µm에서 판별", v.detected ? "차이 남음" : "오차와 겹침"],
            ["가로 방향 전환", p.flip ? "부호 반전" : "같은 쪽"],
            ["자유 낙하 척도", f(v.timescale), "ms"],
          ]}
        />
        <p className={s.emph}>
          {v.detected
            ? "두 측정의 최대 오차를 더해도 두 힘의 차이가 남습니다."
            : "두 번의 관측 오차가 반대로 작용하면 이 차이는 가려집니다."}{" "}
          위아래로 안정하지 않으면 가로 방향 부호가 갈려도 그 높이에 머무를 수 없습니다. 줄에 연결할 때
          접촉면에서 생기는 추가 힘은 따로 재서 오차에 더해야 합니다.
        </p>
      </div>
    </div>
  );
}
