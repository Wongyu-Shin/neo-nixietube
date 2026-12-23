"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import { f, Switch } from "../tilt/Chart";
import { sag } from "../core/budget";
import { evaluate } from "./math";
import data from "./selection.json";
import s from "../loupe/loupe.module.css";
import styles from "./stagger.module.css";
import c from "../core/slate.module.css";
const objectives = { score: "반대 부호 판별", zero: "한 부호의 상한" };
const centers = Array.from({ length: 13 }, (_, i) => i);
const widths = Array.from({ length: 9 }, (_, i) => 4 + i * 2);
const fmt = (x: number) => (Math.abs(x) > 1e4 ? x.toExponential(2) : f(x, 3));
export default function Matrix() {
  const [mode, goal] = useState<keyof typeof objectives>("score");
  const [index, look] = useState(data.findIndex((v) => v.c === 5 && v.d === 10));
  const [shift, cut] = useState(1),
    [spread, change] = useState(2),
    [ratio, multiply] = useState(1);
  const [tilt, angle] = useState(0.04),
    [offset, bias] = useState(20),
    [tension, adjust] = useState(0.3);
  const [noise, setN] = useState(0.1),
    [energy, setE] = useState(130);
  const rows = data.map((v, i) => {
    const m = sag(tension, offset / 1000, tilt, 0.3, v.mount);
    const res = evaluate(v, shift, spread, 10, ratio, energy, noise);
    const rank = mode === "score" ? res.worst : -res.zero;
    return { i, v, res, m, ok: Math.min(m.bore, m.inside) > 0, rank };
  });
  const eligible = rows.filter((r) => r.ok).sort((a, b) => b.rank - a.rank);
  const best = eligible[0];
  const { v, res, m, ok } = rows[index];
  const active = mode === "score";
  function color(i: number) {
    const k = eligible.findIndex((r) => r.i === i);
    if (k === -1) return "#342932";
    const x = 1 - k / Math.max(1, eligible.length - 1);
    return "hsl(" + (226 - 69 * x) + " " + (32 + 27 * x) + "% " + (19 + 53 * x * x) + "%)";
  }
  const px = (x: number) => 320 + 10 * x;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 선의 노출 구간 고르기</b>
        <span>맨유리 · 13 × 9 조건</span>
      </div>
      <Switch name="판독 목표" value={mode} options={objectives} change={goal} />
      <p className={s.note}>
        가로는 중심에서 각 창까지의 거리 c, 세로는 노출 길이 d입니다. 단위는 모두 mm입니다.{" "}
        {active ? "여유가 큰 순서" : "상한이 작은 순서"}로 밝게 표시합니다. 사선은 기계적 여유가 없는
        경우입니다.
      </p>
      <div className={styles.caps}>
        <span>후순위</span>
        <i />
        <span>우선 검토</span>
      </div>
      <div className={styles.scroll}>
        <div className={styles.map}>
          <span>d／c</span>
          {centers.map((x) => (
            <span key={x}>{x}</span>
          ))}
          {widths.flatMap((w, j) => [
            <span key={"v" + w}>{w}</span>,
            ...centers.map((a) => {
              const i = 13 * j + a,
                r = rows[i];
              const name = "중심 " + a + " mm, 길이 " + w + " mm";
              return (
                <button
                  key={i}
                  aria-label={name}
                  data-ok={r.ok}
                  title={name + " · " + fmt(active ? r.res.worst : r.res.zero) + " pC"}
                  aria-pressed={index === i}
                  onClick={() => look(i)}
                  style={{ backgroundColor: color(i) }}
                />
              );
            }),
          ])}
        </div>
      </div>
      <div className="picks">
        <button onClick={() => look(data.findIndex((z) => z.c === 5 && z.d === 10))}>10 mm 기준형</button>
        <button onClick={() => look(data.findIndex((z) => z.c === 4 && z.d === 18))}>겹친 18 mm</button>
        <button disabled={!best} onClick={() => best && look(best.i)}>
          현재 1위 선택
        </button>
      </div>
      <p className={s.note}>
        {best ? (
          <>
            현재 1위는 c = {best.v.c}, d = {best.v.d} mm로 {active ? "최소 여유" : "한 부호 상한"}가{" "}
            {fmt(active ? best.res.worst : best.res.zero)} pC입니다.
            {active && best.rank <= 0 && " 어느 배치에서도 전 구간을 판별할 수 없습니다."}
          </>
        ) : (
          "두 간격을 모두 유지한 배치가 없습니다. 정렬 또는 장력을 확인하세요."
        )}
      </p>
      <svg
        className={styles.wave}
        role="img"
        aria-label="창 위치에 따라 달라지는 가는 선과 굵은 관의 길이"
        viewBox="0 0 640 178"
      >
        {[-25, -15, -5, 0, 5, 15, 25].map((x) => (
          <g key={x}>
            <path d={"M" + px(x) + ",8v133"} stroke="#304251" strokeDasharray={x ? "3 4" : ""} />
            <text x={px(x)} y={162} fill="#bfd1e3" textAnchor="middle" fontSize={16}>
              {x}
            </text>
          </g>
        ))}
        {[-1, 1].map((j, i) => {
          const start = px(j * v.c - v.d / 2),
            end = px(j * v.c + v.d / 2);
          return (
            <g key={j} transform={"translate(0 " + (45 + 64 * i) + ")"} fill="#8493a3">
              <rect x={46} y={-10} height={20} width={start - 46} rx={2} />
              <rect x={end} y={-10} height={20} width={594 - end} rx={2} />
              <rect x={start} y={-3} height={6} width={end - start} fill={i ? "#fa905e" : "#47c4fc"} />
              <g fill="#eef7fb" fontSize={16}>
                <text x={15} y={6}>
                  {i ? "B" : "A"}
                </text>
                <text x={(end + start) / 2} y={-15} textAnchor="middle">
                  {j * v.c - v.d / 2} ~ {j * v.c + v.d / 2} mm
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <Metrics
        items={[
          ["선택한 c · d", v.c + " · " + v.d, "mm"],
          ["부호 판정 여유", fmt(res.worst), "pC"],
          ["한 부호 상한", fmt(res.zero), "pC"],
        ]}
      />
      <Grid
        heads={["계산 항목", "선택한 배치"]}
        rows={[
          ["가정한 경계 위치에서 A / B", fmt(res.y[0]) + " / " + fmt(res.y[1]) + " pC"],
          ["경계 위치를 옮길 때 여유", res.sweep.map(fmt).join(" · ") + " pC"],
          ["가운데 10 mm에서 가장 낮은 합감도", f(res.m, 5)],
          ["필요한 황동관 길이", v.mount + 5 + " mm 2개, " + (55 - v.c - v.d / 2) + " mm 2개"],
          ["긴 쪽 외팔 길이 / 처짐", v.mount + " mm / " + f(m.cantilever * 1000, 2) + " µm"],
          ["유리와 관 / 관과 선 사이 여유", f(m.bore * 1000, 2) + " / " + f(m.inside * 1000, 2) + " µm"],
        ]}
      />
      <p className={c.result} data-alert={!ok || (active && res.worst <= 0)}>
        {!ok
          ? "지정한 정렬과 장력으로 간격을 보장할 수 없습니다."
          : active
            ? res.worst > 0
              ? "지정한 모든 경계에서 A는 양수, B는 음수여야 합니다."
              : "이 조건에서는 뒤쪽 A 양수와 앞쪽 B 음수를 모든 경계에서 보장할 수 없습니다."
            : "두 채널이 모두 0이고 벽 전하가 한 부호라면 가운데 10 mm에 남은 양은 위 상한 이내입니다."}
      </p>
      <div className={s.two}>
        {active && (
          <>
            <Range name="부호가 바뀔 때 방울 중심" value={shift} min={-6} max={6} onChange={cut} unit="mm" />
            <Range name="시험할 경계의 좌우 폭" value={spread} min={0} max={6} onChange={change} unit="mm" />
            <Range
              name="두 번째 밀도의 크기"
              value={ratio}
              step={0.1}
              min={0}
              max={3}
              onChange={multiply}
              unit="µC/m²"
            />
          </>
        )}
        <Range name="허용 판독 오차" value={noise} min={0} max={2} step={0.01} unit="pC" onChange={setN} />
        <Range name="전기장 에너지 한도" value={energy} min={1} max={800} unit="µJ" onChange={setE} />
        <Range name="중심과 휨 오차" value={offset} min={0} max={100} unit="µm" onChange={bias} />
        <Range name="관이 기운 각" value={tilt} min={0} max={0.16} step={0.005} unit="°" onChange={angle} />
        <Range name="중심선 장력" value={tension} min={0} max={0.8} step={0.01} unit="N" onChange={adjust} />
      </div>
      <div className="picks">
        <button
          onClick={() => {
            cut(1);
            change(2);
            multiply(1);
            setN(0.1);
            setE(130);
            bias(20);
            angle(0.04);
            adjust(0.3);
            goal("score");
            look(data.findIndex((z) => z.c === 5 && z.d === 10));
          }}
        >
          기본 조건 복원
        </button>
      </div>
    </div>
  );
}
