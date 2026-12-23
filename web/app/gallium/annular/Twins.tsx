"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";
import a from "./annular.module.css";
import { Trace, f, pct, inks } from "../charts";
import { cases, radii, fine, gamma, labels, variants, comparison, loop } from "./model";

function PrintMap({ values, name, i, j }: { values: number[]; name: string; i: number; j: number }) {
  return (
    <svg
      viewBox="0 0 272 288"
      className={a.drawing}
      role="img"
      aria-label={name + "의 전하 밀도와 강조한 구역"}
    >
      <g transform="translate(136 143)">
        <circle r={120} fill="#080c12" />
        {values.map((v, k) => (
          <g key={k}>
            <circle r={10 * k + 5} fill="none" stroke={inks[i]} strokeWidth={10} strokeOpacity={v / 4} />
            <circle r={10 * k + 10} stroke="#f3e4d2" strokeWidth=".6" strokeOpacity=".18" fill="none" />
          </g>
        ))}
        {[j, j + 1].map(
          (k) =>
            k > 0 && (
              <circle key={k} r={10 * k} fill="none" stroke="white" strokeWidth="1.3" strokeDasharray="3 2" />
            ),
        )}
        <path d={"M" + (j * 10 + 5) + " 0H129"} stroke="white" strokeWidth=".7" />
        <circle cx={10 * j + 5} r={2.6} fill="white" />
      </g>
      <text x="14" y="18" style={{ fill: inks[i] }}>
        {name}
      </text>
      <text x="136" y="282" textAnchor="middle">
        {f((values[j] * 40) / (Math.PI * 1.56 ** 2), 2) + " µC/m²"}
      </text>
    </svg>
  );
}

export function Twins() {
  const [i, select] = useState(8),
    [j, point] = useState(8),
    c = cases[i],
    two = !!(i % 2);
  return (
    <div className={s.plot}>
      <div className={p.two}>
        <Choice
          name="국소 전하 밀도 상한"
          value={String(Math.floor(i / 2))}
          options={Object.fromEntries([1, 1.5, 2, 3, 4].map((v, k) => [k, "평균의 " + v + "배"]))}
          onChange={(v) => select(2 * Number(v) + Number(two))}
        />
        <Choice
          name="동일해야 하는 관측"
          value={String(i % 2)}
          options={{ 0: "중심 높이 2 mm · 세 신호", 1: "1.1과 2 mm · 여섯 신호" }}
          onChange={(v) => select(i - (i % 2) + Number(v))}
        />
      </div>
      <div className={a.pair}>
        {c.density.map((v, k) => (
          <PrintMap key={k} values={v} name={k ? "B" : "A"} i={k} j={j} />
        ))}
      </div>
      <Range
        name="밀도를 읽을 구역"
        value={j}
        min={0}
        max={11}
        format={(u) => f(radii[u]) + " ~ " + f(radii[u + 1])}
        unit="mm"
        onChange={point}
      />
      <Metrics
        items={[
          ["A의 축 전위차", f(c.axis[0]), "V"],
          ["B의 축 전위차", f(c.axis[1]), "V"],
          ["두 전위차의 차이", f(Math.abs(c.diff)), "V"],
        ]}
      />
      <Grid
        heads={["높이 2 mm", "A", "B"]}
        rows={[
          ...labels.map((w, l) => [w + " · pC", ...c.signal.map((v) => f(v[l], 6))]),
          ["흰 구역에 든 전하의 크기", ...c.pair.map((v) => f(v[j] * 40, 3) + " pC")],
        ]}
      />
      <p className="hint">
        밝기는 전하 밀도의 크기입니다. 흰 점선이 선택한 구역을 둘러쌉니다. 총전하 −40 pC로 고정했습니다.{" "}
        {two
          ? "높이를 추가해 두 분포를 새로 찾았습니다. 아래 두 실험은 처음의 A와 B를 사용합니다."
          : "상한이 평균과 같으면 고르게 분포할 수밖에 없습니다. 아래 두 실험의 기준은 평균의 4배입니다."}
      </p>
    </div>
  );
}
export function Height() {
  const [i, move] = useState(fine.findIndex((t) => t.d === 2)),
    [e, set] = useState(10);
  const { t, largest, pass, channel } = comparison(i, e);
  return (
    <div className={s.plot}>
      <Trace
        x={fine.map((v) => v.d)}
        series={labels.map((name, k) => ({ name, values: fine.map((v) => Math.abs(v.delta[k])) }))}
        label="방울 중심 높이에 따른 두 분포의 신호 차의 절댓값, fC"
        unit="mm"
        ticks={[1.1, 1.5, 2, 2.5, 3, 3.5, 4]}
        marker={i}
        cursor={move}
        dots
        baseline={2 * e}
      />
      <Range
        name="반례 실험의 중심 높이"
        value={i}
        min={0}
        max={fine.length - 1}
        format={(j) => f(fine[j].d, 3)}
        unit="mm"
        onChange={move}
      />
      <div className="picks">
        {[1.1, 1.125, 1.15, 2].map((d) => (
          <button key={d} aria-pressed={d === t.d} onClick={() => move(fine.findIndex((v) => v.d === d))}>
            {d} mm
          </button>
        ))}
      </div>
      <Range
        name="비교할 때 각 신호의 총오차"
        value={e}
        max={25}
        min={0}
        step={0.5}
        unit="fC"
        onChange={set}
      />
      <div className={p.result} data-side={Number(pass)}>
        <strong>{pass ? "구별 가능" : "오차 구간이 겹침"}</strong>
        <output>{f(largest, 3)} fC</output>
        <span>
          차이가 가장 큰 {labels[channel]}에서 {f(2 * e, 1)} fC보다 커야 합니다. 유리와 방울 사이 최단 거리는{" "}
          {f(t.d - 0.98, 3)} mm입니다.
        </span>
      </div>
      <Grid
        heads={["측정량", "A", "B", "A − B"]}
        rows={[
          ...labels.map((w, l) => [
            w + " · pC",
            ...t.signal.map((v) => f(v[l], 5)),
            f(t.delta[l], 4) + " fC",
          ]),
          ["축 전위차 · V", ...t.axis.map((x) => f(x)), f(t.axis[0] - t.axis[1]) + " V"],
        ]}
      />
    </div>
  );
}
export function Return() {
  const [sign, reverse] = useState(1),
    [k, choose] = useState(2),
    [all, extend] = useState(false),
    [r, grid] = useState(0);
  const data = loop(r, sign, all, k);
  return (
    <div className={s.plot}>
      <div className={p.two}>
        <Choice
          name="방울에 준 전하"
          value={String(sign)}
          options={{ 1: "+40 pC", "-1": "−40 pC" }}
          onChange={(x) => reverse(+x)}
        />
        <Choice
          name="전자 하나를 방출할 확률"
          value={String(k)}
          options={Object.fromEntries(gamma.map((g, i) => [i, pct(g, 1)]))}
          onChange={(x) => choose(+x)}
        />
        {sign > 0 ? (
          <Choice
            name="이온이 전자를 꺼낼 수 있는 곳"
            value={String(+all)}
            options={{ 0: "전하가 있는 구역만", 1: "유리 바닥 전체" }}
            onChange={(x) => extend(Boolean(+x))}
          />
        ) : (
          <p>금속 구면 전체에서 방출을 허용합니다.</p>
        )}
        <Choice
          name="다시 계산한 격자"
          value={String(r)}
          options={Object.fromEntries(variants.map((v, i) => [i, v]))}
          onChange={(x) => grid(+x)}
        />
      </div>
      {data.map((v, i) => (
        <div key={i} className={a.bar}>
          <strong style={{ color: inks[i] }}>{i ? "B" : "A"}</strong>
          <div>
            <span
              style={{
                background: inks[i],
                width: (100 * v.ratio) / Math.max(1.2, ...data.map((w) => 1.03 * w.high)) + "%",
              }}
            />
            <i style={{ left: 100 / Math.max(1.2, ...data.map((w) => 1.03 * w.high)) + "%" }} />
          </div>
          <output>{f(v.ratio, 3)}</output>
        </div>
      ))}
      <Grid
        heads={["세대 배율 γρ", "A", "B"]}
        rows={[
          ["표본 오차 95% 구간", ...data.map((v) => f(v.low, 3) + " ~ " + f(v.high, 3))],
          [
            "구간과 1의 관계",
            ...data.map((v) => (v.low > 1 ? "전체가 위" : v.high < 1 ? "전체가 아래" : "1 포함")),
          ],
          ["배율이 1이 되는 γ", ...data.map((v) => pct(v.cut, 3))],
          ["6세대까지 이어질 확률", ...data.map((v) => pct(v.p, 3))],
        ]}
      />
      <p className="hint">
        흰 선은 한 세대에 평균적으로 다음 세대 하나가 이어지는 경계입니다. 6세대 확률은 첫 전자가 이미
        나왔다는 조건에서 계산합니다. γ가 바뀌면 판정도 달라집니다.
      </p>
    </div>
  );
}
