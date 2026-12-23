"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Plot, cool, warm, f } from "../tilt/Chart";
import data from "./hidden.json";
import trace from "./trace.json";
import Solver from "./Solver";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";
export function Hidden() {
  const [fraction, choose] = useState(100);
  const curve = data.front.map((z, j) => z + (data.stem[j] * fraction) / 100);
  const peak = Math.max(...curve.map(Math.abs));
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>전하가 200 fC 있어도 보이지 않는 예</b>
        <span>원래의 긴 막대 · G</span>
      </div>
      <Range
        name="막대에 남긴 오염 전하"
        min={0}
        max={100}
        step={0.25}
        value={fraction}
        unit="%"
        onChange={choose}
      />
      <div className={c.actions}>
        <button onClick={() => choose(0)}>막대 청소</button>
        <button onClick={() => choose(100)}>두 곳에 전하 남김</button>
      </div>
      <Metrics
        items={[
          ["유리 순전하", f(data.hidden, 2), "fC"],
          ["막대 전하", f(2 * fraction, 1), "fC"],
          ["신호 최대 크기", f(peak, 3), "fC"],
        ]}
      />
      <Plot
        title="들어오는 전하와 빠져나가는 전하"
        lines={[
          ["유리판", warm, data.front],
          ["막대", cool, data.stem.map((x) => (x * fraction) / 100)],
        ]}
        unit="fC"
        x={data.mm}
        domain={["4 mm", "49 mm"]}
      />
      <Plot
        title="관측된 신호와 허용 오차"
        lines={[
          ["합", "#e0f6e9", curve],
          ["+2", warm, data.mm.map(() => 2)],
          ["−2", cool, data.mm.map(() => -2)],
        ]}
        unit="fC"
        x={data.mm}
        domain={["4 mm", "49 mm"]}
      />
      <p className={u.read}>
        {peak <= 2 + 1e-6
          ? "49곳 모두 0에서 ±2 fC 안입니다. 전하가 전혀 없는 배치와 구분할 수 없습니다."
          : "적어도 한 곳에서 0과의 차이가 2 fC보다 큽니다."}
      </p>
    </div>
  );
}
export function Single() {
  return (
    <div className={s.lab}>
      <Solver grid={trace.observations} example="normal" />
    </div>
  );
}
