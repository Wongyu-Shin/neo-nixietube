"use client";
import { useState, useMemo, useEffect } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, f, inks } from "../charts";
import { base } from "../../lab/ui";
import {
  type Band,
  type Spot,
  plane,
  twins,
  clock,
  errors,
  bends,
  samples,
  labels,
  both,
  decode,
  stokes,
  analyzers,
  estimate,
  schedule,
} from "./model";
import data from "../edge.json";
function useMap(key: string) {
  const [buf, save] = useState<{ key: string; d?: Int32Array }>();
  useEffect(() => {
    const task = new AbortController();
    fetch(base + "/optics/edge-" + key + ".bin", { signal: task.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return decode(await r.arrayBuffer());
      })
      .then((d) => {
        if (!task.signal.aborted) save({ key, d });
      })
      .catch(() => {
        if (!task.signal.aborted) save({ key });
      });
    return () => task.abort();
  }, [key]);
  return buf?.key === key ? (buf.d ?? null) : undefined;
}
function show(v: Band | null) {
  return v ? (v.clipped ? "범위 끝에 닿음" : f(v.lo, 2) + " ~ " + f(v.hi, 2)) : "일치 없음";
}
function message(d: Int32Array | null | undefined) {
  return d === null
    ? "표를 열지 못했습니다. 연결을 확인하고 다시 불러오세요."
    : "계산표를 불러오고 있습니다.";
}
export function Diagram() {
  const [r, R] = useState(6),
    [gap, G] = useState(3);
  const a = plane.filter((z) => z.g === gap && z.r >= 4.66 && z.r <= 4.6951);
  const z = a[r];
  const dry = plane[0];
  const X = (q: number) => 64 + q * 4950,
    Y = (u: number) => 35 + (0.19 - u) * 735;
  const line = (t: Spot) => X(t.q) + "," + Y(t.u);
  const four = analyzers(z);
  const gaps = [0, 1, 2, 3, 5];
  return (
    <div className={s.plot}>
      <h3>밝기를 두 방향의 차이로 바꾸기</h3>
      <div className="picks">
        {gaps.map((k) => (
          <button key={k} aria-pressed={gap === k} onClick={() => G(k)}>
            틈 {k} nm
          </button>
        ))}
      </div>
      <svg
        className={p.drawing}
        viewBox="0 0 650 330"
        role="img"
        aria-label="틈마다 반지름에 따라 달라지는 두 정규화 편광 신호"
      >
        <defs>
          <clipPath id="polar-axis">
            <rect x="50" y="35" width="570" height="247" />
          </clipPath>
        </defs>
        {[0.15, 0.1, 0.05, 0, -0.05, -0.1].map((u) => (
          <g key={u}>
            <path d={"M50 " + Y(u) + "h570"} stroke="#394252" />
            <text x="46" y={Y(u) + 5} textAnchor="end">
              {f(u)}
            </text>
          </g>
        ))}
        {[0, 0.02, 0.04, 0.06, 0.08, 0.1].map((q) => (
          <g key={q}>
            <path d={"M" + X(q) + " 35v247"} stroke="#394252" />
            <text x={X(q)} y="305" textAnchor="middle">
              {f(q)}
            </text>
          </g>
        ))}
        <text x="60" y="19">
          u
        </text>
        <text x="607" y="305">
          q
        </text>
        <g clipPath="url(#polar-axis)">
          {gaps.map((g, j) => (
            <polyline
              key={g}
              points={plane
                .filter((t) => t.g === g)
                .map(line)
                .join(" ")}
              opacity={gap === g ? 1 : 0.35}
              fill="none"
              stroke={inks[j]}
              strokeWidth={gap === g ? 3 : 1.5}
            />
          ))}
          <circle cx={X(dry.q)} cy={Y(dry.u)} r="4.5" fill="#fff" />
          <circle
            cx={X(z.q)}
            cy={Y(z.u)}
            r="7"
            stroke="white"
            strokeWidth="2"
            fill={inks[gaps.indexOf(gap)]}
          />
        </g>
      </svg>
      <p className="hint">
        왼쪽 위 흰 점에서 출발합니다. 틈이 일정하면 금속이 더 많은 반사점을 덮을수록 한 선을 따라 이동합니다.
        화면은 4.689 mm 부근을 확대한 그림입니다.
      </p>
      <Range
        name="금속의 반지름"
        min={0}
        max={a.length - 1}
        value={r}
        onChange={R}
        step={1}
        unit="µm"
        format={(n) => String(Math.round(a[n].r * 1000))}
      />
      <Metrics
        items={[
          ["q", f(z.q, 5)],
          ["u", f(z.u, 5)],
          ["빈판 대비 도착량", f((100 * z.through) / dry.through, 2), "%"],
        ]}
      />
      <Grid heads={["0°", "45°", "90°", "135°"]} rows={[four.map((v) => v.toLocaleString("ko-KR"))]} />
      <p className="hint">
        마주 보는 각도 쌍마다 합을 백만으로 맞췄습니다. 반지름은 계산한 표본에 맞춰 움직입니다.
      </p>
    </div>
  );
}

const variants: Record<string, string> = {
  nominal: "4.689 mm · 기준",
  thick: "유리 +1 µm",
  thin: "유리 −1 µm",
  up: "법선각 +0.03°",
  down: "법선각 −0.03°",
  broad: "광점 폭 +5 µm",
  fan: "가로 각도 폭 +0.05°",
  shift: "광점 위치 +5 µm",
  right: "중심 +5 µm",
  left: "중심 −5 µm",
};
export function Inverse() {
  const [key, K] = useState("near"),
    [err, E] = useState(0.001),
    [t, T] = useState("nominal");
  const d = useMap(key);
  const v = errors.find((a) => a.key === t)!;
  const [nums, N] = useState<string[]>(analyzers(v).map(String));
  const measured = useMemo(() => {
    if (!d) return;
    try {
      if (nums.some((x) => !x.trim())) throw Error("네 광량을 모두 입력하세요.");
      const z = stokes(nums.map(Number));
      return { ...z, band: estimate(d, z, err) };
    } catch (e) {
      return (e as Error).message;
    }
  }, [d, err, nums]);
  const offset =
    d &&
    both(
      ...(["right", "left"].map((n) => estimate(d, errors.find((r) => r.key === n)!, err)) as [
        Band | null,
        Band | null,
      ]),
    );
  return (
    <div className={s.plot}>
      <h3>측정한 네 광량이 허용하는 범위</h3>
      <div className={p.two}>
        <Choice name="허용한 공기층과 산화막" options={labels} value={key} onChange={K} />
        <Choice
          name="교란 예시 불러오기"
          options={variants}
          value={t}
          onChange={(name) => {
            T(name);
            N(analyzers(errors.find((q) => q.key === name)!).map(String));
          }}
        />
      </div>
      <div className={s.panes}>
        {[0, 45, 90, 135].map((ang, j) => (
          <label key={ang} className={s.range}>
            {ang}° 광량
            <input
              aria-label={ang + "° 광량"}
              type="number"
              min={0}
              step="any"
              value={nums[j]}
              onChange={(e) => N(nums.map((u, i) => (j === i ? e.target.value : u)))}
            />
          </label>
        ))}
      </div>
      <div className="picks">
        <button onClick={() => N(analyzers(v).map(String))}>예시 원본</button>
        <button onClick={() => N(analyzers({ q: v.cq, u: v.cu }).map(String))}>빈 유리 변화 빼기</button>
      </div>
      <Range
        name="각 편광 차이의 오차 한도"
        min={0}
        max={0.01}
        step={0.0001}
        value={err}
        onChange={E}
        format={(n) => "±" + f(n, 4)}
      />
      <div aria-live="polite">
        {typeof measured === "object" ? (
          <>
            <Metrics
              items={[
                ["q", f(measured.q, 6)],
                ["u", f(measured.u, 6)],
                ["남은 칸", measured.band?.count ?? 0],
              ]}
            />
            <div className={p.result}>
              <strong>반지름 µm</strong>
              <output>{show(measured.band)}</output>
              <span>중심이 고정됐다고 가정 · 0.25 µm 단위</span>
            </div>
          </>
        ) : (
          <p className={s.warn}>{measured ?? message(d)}</p>
        )}
      </div>
      <p className="hint">
        예시 원본은 선택한 교란을 넣어 다시 계산한 값입니다. 빈 유리 변화 빼기는 그 예시에서 방울이 없을 때의
        q, u 차이를 뺍니다. 사용자가 적은 값은 두 버튼 모두 덮어씁니다.
      </p>
      {d && (
        <details>
          <summary>다른 쪽에서도 동시에 재면 중심 이동을 알 수 있을까</summary>
          <p>
            고정된 두 광점 사이로 방울의 중심만 5 µm 이동시켰습니다. 오른쪽에서 보면 반지름에 이동량이
            더해지고 왼쪽에서는 같은 양이 빠집니다. 두 값의 평균과 차이의 절반을 취합니다. 원이 찌그러지거나
            광선이 퍼지면 근사입니다.
          </p>
          <Grid
            heads={["오른쪽 µm", "왼쪽 µm"]}
            rows={[[show(estimate(d, errors[8], err)), show(estimate(d, errors[9], err))]]}
          />
          {offset ? (
            <p>
              같은 반지름은 {f(offset.lo, 2)}~{f(offset.hi, 2)} µm, 중심 이동은 {f(offset.minCenter, 2)}~
              {f(offset.maxCenter, 2)} µm로 추정됩니다. 참값은 각각 4,689 µm와 +5 µm입니다.
            </p>
          ) : (
            <p>두 구간이 모두 잡혀야 합니다.</p>
          )}
        </details>
      )}
    </div>
  );
}

export function Exposure() {
  const [key, K] = useState("near"),
    [err, E] = useState(0.001),
    [ex, T] = useState(10),
    [speed, V] = useState(200);
  const d = useMap(key);
  const rows = useMemo(
    () =>
      d
        ? samples.map((us) => {
            try {
              return schedule(
                d,
                err,
                us,
                speed,
                clock.filter((z) => z.exposure === us),
              );
            } catch (e) {
              return (e as Error).message;
            }
          })
        : [],
    [err, speed, d],
  );
  const a = rows[samples.indexOf(ex)];
  return (
    <div className={s.plot}>
      <h3>25 µs마다 기록할 때 한 번의 노출은 얼마나 짧아야 할까</h3>
      <div className={p.two}>
        <Choice name="시간 기록의 표면 가정" value={key} onChange={K} options={labels} />
        <Choice
          name="한 번 열어 둔 시간"
          value={String(ex)}
          onChange={(v) => T(+v)}
          options={Object.fromEntries(samples.map((z) => [z, z ? z + " µs" : "순간 기준"]))}
        />
        <Range
          name="각 차이값에 허용한 오차"
          value={err}
          min={0}
          max={0.005}
          step={0.00025}
          format={(v) => "±" + f(v, 5)}
          onChange={E}
        />
        <Range
          name="움직임의 속도 상한"
          min={150}
          max={400}
          value={speed}
          step={10}
          onChange={V}
          unit="mm/s"
        />
      </div>
      {!a ? (
        <p>{message(d)}</p>
      ) : typeof a === "string" ? (
        <p className={s.warn}>{a}</p>
      ) : (
        <>
          <Metrics
            items={[
              ["현재 반지름 폭", f(a.frames[0].hi - a.frames[0].lo), "µm"],
              ["이동 하한 · 100 µs", a.compare.frames[3].at, "µm"],
              ["단자 오차 상한", f(a.compare.e, 5), "pC"],
            ]}
          />
          <Trace
            label="과거로 갈수록 커지는 누적 이동 거리"
            x={a.frames.map((z) => z.age)}
            series={[
              { name: "실제로 넣은 이동", values: a.frames.map((v) => v.age * 0.15) },
              { name: "허용한 모든 경우의 하한", values: [0, ...a.compare.frames.map((z) => z.at)] },
            ]}
            dots
          />
        </>
      )}
      {rows.length > 0 && (
        <Grid
          heads={["노출 µs", "기판 전체 pC", "두께와 위치 일치 pC", "해당 조건"]}
          rows={rows.map((z, i) => [
            samples[i] || "순간",
            ...(typeof z === "string"
              ? ["판정 중지", "—", "—"]
              : [f(z.compare.e, 5), z.local ? f(z.local.e, 5) : "없음", z.local?.rows.length ?? 0]),
          ])}
        />
      )}
      <p className="hint">
        위 표의 값보다 실제 단자 오차가 작아야 두 가설을 구별합니다. 음수는 오차가 없어도 범위가 겹친다는
        뜻입니다. 순간 기준은 시간에 따른 번짐만 없앤 가정입니다.
      </p>
    </div>
  );
}
export function Collision() {
  const [j, J] = useState(0);
  const a = twins[2 * j],
    b = twins[2 * j + 1];
  return (
    <div className={s.plot}>
      <h3>반지름 6 µm 차이를 숨기는 두 방울</h3>
      <svg
        viewBox="0 0 620 216"
        className={p.drawing}
        role="img"
        aria-label="두 가지 금속 가장자리 공기층 분포를 높이 방향으로 확대해 비교"
      >
        {[a, b].map((t, i) => {
          const end = 102 + 6.6 * (1000 * t.r - 4630),
            m = end - t.width * 6600,
            top = 18 + i * 86;
          return (
            <g key={i}>
              <path
                d={
                  "M102 " +
                  top +
                  " H" +
                  end +
                  " V" +
                  (top + 56 - t.outer * 4) +
                  "H" +
                  m +
                  "V" +
                  (top + 56 - t.inner * 4) +
                  "H102Z"
                }
                fill={inks[i]}
                opacity=".78"
              />
              <path
                d={"M102 " + (top + 56 - t.inner * 4) + "H" + m + "V" + (top + 56 - t.outer * 4) + "H" + end}
                stroke="#faf3ca"
                strokeWidth="4"
                fill="none"
              />
              <path d={"M102 " + (top + 63) + "H560"} stroke="#9eb9cf" strokeWidth="6" />
              <text x="47" y={top + 37}>
                {i ? "B" : "A"}
              </text>
              <text x={end + 8} y={top + 13}>
                {Math.round(t.r * 1000)}
              </text>
            </g>
          );
        })}
        <text x="102" y="201">
          4,630 µm
        </text>
        <text x="558" textAnchor="end" y="201">
          4,700 µm
        </text>
      </svg>
      <p className="hint">
        주황과 청록이 금속입니다. 밝은 선은 3 nm 산화막입니다. 공기층이 보이도록 두께만 키웠습니다. A는 바깥
        50 µm가 3 nm 떠 있습니다. B는 안쪽 {f(b.inner, 3)} nm, 바깥 5 µm가 {f(b.outer, 3)} nm 떠 있습니다.
      </p>
      <Range
        name="광선 수와 시작값"
        min={0}
        max={twins.length / 2 - 1}
        value={j}
        onChange={J}
        format={(i) => (2 ** twins[2 * i].power).toLocaleString("ko-KR") + " · " + twins[2 * i].seed}
      />
      <Grid
        heads={["방울", "q", "u", "v", "총광량 비"]}
        rows={[a, b].map((z, i) => [i ? "B" : "A", f(z.q, 7), f(z.u, 7), f(z.v, 7), f(z.through, 7)])}
      />
      <p>
        두 선편광 차이는 최대 <b>{f(Math.max(Math.abs(a.q - b.q), Math.abs(a.u - b.u)), 7)}</b>입니다. v는
        원편광 성분입니다. 두 방울의 v와 총광량이 조금 다르므로 별도의 고정밀 측정으로 이 조합을 기각할 여지는
        있습니다.
      </p>
    </div>
  );
}
export function Plates() {
  return (
    <Grid
      heads={["받침", "간격 mm", "휨 µm", "형상만 Δu", "응력 포함 Δu", "기준광 보정 뒤"]}
      rows={bends.map((z) => [
        z.key === "clamp" ? "고정" : "미끄러짐",
        f(z.h),
        f(z.deflection, 3),
        f(z.bowU, 6),
        f(z.totalU, 6),
        z.h === 1 ? "보정점" : f(z.errorU, 6),
      ])}
    />
  );
}
export function Held() {
  return (
    <Grid
      heads={["허용한 두께", "최소 µm", "최대 µm", "구간 폭 µm"]}
      rows={data.spans
        .filter((z) => z.error === 0.001)
        .map((z) => [labels[z.key], f(z.lo * 1000), f(z.hi * 1000), f(1000 * (z.hi - z.lo))])}
    />
  );
}
