"use client";
import { useState } from "react";
import { Metrics, Range, saveText } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, Plot, f, cool, warm, purple } from "../tilt/Chart";
import {
  calibrations,
  reference,
  predict,
  fromAmplitude,
  infer,
  matrix,
  type Detector,
  type Reading,
} from "./infer";
import s from "./shell.module.css";
const num = (t: string, min: number, max: number) =>
  t.trim() !== "" && Number.isFinite(Number(t)) && Number(t) >= min && Number(t) <= max ? Number(t) : null;
const sensors: Record<Detector, string> = {
  high: calibrations.high.title,
  loose: calibrations.loose.title,
  low: calibrations.low.title,
};
const when = { ignore: "알 수 없음", yes: "방향이 바뀜", no: "바뀌지 않음" };
const selected = { fixed: "42 µm", second: "80 µm", third: "160 µm", unknown: "세 가지 모두" };
const heights = { fixed: 0.042, second: 0.08, third: 0.16, unknown: null };
export function Bench() {
  const [meter, set] = useState<Detector>("high"),
    [hz, tune] = useState(10),
    [amp, move] = useState(10),
    [input, change] = useState("305.754"),
    [C, cap] = useState("0.09425");
  const { pf, ohm } = calibrations[meter],
    u = num(input, 0, 100000),
    c = num(C, 0.00001, 100);
  const result = predict(reference, amp, hz, pf, ohm),
    steps = Array.from({ length: 121 }, (_, i) => i / 120);
  const angle = steps.map((t) => 4 * Math.PI * t);
  const magnitude = u !== null && c !== null ? fromAmplitude(u, amp, hz, c, pf, ohm) : null;
  return (
    <div className={s.card} data-shell="meter">
      <div className={s.top}>
        <span>평판 145 µm · 40 pC · σ 1.25 mm</span>
        <span>처음 틈 42 µm</span>
      </div>
      <div className={s.panel}>
        <Switch name="측정기 등가 부하" value={meter} options={sensors} change={set} />
        <div className={s.grid}>
          <Range name="움직임 진폭" min={0.5} max={10} step={0.5} unit="µm" value={amp} onChange={move} />
          <Range name="초당 왕복 횟수" min={0.5} max={10} step={0.5} unit="Hz" value={hz} onChange={tune} />
        </div>
        <Metrics
          items={[
            ["전압 진폭", f(result.volts * 1000, 4), "mV"],
            ["위상차", f(result.phase), "°"],
            ["신호가 새는 시간", f((reference.c + pf) * ohm * 1e-9, 4), "ms"],
            ["위치와 같은 위상 강성", f(result.kr, 1), "µN/m"],
          ]}
        />
        <Plot
          title="두 번 왕복하는 동안 각자 진폭으로 나눈 값"
          unit="비율"
          digits={1}
          range={[-1.05, 1.05]}
          domain={["시작", f(2000 / hz, 1) + " ms"]}
          lines={[
            ["위치", warm, angle.map((x) => Math.cos(x))],
            ["전압", cool, angle.map((x) => Math.cos(x + (result.phase * Math.PI) / 180))],
          ]}
        />
        <p className={s.tip}>
          그래프에서 두 선은 각각 가장 큰 진폭을 1로 맞췄습니다. 위상차가 90°에 가까워지면 전압은 방울이 가장
          빠르게 지나갈 때 커집니다. 진폭의 실제 차이는 위 숫자로 확인하세요.
        </p>
        <div className={s.head} style={{ marginTop: 22 }}>
          직접 읽은 전압에서 기울기 크기 구하기
        </div>
        <p className={s.tip}>
          선택한 부하, 이동 진폭, 주파수를 그대로 적용합니다. 입력은 실효값이나 최고점과 최저점의 차이가 아닌
          한쪽 진폭입니다. 위 조건을 바꿔도 적어 둔 수치는 그대로입니다.
        </p>
        <div className={s.grid}>
          <label>
            전압 진폭 (mV)
            <input
              type="number"
              value={input}
              onChange={(e) => change(e.target.value)}
              min="0"
              max="100000"
              step="any"
            />
          </label>
          <label>
            장치 자체 용량 (pF)
            <input
              type="number"
              value={C}
              onChange={(e) => cap(e.target.value)}
              min=".00001"
              max="100"
              step="any"
            />
          </label>
        </div>
        <div className={s.row}>
          <button
            onClick={() => {
              change(f(1000 * result.volts, 7));
              cap(f(reference.c, 10));
            }}
          >
            위 계산값 넣기
          </button>
        </div>
        {magnitude === null ? (
          <p role="alert">전압은 0~100,000 mV, 용량은 0.00001~100 pF 사이로 입력하세요.</p>
        ) : (
          <p className={s.emph}>
            |Γ| = {f(magnitude, 4)} pC/mm. 방향은 전극의 좌우와 위치에 대한 전압 위상까지 알아야 정할 수
            있습니다.
          </p>
        )}
      </div>
    </div>
  );
}
const domain = { room: "틈 입력", off: "틈 모름" };
export function Match() {
  const [gamma, slope] = useState("-15.12"),
    [pct, spread] = useState(5),
    [prior, scope] = useState<keyof typeof selected>("fixed"),
    [flag, choose] = useState<keyof typeof when>("ignore"),
    [extra, capacity] = useState(400),
    [mode, how] = useState<keyof typeof domain>("off"),
    [room, measure] = useState("39.632"),
    [err, uncertainty] = useState(0.2);
  const g = num(gamma, -500, 500),
    d = num(room, 0, 200);
  const opts: Reading = {
    gap: heights[prior],
    gamma: g ?? 0,
    pct,
    flip: flag === "ignore" ? null : flag === "yes",
    pf: extra / 1000,
    room: mode === "off" ? null : d,
    error: err,
  };
  const valid = g !== null && (mode === "off" || d !== null);
  const list = valid ? infer(opts) : [];
  const range = list.map((r) => r.q);
  const low = Math.min(...range),
    high = Math.max(...range);
  const row = list.slice(0, 24);

  const X = (x: number) => 68 + 5.3 * x,
    Y = (y: number) => 229 - y * 58;
  const groups = Array.from(new Set(list.map((r) => r.gap)));
  const colors = [cool, warm, purple];
  return (
    <div className={s.card} data-shell="inverse">
      <div className={s.top}>
        <span>전하량을 하나로 정할 수 있을까</span>
        <span>평판 36차 계산 · 1,020가지</span>
      </div>
      <div className={s.panel}>
        <div className={s.grid}>
          <label>
            부호 있는 Γ (pC/mm)
            <input
              type="number"
              value={gamma}
              onChange={(e) => slope(e.target.value)}
              min="-500"
              max="500"
              step="any"
            />
          </label>
          <Range
            name="기울기 허용 오차"
            min={0.5}
            max={20}
            step={0.5}
            value={pct}
            onChange={spread}
            unit="%"
          />
        </div>
        <div className={s.head}>방울이 늘어나기 전 틈</div>
        <Switch name="처음 틈 후보" options={selected} value={prior} change={scope} />
        <div className={s.head}>늘어난 뒤 가장 좁은 틈</div>
        <Switch name="나중 틈" options={domain} value={mode} change={how} />
        {mode === "room" && (
          <div className={s.grid}>
            <label>
              읽은 틈 (µm)
              <input
                type="number"
                value={room}
                onChange={(e) => measure(e.target.value)}
                min="0"
                max="200"
                step="any"
              />
            </label>
            <Range
              name="틈 측정 오차"
              min={0.05}
              max={5}
              step={0.05}
              value={err}
              onChange={uncertainty}
              unit="µm"
            />
          </div>
        )}
        <div className={s.head}>연결과 분리 사이 힘의 방향</div>
        <Switch name="방향 확인" options={when} value={flag} change={choose} />
        <Range
          name="분리한 전극의 추가 용량"
          min={0}
          max={1500}
          step={5}
          value={extra}
          onChange={capacity}
          unit="fF"
        />
        {!valid ? (
          <p role="alert">Γ는 −500~500 pC/mm, 읽은 틈은 0~200 µm로 넣어 주세요.</p>
        ) : list.length === 0 ? (
          <p className={s.emph} data-issue="yes">
            이 격자에서는 조건이 맞는 값이 없습니다. 측정 단위, 전극 부호와 틈 가정을 확인하세요. 입력과 맞지
            않는 모형일 수도 있습니다.
          </p>
        ) : (
          <>
            <Metrics
              items={[
                ["남은 후보", list.length],
                ["가능한 전하", low === high ? String(low) : low + "~" + high, "pC"],
                ["방향 반전", list.filter((r) => r.flip).length],
                ["벽 자국 없음", list.filter((r) => r.ratio === 0).length],
              ]}
            />
            <svg viewBox="0 0 630 293" role="img" aria-label="남은 후보의 방울 전하량과 자국 폭 분포">
              {[-0.38, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => (
                <g key={v}>
                  <path d={"M68 " + Y(v) + "H606"} stroke="#314353" />
                  <text x={60} y={Y(v) + 5} fontSize="16" textAnchor="end" fill="#cedee7">
                    {v < 0 ? "없음" : f(v, 1)}
                  </text>
                </g>
              ))}
              <text x={65} y={23} fontSize="17" fill="#b1c7d6">
                폭 σ · mm
              </text>
              {[10, 25, 40, 55, 70, 85, 100].map((z) => (
                <text x={X(z)} key={z} y={281} fontSize="16" textAnchor="middle" fill="#cbdae5">
                  {z}
                </text>
              ))}
              <text x="600" y="23" textAnchor="end" fontSize="18" fill="#b1c7d6">
                가로　전하 · pC
              </text>
              {list.map((a, i) => {
                const j = groups.indexOf(a.gap),
                  color = colors[j],
                  x = X(a.q) + 7 * (j - 0.5 * (groups.length - 1));
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={Y(a.ratio ? a.sd : -0.38)}
                    r={groups.length === 1 ? 6 : 3}
                    stroke={color}
                    strokeWidth="1.8"
                    fill={a.flip ? color : "#111c25"}
                  >
                    <title>
                      {a.q +
                        " pC · 처음 " +
                        a.gap * 1000 +
                        " µm · " +
                        (a.ratio ? "σ " + a.sd + " mm" : "자국 없음")}
                    </title>
                  </circle>
                );
              })}
            </svg>
            <div className={s.legend}>
              {groups.map((v, i) => (
                <span key={v} style={{ color: colors[i] }}>
                  ● 처음 {v * 1000} µm
                </span>
              ))}{" "}
              채운 점은 힘의 방향이 바뀝니다.
            </div>
            <p className={s.tip}>
              같은 점에 여러 초기 틈이 걸리면 좌우로 조금 벌려 그렸습니다. 가능한 값 사이에 있는 전하량도 모두
              맞는다는 뜻은 아닙니다. 표는 Γ가 가까운 순서로 최대 24개를 보입니다.
            </p>
            <Grid
              heads={["처음 µm", "폭 mm", "전하 pC", "Γ", "남은 µm", "방향"]}
              rows={row.map((t) => [
                f(t.gap * 1000, 0),
                t.ratio === 0 ? "없음" : f(t.sd),
                t.q,
                f(t.g, 3),
                f(t.room, 3),
                t.flip ? "바뀜" : "같음",
              ])}
            />
            <div className={s.row}>
              <button onClick={() => saveText("shell-inverse.csv", matrix(opts))}>맞는 후보 전부 저장</button>
            </div>
          </>
        )}
        <div className={s.row} style={{ marginTop: 12 }}>
          <button
            onClick={() => {
              slope("-15.12");
              spread(5);
              scope("fixed");
              choose("ignore");
              capacity(400);
              measure("39.632");
              uncertainty(0.2);
              how("off");
            }}
          >
            40 pC 예시로 돌아가기
          </button>
        </div>
        <p className={s.tip}>
          방울 전하를 양수로 둡니다. 압력·강성이 같고 전압 부호가 반대라면 두 전하의 부호를 모두 바꾸어 해석할
          수 있습니다. 가로 구속과 누설을 보정하지 못했다면 ‘알 수 없음’을 선택합니다.
        </p>
      </div>
    </div>
  );
}
