"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Switch, f, Plot, cool, warm, pale } from "../tilt/Chart";
import { type Kind, surfaces } from "../core/charge";
import s from "../loupe/loupe.module.css";
import c from "../core/slate.module.css";
import { bound, endSignal } from "./math";
import { fmt, Ruling } from "./Decision";
import traces from "./traces.json";
import audit from "./audit.json";
import layouts from "./selection.json";

const edges = [-9, -4, 1, 6, 11];
const zero = () => [0, 0, 0, 0];
export function Hidden() {
  const [kind, set] = useState<Kind>("soda"),
    [delta, adjust] = useState(zero),
    [travel, distance] = useState(15),
    [leak, decay] = useState("none"),
    [q0, initial] = useState(0);
  const t = traces[kind],
    h = t.blind[0].levels.map((v, i) => v + delta[i]);
  const profile = Array.from({ length: 60 }, (_, i) => (i >= 21 && i < 41 ? h[Math.floor((i - 21) / 5)] : 0));
  const life = leak === "none" ? null : travel;
  const r = endSignal(t.bands, t.end.body, t.begin.body, t.width, [profile, profile], q0, life);
  const positions = Array.from({ length: 20 }, (_, i) => i - 8.5);
  const retained = positions.map(
    (x) => profile[30 + Math.floor(x)] * (life === null ? 1 : Math.exp(-(30 - x) / life)),
  );
  const peak = Math.max(1, ...h.map(Math.abs)),
    original = delta.every((x) => x === 0) && life === null && q0 === 0;
  function reset() {
    adjust(zero());
    decay("none");
    initial(0);
    distance(15);
  }
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>네 자국의 전하를 바꾸기</b>
        <span>두 관 동일 · 기준형 10 mm</span>
      </div>
      <Switch
        name="같은 무늬를 놓을 표면"
        value={kind}
        options={surfaces}
        change={(v) => {
          set(v);
          reset();
        }}
      />
      <figure style={{ margin: "12px 0" }}>
        <svg
          className={s.plot}
          viewBox="0 0 610 234"
          role="img"
          aria-label={
            "분리 시점 전하 밀도 " + h.map((v) => f(v, 4)).join(", ") + " µC/m²와 도착할 때까지 남은 전하"
          }
        >
          <text x={18} y={23}>
            µC/m²
          </text>
          <text x={592} textAnchor="end" y={23}>
            방울 중심 (mm)
          </text>
          {edges.map((v, i) => (
            <g key={i}>
              <path d={"M" + (45 + i * 130) + " 35v161"} stroke="#384550" strokeDasharray="3 5" />
              <text x={45 + i * 130} y={222} textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          {h.map((z, i) => {
            const top = (z * 64) / peak;
            return (
              <g key={i}>
                <rect
                  x={46 + i * 130}
                  width="128"
                  y={116 - Math.max(0, top)}
                  height={Math.abs(top)}
                  fill={z < 0 ? cool : warm}
                  fillOpacity=".4"
                />
                <text
                  x={110 + i * 130}
                  textAnchor="middle"
                  y={z < 0 ? 137 - top : 104 - top}
                  style={{ fill: z < 0 ? cool : warm }}
                >
                  {f(z, 4)}
                </text>
              </g>
            );
          })}
          <path d="M34 116h543" stroke="#8597a2" />
          {retained.map((v, i) => (
            <path
              key={i}
              d={"M" + (46 + i * 26) + " " + (116 - (v * 64) / peak) + "h24"}
              stroke={pale}
              strokeWidth="3.25"
            />
          ))}
        </svg>
        <figcaption className={s.note}>
          색 면은 분리 직후의 전하 밀도, 흰 선은 도착한 순간 남은 값입니다. 아래 슬라이더는 각 기준값에
          더해집니다.
        </figcaption>
      </figure>
      <div className={s.two}>
        {delta.map((v, i) => (
          <Range
            key={i}
            name={edges[i] + " ~ " + edges[i + 1] + " mm 변화량"}
            min={-1}
            max={1}
            step={0.01}
            value={v}
            unit="µC/m²"
            onChange={(x) => adjust(delta.map((y, j) => (i === j ? x : y)))}
          />
        ))}
      </div>
      <Switch
        name="표면 전하의 누설"
        value={leak}
        change={decay}
        options={{ none: "그대로 남음", loss: "시간에 따라 감소" }}
      />
      <div className={s.two}>
        {life !== null && (
          <Range
            name="처음의 37%가 될 때까지 간 거리"
            min={1}
            max={100}
            unit="mm"
            value={travel}
            onChange={distance}
          />
        )}
        <Range
          name="방울이 처음에 가진 전하"
          value={q0}
          min={-1000}
          max={1000}
          unit="pC"
          onChange={initial}
          step={5}
        />
      </div>
      <div className="picks">
        <button type="button" onClick={reset}>
          네 구간 원상 복귀
        </button>
      </div>
      <Metrics
        items={[
          ["벽에 남은 절댓값 합", fmt(r.amount), "pC"],
          ["도착 방울 전하", f(r.q, 3), "pC"],
          ["도착 방울 전위", fmt(r.effective / t.end.cap), "V"],
        ]}
      />
      <Ruling y={original ? [0, 0] : r.y} g={t.gain} energy={130} noise={0.1} prior={0} />
      <p className={s.note}>
        오차는 채널당 0.1 pC, 처음과 끝의 전기장 에너지 한도는 각각 130 µJ로 가정합니다.{" "}
        {original
          ? "기준 무늬의 두 신호는 계산 반올림 차이가 10⁻¹⁰ pC 미만이어서 0으로 보입니다."
          : "판정에는 위의 자국 값과 방울 전위를 알려 주지 않습니다."}
      </p>
    </div>
  );
}

export function Transit() {
  const [kind, set] = useState<Kind>("soda"),
    [x, scroll] = useState(7);
  const z = traces[kind].signals.miss;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>중간부터 읽었다면</b>
        <span>기준 무늬 · 누설 없음</span>
      </div>
      <Switch name="기준 궤적의 표면" options={surfaces} value={kind} change={set} />
      <Plot
        title="방울 중심 위치 (mm)"
        unit="pC"
        lines={[
          ["A", cool, z.map((r) => r[0])],
          ["B", warm, z.map((r) => r[1])],
        ]}
        x={z.map((_, j) => j - 30)}
        index={x + 30}
        digits={3}
        band={[-9, 11]}
      />
      <Range name="움직이는 방울 위치" min={-30} max={30} value={x} unit="mm" onChange={scroll} />
      <p className={s.note}>
        색이 깔린 구간에서만 자국을 남깁니다. 위에서 수정한 값은 이 그래프에 적용되지 않습니다. 위치마다
        방울과 전극 사이 용량이 다릅니다.
      </p>
    </div>
  );
}
const choices = { zero: "중앙 14 mm", base: "엇갈린 10 mm", stress: "10 mm 공차 포함" };
export function Upper() {
  const [setting, choose] = useState<keyof typeof choices>("zero"),
    [region, select] = useState("10"),
    [energy, setE] = useState(130),
    [noise, setN] = useState(0.1),
    [safety, reduce] = useState(100),
    [known, agree] = useState("unknown");
  const v =
    setting === "zero"
      ? layouts.find((p) => p.c === 0 && p.d === 14)!
      : setting === "base"
        ? { ...traces.soda.skin, gain: traces.soda.gain }
        : audit.soda.test;
  const raw = v.marks.find(([w]) => w === Number(region))![1],
    m = (raw * safety) / 100;
  const z = bound([0, 0], v.gain, energy, noise, 0, m > 0 ? m : undefined);
  const valid = known === "one" && z.upper !== null;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>도착 A와 B가 모두 0이라면</b>
        <span>맨유리 · 출발 벽 신호 0</span>
      </div>
      <Switch
        name="여러 부호의 가능성"
        options={{ unknown: "두 부호 가능", one: "한 부호라고 가정" }}
        value={known}
        change={agree}
      />
      <Switch name="전하 상한을 볼 전극" options={choices} value={setting} change={choose} />
      <div className={s.two}>
        <Choice
          name="관 중앙에서 조사할 길이"
          value={region}
          onChange={select}
          options={Object.fromEntries(v.marks.map(([w]) => [w, "−" + w / 2 + " ~ +" + w / 2 + " mm"]))}
        />
        <Range
          name="계산상 최소 감도에서 인정할 비율"
          min={0}
          max={100}
          value={safety}
          onChange={reduce}
          unit="%"
        />
        <Range name="처음과 끝의 에너지 한도" min={1} max={999} unit="µJ" value={energy} onChange={setE} />
        <Range name="채널당 신호 오차" min={0} max={2} step={0.01} unit="pC" value={noise} onChange={setN} />
      </div>
      <Metrics
        items={[
          ["감도 합 최솟값", fmt(raw, 5)],
          ["사용할 하한 m", fmt(m, 5)],
          ["합산 신호의 오차", fmt(z.cost[0] + z.cost[1]), "pC"],
        ]}
      />
      <p className={c.result} data-alert={!valid}>
        <strong>
          {valid
            ? "중앙 " + region + " mm 두 관을 합쳐 약 " + fmt(z.upper!) + " pC 이하"
            : known === "unknown"
              ? "두 부호가 서로 상쇄될 수 있습니다"
              : "감도의 양수 하한이 필요합니다"}
        </strong>
        {valid
          ? "이 값은 선택한 구간의 절댓값 합을 제한합니다. 구간 바깥의 양과 유리에서 처음 분리된 양은 이 계산으로 정해지지 않습니다."
          : "이 부등식으로는 전하 절댓값 합의 상한을 낼 수 없습니다."}
      </p>
      <p className={s.note}>
        계산상 하한을 그대로 쓰면 100%입니다. 실제로 인정하려면 시편과 배선의 감도를 확인해야 합니다. ‘공차
        포함’은 검토한 조립과 재료 조건만 반영합니다.
      </p>
    </div>
  );
}
