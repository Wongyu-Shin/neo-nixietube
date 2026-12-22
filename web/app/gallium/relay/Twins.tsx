"use client";
import { useState, useEffect, useRef } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, f, num, inks, short } from "../charts";
import { paths, find, curves, type Key, checked, compare, names, singleNames } from "./model";
export function Twins() {
  const [key, set] = useState<Key>("pair-0"),
    [j, read] = useState(28);
  const t = find(key),
    a = curves[key],
    i = Math.min(j, a.t.length - 1);
  const pick = (v: string) => {
    const z = v as Key;
    set(z);
    read(curves[z].light.indexOf(Math.max(...curves[z].light)));
  };
  const common = { x: a.t, marker: i, cursor: read, unit: "µs" };
  return (
    <div className={s.plot}>
      <h3>방울과 두 유리의 전하를 각각 따라가기</h3>
      <Choice name="양면 방전 경로" options={paths} value={key} onChange={pick} />
      <p className={s.quiet}>
        위아래 각 {t.q} pC · 네온 {t.p} Torr · γ {f(t.gamma * 100, 0)}% · 난수 시작값 {t.seed}
      </p>
      <Trace
        {...common}
        series={[
          { name: "밑면에 더해진 양전하", values: a.lower.map((v) => v + t.q) },
          { name: "윗면에서 줄어든 양전하", values: a.upper.map((v) => t.q - v) },
        ]}
        label="두 유리의 순전하 변화 · pC"
        baseline={0}
      />
      <Trace
        {...common}
        series={[
          { name: "기체 속 양전하 수", values: a.ions },
          { name: "직전 구간의 직접 3p 들뜸", values: a.light },
        ]}
        label="개수 · 마지막 구간은 1 µs 미만일 수 있음"
      />
      <Range
        name="양면 관측 시각"
        min={0}
        max={a.t.length - 1}
        value={i}
        format={(n) => f(a.t[n], 2)}
        unit="µs"
        onChange={read}
      />
      <Metrics
        items={[
          ["아래 유리", f(a.lower[i], 4), "pC"],
          ["위 유리", f(a.upper[i], 4), "pC"],
          ["금속 방울", f(a.metal[i], 5), "pC"],
          ["기체 속 양전하", num(a.ions[i]), "개"],
        ]}
      />
      <p className={s.status}>
        처음 지정한 두 네모 안에만 남은 순전하는 아래 {f(a.below[i], 4)} pC, 위 {f(a.above[i], 4)} pC입니다.
        그 밖에도 전하가 쌓여 판 전체의 값과 약간 다릅니다.
      </p>
      <Trace
        {...common}
        series={[
          { name: "모든 전하를 넣고 푼 차이", values: a.volts },
          { name: "기체 전하 제거", values: a.reduced },
        ]}
        label="아랫면 최저와 윗면 최고 전위의 차 · V"
        floor={Math.min(...a.volts, ...a.reduced) - 0.01}
      />
      <Metrics
        items={[
          ["전위 차", f(a.volts[i], 2), "V"],
          ["최대 국소 변화", f(a.space[i], 3), "V"],
          ["줄어든 에너지", short(t.initial_pJ - a.energy[i]), "pJ"],
          ["직전 구간의 들뜸", num(a.light[i]), "개"],
        ]}
      />
    </div>
  );
}
export function Recheck() {
  const [key, set] = useState("pair"),
    [v, select] = useState(1);
  const ref = useRef<HTMLCanvasElement>(null);
  const { t, a, counts, change } = compare(key);
  const legend = ["둘 다 미도달", "갱신할 때만 도달", "고정할 때만 도달", "둘 다 도달"];
  const colors = ["#364050", inks[0], inks[2], inks[1]];
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.fillStyle = "#0d1116";
    g.fillRect(0, 0, 1000, 300);
    change.forEach((z, i) => {
      const x = (i % 50) * 20,
        y = Math.floor(i / 50) * 18;
      g.fillStyle = ["#364050", inks[0], inks[2], inks[1]][z];
      g.fillRect(x + 2, y + 4, 16, 14);
      if (i === v - 1) {
        g.strokeStyle = "#fff";
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + 3, 18, 16);
      }
    });
  }, [change, v]);
  const stamp = (n: number) => (n > 0 ? n / 2 + " µs" : n === 0 ? "미결" : "소멸");
  return (
    <div className={s.plot}>
      <h3>같은 출발 번호를 짝지어 비교합니다</h3>
      <Choice
        name="전기장을 갱신할 조건"
        value={key}
        onChange={set}
        options={Object.fromEntries(checked.map((z) => [z.name, names[z.name] ?? singleNames[z.name]]))}
      />
      <canvas
        ref={ref}
        className={css.slice}
        width={1000}
        height={300}
        role="img"
        aria-label="둘 다 도달하거나 한쪽에서만 도달한 시행 및 둘 다 미도달한 시행 800개"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          select(
            Math.max(
              1,
              Math.min(
                16 * 50,
                1 +
                  Math.floor(((e.clientX - b.left) / b.width) * 50) +
                  50 * Math.min(15, Math.floor((((e.clientY - b.top) / b.height) * 300) / 18)),
              ),
            ),
          );
        }}
      />
      <div className={s.legend}>
        {legend.map((z, i) => (
          <span key={z}>
            <i style={{ background: colors[i], height: 9 }} />
            {z} {counts[i]}
          </span>
        ))}
      </div>
      <Range name="대조할 출발 번호" min={1} max={800} value={v} onChange={select} unit="번째" />
      <p className={s.status}>
        난수 시작값 {30107 + 14731 * (v - 1)} · 처음 전기장 고정 시 {stamp(a.flags[v - 1])}, 갱신 시{" "}
        {stamp(t.flags[v - 1])}
      </p>
      <Metrics
        items={[
          ["고정 시 도달", t.frozen.k, "회"],
          ["갱신 시 도달", t.updated.k, "회"],
          ["판정이 다른 경우", t.changed, "회"],
          ["이전 단계 최대 변화", f(t.peak * 1000, 3), "mV"],
        ]}
      />
      <p className={s.quiet}>
        도달·소멸·종료 판정 전에 새로 푼 전위와 최초 전위의 최대 차이를 기록했습니다. 전압 차이가 작아도 일부
        충돌 이력은 달라집니다. 미도달에는 관찰이 끝났을 때 입자가 남은 경우도 포함됩니다.
      </p>
    </div>
  );
}
