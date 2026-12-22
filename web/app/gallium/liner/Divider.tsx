"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";

import { Bars, f, num, pct, inks } from "../charts";
import { Grid, Download } from "../../lab/ui";
import { back, front, models } from "../dividers.json";
import Stack from "./Stack";
type Key = keyof typeof models;
const basic: Key[] = ["open", "s500", "s975", "n3", "n4"];
const labels: Record<Key, string> = {
  open: "한 칸",
  s300: "0.30 mm에 한 장",
  s500: "0.50 mm에 한 장",
  s750: "0.75 mm에 한 장",
  s975: "가운데 한 장",
  s1200: "1.20 mm에 한 장",
  s1450: "1.45 mm에 한 장",
  s1650: "1.65 mm에 한 장",
  n3: "세 칸",
  n4: "네 칸",
  pet: "가운데 · εᵣ 3.1",
  glass: "가운데 · εᵣ 4.6",
  fine125: "가운데 · 격자 0.125 mm",
  fine100: "가운데 · 격자 0.1 mm",
};
function result(k: Key, q = 70, r = 0, p = 20, tag = "base") {
  const z = front.find(
    (t) =>
      t.case === "barrier-" + k && t.lower === -q && t.ratio === r && t.pressure === p && t.barrier === tag,
  )!;
  const rows = back.filter(
    (t) => t.case === z.case && t.q === q && t.ratio === r && t.torr === p && t.tag === tag,
  );
  if (!z || rows.length !== models[k].spaces.length * 2) throw Error("pockets");
  return { z, rows };
}
const modes = [
  [70, 0, 20],
  [65, 0, 20],
  [60, 0, 20],
  [55, 0, 20],
  [45, 1, 20],
  [70, 0, 10],
  [70, 0, 14],
  [70, 0, 30],
  [70, 0, 40],
];
export function Divider() {
  const [key, set] = useState<Key>("s975"),
    [mode, change] = useState("0"),
    [g, gamma] = useState(30);
  const [q, r, p] = modes[+mode];
  const { z, rows } = result(key, q, r, p, p === 20 ? "base" : "pressure"),
    gain = g / 1000;
  const largest = rows.reduce((a, b) => (a.rho > b.rho ? a : b));
  const list = rows.map((t) => ({
    name: (t.face === "lower" ? "아래 " : "위 ") + (t.index + 1) + "번",
    v: t.rho * gain,
    color: t === largest ? inks[2] : inks[1],
  }));
  return (
    <div className={s.plot}>
      <h3>판 뒤의 가장 불리한 칸 찾기</h3>
      <Stack t={0.1} gap={2} r={r} cuts={models[key].cuts} q={q} />
      <p className={s.quiet}>
        각 접촉판 뒤 2 mm에 보라색 막을 배치합니다. 칸 번호는 방울에 가까운 곳에서 바깥으로 셉니다.
      </p>
      <div className={s.panes}>
        <Choice
          name="격막 위치"
          value={key}
          options={Object.fromEntries(
            (+mode === 0 ? (Object.keys(labels) as Key[]) : basic).map((k) => [k, labels[k]]),
          )}
          onChange={(value) => set(value as Key)}
        />
        <Choice
          name="앞쪽 전하와 기압"
          value={mode}
          options={Object.fromEntries(
            modes.map(([q, r, p], i) => [i, (r ? "±" : "−") + q + " pC · " + p + " Torr"]),
          )}
          onChange={(v) => {
            change(v);
            if (+v && !basic.includes(key)) set("s975");
          }}
        />
      </div>
      <Range
        name="모든 면의 γ"
        min={5}
        max={80}
        value={g}
        onChange={gamma}
        format={(a) => f(a / 10, 1)}
        unit="%"
      />
      <Bars
        rows={[{ name: "방울이 있는 곳", v: z.rho * gain }, ...list]}
        compare={1}
        format={(v) => f(v, 3)}
        unit="×"
      />
      <Metrics
        items={[
          ["앞 공간", f(z.rho * gain, 3), "배"],
          ["뒤 최대", f(largest.rho * gain, 3), "배"],
          ["뒤 최대인 칸의 두께", f(largest.gap, 3), "mm"],
          ["기체의 에너지 비율", pct(z.gas_share)],
        ]}
      />
      <p className={s.status} aria-live="polite">
        {z.rho * gain <= 1
          ? "앞쪽에서 전자가 늘어나기 어렵습니다."
          : largest.rho * gain >= 1
            ? "뒤쪽에서도 전자가 늘 수 있어 두 영역의 경쟁을 확인해야 합니다."
            : "앞에서 배율이 1을 넘고 뒤에서는 모두 1 미만입니다."}{" "}
        같은 γ 가정입니다. 앞이 1을 넘기려면 γ가 {f(100 / z.rho)}%보다 커야 합니다. 뒤에서 처음 1에 닿는 γ는{" "}
        {largest.rho === 0 ? "이 표본으로 정할 수 없습니다" : f(100 / largest.rho) + "%입니다"}.
      </p>
    </div>
  );
}
export function Summary() {
  return (
    <>
      <p>
        한 장을 가운데 놓은 조건에서는 기본 계산과 구역 수를 늘린 대조 모두 뒤쪽의 배율이 1보다 작습니다. 막은
        양쪽에 한 장씩 필요합니다. 막이 젖거나 오염되거나 쳐지면 이 결과를 그대로 적용할 수 없습니다.
      </p>
      <Grid
        heads={["−70 pC · γ 3% · 20 Torr", "앞 배율", "뒤 최대", "앞 전위 폭 V"]}
        rows={(
          [
            ["open", "base", "칸막이 없음"],
            ["s500", "base", "0.50 mm 지점"],
            ["s750", "base", "0.75 mm 지점"],
            ["s975", "base", "가운데 한 장"],
            ["s975", "refine", "가운데 · 구역 증가"],
            ["s975", "long", "가운데 · 긴 비행"],
            ["fine125", "base", "가운데 · 격자 0.125"],
            ["fine100", "base", "가운데 · 격자 0.1"],
            ["n3", "base", "균등하게 세 칸"],
            ["n4", "base", "균등하게 네 칸"],
          ] as [Key, string, string][]
        ).map(([k, t, label]) => {
          const { z } = result(k, 70, 0, 20, t);
          return [label, f(z.rho * 0.03, 3), f(z.max_rear * 0.03, 3), f(z.peak, 1)];
        })}
      />
      <p className={s.quiet}>
        앞 {front.length}조건, 뒤 {back.length}공간을 따로 계산했습니다. 시작 전자는 모두{" "}
        {num([...front, ...back].reduce((a, r) => a + r.n, 0))}개입니다. 앞 표와 같은 단면도 난수열을 바꿔
        다시 계산했으므로 약간 다릅니다. 오른쪽 끝단이나 구멍을 통한 전자의 이동은 다루지 않았습니다.
      </p>
      <p>
        <Download file="metal-dividers.csv">격막 앞쪽 CSV</Download>
        {" · "}
        <Download file="metal-dividers-rear.csv">격막 뒤 각 칸 CSV</Download>
      </p>
    </>
  );
}
