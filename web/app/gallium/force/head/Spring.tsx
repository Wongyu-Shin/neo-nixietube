"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { Trace } from "../../charts";
import { small, z } from "../model";
import data from "../head-plate.json";
import c from "../force.module.css";
import v from "../../orbit/drum.module.css";

const options = (v: number[]) => Object.fromEntries([...new Set(v)].map((a) => ["v" + a, String(a)]));
export function Spring() {
  const [t, set] = useState(10),
    [s, stress] = useState(0.5),
    [load, push] = useState(1),
    [gap, spacing] = useState(50),
    [tilt, angle] = useState(0);
  const p = data.plates.find((r) => r.stress === s && r.t === t)!;
  const shift = load * p.nm_mg,
    c0 = (p.c * 50) / gap,
    delta = (c0 * shift) / (gap + shift / 1000);
  const err = p.boss_mg * Math.sin(tilt / 1e6);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>한쪽에서 당기면 뒤쪽 숫자는 얼마나 줄어들까</h3>
      <div className={c.controls}>
        <Choice
          name="막 두께 (µm)"
          options={options(data.plates.map((p) => p.t))}
          value={"v" + t}
          onChange={(x) => set(+x.slice(1))}
        />
        <Choice
          name="당겨 둔 응력 (MPa)"
          options={options(data.plates.map((p) => p.stress))}
          value={"v" + s}
          onChange={(x) => stress(+x.slice(1))}
        />
        <Range name="뒤쪽 전극 간격" min={40} max={90} value={gap} onChange={spacing} unit="µm" />
        <Range name="유리 쪽으로 당기는 힘" min={0} max={3} step={0.01} value={load} onChange={push} unit="mg 상당" />
        <Range name="장치 전체의 경사 변화" min={-300} max={300} step={5} value={tilt} onChange={angle} unit="µrad" />
      </div>
      <Metrics
        items={[
          ["막의 강성", z(p.k, 1), "N/m"],
          ["보강판 이동", small(shift), "nm"],
          ["정전용량 감소", small(delta), "fF"],
          ["공기 감쇠 전 고유 진동수", z(p.normal_hz, 0), "Hz"],
          ["기울기만으로 생긴 힘", z(err, 4), "mg 상당"],
          ["0.03 mg에 해당하는 경사", z(p.tilt_rate, 1), "µrad"],
        ]}
      />
      <p className={v.note} data-bad={Math.abs(err) >= 0.03}>
        기울기 오차는 약 {z(p.boss_mg, 1)} mg인 중앙부 무게의 수직 성분입니다. 위의 이동량과 용량은 설정한 힘만 넣은
        작은 변위 계산입니다. 경사 변화는 따로 더해야 합니다.
      </p>
      <div className="picks">
        <button
          onClick={() => {
            set(10);
            stress(0.5);
            spacing(50);
            angle(0);
            push(1);
          }}
        >
          기준으로
        </button>
        <button
          onClick={() => {
            angle(75);
            push(0.05);
          }}
        >
          약한 먼 신호와 경사
        </button>
        <button
          onClick={() => {
            stress(0);
            set(8);
          }}
        >
          아주 얇고 느슨한 막
        </button>
      </div>
    </div>
  );
}
export function Profile() {
  const [index, pick] = useState(150);
  const rows = data.shape.filter((x) => x.device === "head");
  const r = rows[index];
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>같은 힘을 어디에 가했을 때 잘 보일까</h3>
      <Trace
        label="힘이 작용한 반경에 따른 보강판 이동과 기울기의 상대 감도"
        x={rows.map((x) => x.r)}
        series={[
          { name: "앞뒤 이동", values: rows.map((x) => x.weight) },
          { name: "한 지름을 축으로 한 기울기", values: rows.map((x) => x.tilt) },
        ]}
        marker={index}
        cursor={pick}
        ticks={[0, 2, 4, 6, 8, 10, 12]}
        unit="mm"
      />
      <Range
        name="중심에서 떨어진 거리"
        min={0}
        max={200}
        value={index}
        onChange={pick}
        format={(i) => z(rows[i].r, 2)}
        unit="mm"
      />
      <Metrics
        items={[
          ["앞뒤 이동에 기여", z(100 * r.weight, 1), "%"],
          ["기울기에 기여", z(100 * r.tilt, 1), "%"],
          ["위치", r.r <= 8 ? "보강판" : r.r >= 12 ? "고정부" : "휨 구간"],
        ]}
      />
      <p className={v.caption}>
        중앙부 끝 8 mm에서의 반응을 각각 100%로 놓았습니다. 한쪽 끝을 누르면 회전하고, 정반대 위치도 같은 세기로 누르면
        두 회전은 상쇄됩니다. 앞뒤 힘은 더해집니다.
      </p>
    </div>
  );
}
