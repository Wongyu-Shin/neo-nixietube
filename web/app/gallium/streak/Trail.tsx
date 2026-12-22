"use client";
import { useState, useEffect, useRef } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, Bars, f, pct, short, inks } from "../charts";
import { type Key, samples, snapshot, clock, resistance, surrounding, widths } from "./model";
function MapField({ data, keyName, section = false }: { data: number[][]; keyName: Key; section?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    const W = 1125,
      H = section ? 450 : 600,
      rows = data.length,
      cols = data[0].length;
    const img = c.createImageData(W, H);
    for (let v = 0; v < H; v++)
      for (let u = 0; u < W; u++) {
        const a = Math.min(cols - 1.00001, Math.max(0, ((u + 0.5) * cols) / W - 0.5)),
          b = Math.min(
            rows - 1.00001,
            Math.max(0, (1 - (v + 0.5) / H) * (section ? rows - 1 : rows) - (section ? 0 : 0.5)),
          );
        const i = Math.floor(a),
          j = Math.floor(b),
          x = a - i,
          y = b - j;
        const t = -(
          (data[j][i] * (1 - x) + data[j][i + 1] * x) * (1 - y) +
          (data[j + 1][i] * (1 - x) + data[j + 1][i + 1] * x) * y
        );
        const w = Math.min(1, Math.max(t / 440, 0)) ** 0.68;
        const k = (v * W + u) * 4;
        img.data[k] = 20 + 63 * w;
        img.data[k + 1] = 26 + 167 * w;
        img.data[k + 2] = 35 + 210 * w;
        img.data[k + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    const X = (n: number) => (n + 9) * 75;
    const width = Number(keyName.replace(/\D/g, "")) / 10;
    const gap = keyName.startsWith("gap");
    const bare = keyName.startsWith("bare");
    const x0 = X(gap ? -2.6 : -6.6),
      x1 = X(-1);
    c.lineWidth = 2;
    c.strokeStyle = "#d6f3ff";
    c.setLineDash([10, 8]);
    if (!section) c.strokeRect(X(-6.6), 150, 300, 300);
    c.setLineDash([]);
    if (width > 0) {
      const y = section ? H - 7 : H / 2 - width * 37.5;
      const h = section ? 7 : width * 75;
      c.fillStyle = bare ? "#121d32aa" : "#d8ae8190";
      c.fillRect(x0, y, x1 - x0, h);
      c.strokeStyle = bare ? "#b5c4da" : "#ffb268";
      c.strokeRect(x0, y, x1 - x0, h);
    }
    c.fillStyle = "#dae4ee";
    c.font = "24px system-ui";
    c.fillText(section ? "z ↑  6 mm" : "y ↑  8 mm", 24, 38);
    c.fillText("x →  15 mm", W - 174, 38);
    c.strokeStyle = "#dfe7ef";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(W - 194, H - 38);
    c.lineTo(W - 44, H - 38);
    c.stroke();
    c.fillText("2 mm", W - 152, H - 56);
  }, [data, keyName, section]);
  return (
    <canvas
      className={css.slice}
      ref={ref}
      width={1125}
      height={section ? 450 : 600}
      role="img"
      aria-label={(section ? "기체 단면" : "유리면") + "의 방울 대비 전위 지도"}
    />
  );
}
function Fields({ name, alpha, dense }: { name: Key; alpha: number; dense: boolean }) {
  const m = snapshot(name, alpha, dense);
  return (
    <>
      <div className={css.pair}>
        <div>
          <p className={s.quiet}>위에서 본 유리</p>
          <MapField data={m.wall} keyName={name} />
        </div>
        <div>
          <p className={s.quiet}>가운데를 자른 옆면</p>
          <MapField data={m.cut} keyName={name} section />
        </div>
      </div>
      <div className={css.scale}>
        <span>−440 V</span>
        <i style={{ background: "linear-gradient(90deg,#53c1f5,#141a23)" }} />
        <span>방울 0 V</span>
      </div>
      <p className={s.quiet}>
        점선은 처음 지정한 4 × 4 mm입니다. 주황 테두리는 두께를 무시한 금속 띠, 회색은 대전만 비운 자리입니다.
        방울은 오른쪽 어두운 부분에 있습니다. 바닥의 한 격자 위가 아니라 유리면의 전위 자체를 표시합니다.
      </p>
      <Metrics
        items={[
          ["표면 최대 차이", f(m.peak, 1), "V"],
          ["자유 유리 면적", f(m.plate, 1), "mm²"],
          ["유리에 남은 전하", f(-m.q, 1), "pC"],
          ["띠와 오간 전하", f(m.transfer, 1), "pC"],
        ]}
      />
    </>
  );
}
const opts = Object.fromEntries(widths.map((z) => [z, f(z / 10, 1) + " mm"]));
const positions = { gap: "자국과 방울 사이", track: "자국 가운데까지" };
export function Compare() {
  const [w, set] = useState("20"),
    [mode, choose] = useState("gap"),
    [rule, ruleSet] = useState("fixed"),
    [i, change] = useState(0);
  const dense = rule === "density",
    alpha = [0, 0.5, 1][i];
  const key = (mode + w) as Key;
  const gain = (k: string, a = 0) => samples(k, dense).find((t) => t.alpha === a)!.rho * 0.03;
  return (
    <div className={s.plot}>
      <h3>띠가 덮은 면적과 전기의 이동을 구분합니다</h3>
      <div className={s.panes}>
        <Choice
          name="자국의 상태"
          value={mode}
          onChange={choose}
          options={{
            clear: "깨끗한 유리",
            gap: "대전 영역 밖의 금속 띠",
            bare: "가운데만 비운 유리",
            track: "가운데까지 닿은 금속 띠",
          }}
        />
        {mode !== "clear" && <Choice name="금속 띠 폭" value={w} options={opts} onChange={set} />}
        <Choice
          name="비교 기준"
          value={rule}
          onChange={ruleSet}
          options={{ fixed: "총량 −95 pC", density: "밀도 −5.94 µC/m²" }}
        />
        {["gap", "track"].includes(mode) && (
          <Range
            name="두 도체 사이 전하 이동률"
            min={0}
            max={2}
            value={i}
            format={(v) => pct(v / 2, 0)}
            onChange={change}
          />
        )}
      </div>
      <Fields
        name={mode === "clear" ? "clear" : key}
        alpha={["gap", "track"].includes(mode) ? alpha : 0}
        dense={dense}
      />
      <h3>모양별 전자 배율 · γ 3%</h3>
      <Bars
        rows={[
          { name: "깨끗한 유리", v: gain("clear") },
          { name: "자국 바깥 띠", v: gain("gap" + w, alpha) },
          { name: "가운데만 비움", v: gain("bare" + w) },
          { name: "안까지 연장", v: gain("track" + w, alpha) },
        ].map((v, j) => ({
          ...v,
          color: j === ["clear", "gap", "bare", "track"].indexOf(mode) ? inks[0] : inks[1],
        }))}
        compare={1}
        format={(n) => f(n, 3)}
        unit="×"
      />
      <p className={s.quiet}>
        세로선은 배율 1입니다. 폭 {f(+w / 10, 1)} mm인 두 금속 띠는 이동률 {pct(alpha, 0)}로 비교했습니다.
        색이 진한 주황 막대가 현재 지도입니다.
      </p>
    </div>
  );
}
export function Clock() {
  const [w, set] = useState("20"),
    [mode, choose] = useState("gap"),
    [logR, R] = useState(10.5),
    [logTime, Time] = useState(3),
    [g, setG] = useState(30);
  const key = (mode + w) as Key;
  const data = samples(key),
    cap = data[0].cap;
  const t = 10 ** logTime,
    r = 10 ** logR;
  const { alpha, tau } = clock(cap, r, t);
  const map = snapshot(key, alpha);
  const [left, right] = surrounding(data, alpha);
  const ratio = g / 1000;
  const i = data.findIndex((z) => z.rho * ratio < 1);
  return (
    <div className={s.plot}>
      <h3>띠와 방울이 이어진 시간</h3>
      <div className={s.panes}>
        <Choice name="띠의 위치" options={positions} value={mode} onChange={choose} />
        <Choice name="띠 너비" value={w} onChange={set} options={opts} />
        <Range
          name="방울에서 띠까지의 유효 저항"
          min={5}
          max={15}
          step={0.1}
          value={logR}
          onChange={R}
          format={(a) => (10 ** a).toExponential(2)}
          unit="Ω"
        />
        <Range
          name="연결된 시간"
          min={-1}
          max={6}
          step={0.1}
          value={logTime}
          onChange={Time}
          format={(a) => short(10 ** a)}
          unit="µs"
        />
      </div>
      <Metrics
        items={[
          ["전하 이동률", pct(alpha, 2)],
          ["유효 전기용량", f(cap, 4), "pF"],
          ["시정수 RC", short(tau), "µs"],
          ["두 도체 전위차", f(map.V), "V"],
        ]}
      />
      <Fields name={key} dense={false} alpha={alpha} />
      <p>
        시작 에너지 {f(map.initial / 1000)} nJ 중 연결부가 소비한 양은 {f(map.heat / 1000)} nJ입니다. 방울과
        띠 사이에서 전하가 재분배되어도 유리의 −95 pC는 그대로입니다.
      </p>
      <Range
        name="이온 한 개당 전자 방출 확률 γ"
        min={5}
        max={90}
        step={1}
        value={g}
        onChange={setG}
        format={(a) => f(a / 10, 1)}
        unit="%"
      />
      <Trace
        series={[{ name: "고정한 순간의 전자 배율", values: data.map((z) => z.rho * ratio) }]}
        label="전하 이동률"
        unit="%"
        x={data.map((z) => 100 * z.alpha)}
        baseline={1}
        marker={data.indexOf(Math.abs(left.alpha - alpha) <= Math.abs(right.alpha - alpha) ? left : right)}
      />
      <p className={s.status} aria-live="polite">
        세로선은 현재와 가장 가까운 계산점입니다.{" "}
        {left === right
          ? `${pct(left.alpha, 0)}에서 배율 ${f(left.rho * ratio, 3)}입니다.`
          : `현재 값 양옆의 계산점은 ${pct(left.alpha, 0)}에서 ${f(left.rho * ratio, 3)}, ${pct(right.alpha, 0)}에서 ${f(right.rho * ratio, 3)}입니다.`}{" "}
        전위 지도는 연속적으로 계산합니다. 전자 증식은 표본이 있는 지점만 제시합니다.
      </p>
      <p>
        {i < 0
          ? "이 γ에서는 시험한 모든 점이 1 이상입니다."
          : i === 0
            ? "두 도체가 연결되기 전부터 배율이 1 미만입니다."
            : `처음 1 미만이 되는 계산점은 이동률 ${pct(data[i].alpha, 0)}입니다.`}{" "}
        현재 시간에 이동률을 10% 이내로 제한하는 데 필요한 저항은 {resistance(cap, 0.1, t).toExponential(2)} Ω
        이상입니다. 이 10%는 비교용 기준입니다.
      </p>
    </div>
  );
}
