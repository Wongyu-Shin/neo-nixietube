"use client";
import { useEffect, useRef, useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Bars, f, num, pct, inks } from "../charts";
import { crossed, independent, type Sample } from "./model";

function GridSeeds({ data, t }: { data: Sample; t: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.fillStyle = "#0d1117";
    g.fillRect(0, 0, 1000, 296);
    data.flags.forEach((v, i) => {
      g.fillStyle = v < 0 ? "#2f3b47" : v === 0 ? inks[2] : v > t * 2 ? "#795342" : inks[0];
      g.fillRect(2 + 20 * (i % 50), 3 + 18 * Math.floor(i / 50), 16, 14);
    });
  }, [data, t]);
  return (
    <canvas
      ref={ref}
      className={css.slice}
      role="img"
      aria-label="한 칸이 시작 전자 하나인 800회 분포. 왼쪽 위부터 행마다 50개입니다."
      width={1000}
      height={296}
    />
  );
}
export function Histories({
  samples,
  labels,
  title,
}: {
  samples: Sample[];
  labels: Record<string, string>;
  title: string;
}) {
  const [key, set] = useState(samples[0].name),
    [t, clock] = useState(120),
    [n, count] = useState(1);
  const data = samples.find((a) => a.name === key)!;
  const extent = crossed(data, t);
  const hit = independent(extent, data.n, n);
  return (
    <div className={s.plot}>
      <h3>{title}</h3>
      <Choice
        name="한 전자로 시작할 조건"
        options={Object.fromEntries(samples.map((z) => [z.name, labels[z.name]]))}
        value={key}
        onChange={set}
      />
      <p className={s.quiet}>
        아랫면 {f(-data.q, 2)} pC ·{" "}
        {"ratio" in data && typeof data.ratio === "number" && <>윗면 {f(data.ratio * data.q, 2)} pC · </>}방울
        중심 x = {data.x} mm · 네온 {data.p} Torr · γ {pct(data.gamma, 0)}
      </p>
      <GridSeeds data={data} t={t} />
      <div className={s.legend}>
        {[
          [inks[0], "선택 시각까지 도달"],
          ["#795342", "이후 도달"],
          ["#647289", "끝내 소멸"],
          [inks[2], "마지막에도 추적 중"],
        ].map(([color, name]) => (
          <span key={name}>
            <i style={{ background: color, height: 9 }} />
            {name}
          </span>
        ))}
      </div>
      <Range name="도달 판정 시각" value={t} onChange={clock} min={0} max={120} step={0.5} unit="µs" />
      <Metrics
        items={[
          [`${f(t, 1)} µs 안에`, extent, "/ 800"],
          ["120 µs 안에", data.k, "회"],
          ["소멸", data.stop, "회"],
          ["미결", data.uncertain, "회"],
        ]}
      />
      <p>
        120 µs까지의 도달 비율은 {pct(data.k / data.n, 2)}입니다. 95% 윌슨 구간은 {pct(data.interval[0], 2)} ~{" "}
        {pct(data.interval[1], 2)}입니다.{" "}
        {data.median === null
          ? "도달한 경로가 없습니다."
          : `도달한 경로의 가운데 시간은 ${data.median} µs입니다.`}{" "}
        한 칸마다 출발점과 충돌 이력을 다시 뽑았습니다. 회색·보라색은 끝 시각 기준 분류입니다.
      </p>
      <Range name="독립된 출발 기회" value={n} onChange={count} min={1} max={50} unit="회" />
      <p className={s.status} aria-live="polite">
        관측 비율을 그대로 p로 두면 {n}번의 기회 중 한 번 이상 {t} µs 안에 도달할 값은 {pct(hit, 2)}입니다. 1
        − (1 − p)ⁿ을 썼습니다. 동시에 출발한 전자가 서로 영향을 주거나 같은 전하를 소비하면 독립이라는 가정이
        깨집니다.
      </p>
      <details>
        <summary>조건별 도달 수 전체 보기</summary>
        <Bars
          rows={samples.map((z) => ({
            name: labels[z.name],
            v: crossed(z, t),
            color: z.name === key ? inks[0] : inks[1],
          }))}
          limit={Math.max(1, ...samples.map((z) => z.k))}
          format={num}
          unit="회"
        />
      </details>
    </div>
  );
}
