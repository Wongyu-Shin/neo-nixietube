"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { cool, warm, f, Plot } from "../tilt/Chart";
import { Grid } from "../../lab/ui";
import motion from "./motion.json";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";

type Mode = keyof typeof motion.tests;
const configs = {
  nominal: "강철 90 + 석영 26 mm",
  long: "석영 116 mm",
  thin: "두 재료의 반경을 0.05 mm 줄임",
  heavy: "끝 질량을 80 mg으로 늘림",
  shaken: "감쇠비를 0.002로 낮추고 횡가속도 20%",
};
type Pick = keyof typeof configs;
const freq = Array.from({ length: 1251 }, (_, i) => i / 5);
function tip(key: Mode, hz: number, g: number) {
  const d = motion.tests[key].transfer;
  let r = 0,
    i = 0;
  for (let j = 0; j < 5; j++) {
    const a = (2 * Math.PI) ** 2 * (d.hz[j] ** 2 - hz ** 2),
      b = (2 * Math.PI) ** 2 * 2 * d.damping * d.hz[j] * hz;
    const u = d.tip[j] / (a * a + b * b);
    r += a * u;
    i -= b * u;
  }
  return Math.hypot(r, i) * 9.80665 * 1e6 * g;
}
export default function Motion() {
  const [T, time] = useState(0.4),
    [mode, which] = useState<Pick>("nominal"),
    [hz, move] = useState(120),
    [g, scale] = useState(0.01);
  const [wait, delay] = useState(0.19),
    [life, decay] = useState(0.5);
  const speed = (1.875 * 49) / T,
    accel = ((10 / Math.sqrt(3)) * 0.049) / T ** 2,
    tooth = speed / 2;
  const mass = motion.travel[0].drop_mg;
  const dead = wait + T + 0.0325,
    residual = 230 * Math.exp(-dead / life),
    narrow = motion.tests[mode];
  const compare = mode === "long" ? "nominal" : "long";
  const curve = (k: Pick) => freq.map((x) => Math.log10(Math.max(0.001, tip(k, x, g))));
  const extra = tip(mode, hz, g),
    left = 200 - 50 - 49 - narrow.peak_um - extra;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>빠른 도착과 흔들림 사이</b>
        <span>한쪽 49 mm · 수직 이동</span>
      </div>
      <Range name="시편을 옮기는 시간" value={T} min={0.24} max={1.2} step={0.01} unit="초" onChange={time} />
      <Range
        name="분리부터 이동까지 대기"
        value={wait}
        min={0}
        max={2}
        step={0.01}
        unit="초"
        onChange={delay}
      />
      <Range
        name="전하가 37%로 줄어드는 시간"
        value={life}
        min={0.05}
        max={3}
        step={0.01}
        unit="초"
        onChange={decay}
      />
      <Metrics
        items={[
          ["최고 속도", f(speed, 1), "mm/s"],
          ["최대 가속도", f(accel, 2), "m/s²"],
          ["풀리 최고 회전수", f(speed * 1.5, 1), "rpm"],
          ["방울 최대 하중", f((mass * (9.80665 + accel)) / 1000, 3), "mN"],
          ["톱니 통과 빈도", f(tooth, 1), "Hz"],
          ["정지창 중앙 잔류량", f(residual, 1), "fC"],
        ]}
      />
      <p className={u.read}>
        분리 순간 +230 fC에서 시작해 {f(dead, 3)}초 뒤의 값을 계산했습니다.{" "}
        {residual > 50.471
          ? "정지 구간 중앙에서는 예시 오차 50.47 fC보다 큽니다."
          : "예시 오차 50.47 fC만으로도 0을 배제하기 어렵습니다."}{" "}
        {wait < 0.19
          ? "선택한 대기 시간은 기본 파일의 정지 기록보다 짧습니다. 기록 순서와 초기화 방법을 다시 설계해야 합니다."
          : ""}
      </p>
      <p>
        벨트의 톱니 하나가 지나갈 때마다 흔들림이 생긴다면 그 주파수는 정지 중 0에서 최고 속도 때{" "}
        {f(tooth, 1)} Hz까지 올라갑니다. 아래에서 받침에 일정한 흔들림이 계속될 때 막대 끝이 얼마나 따라
        움직이는지 확인하세요.
      </p>
      <Choice name="막대와 지지 조건" value={mode} options={configs} onChange={(k) => which(k as Pick)} />
      <Range
        name="받침이 옆으로 흔들리는 주파수"
        value={hz}
        min={0}
        max={250}
        step={0.2}
        unit="Hz"
        onChange={move}
      />
      <Range name="추가 횡가속도" value={g} min={0.001} max={0.2} step={0.001} unit="g" onChange={scale} />
      <div className={c.actions}>
        <button onClick={() => move(Math.round(narrow.hz[0] * 5) / 5)}>첫 공진점</button>
        <button onClick={() => move(Math.round(tooth * 5) / 5)}>벨트 최고 빈도</button>
        <button onClick={() => move(60)}>60 Hz</button>
      </div>
      <Plot
        title="지지부에 상대적인 막대 끝의 변위"
        lines={[
          [configs[mode], cool, curve(mode)],
          [configs[compare], warm, curve(compare)],
        ]}
        x={freq}
        unit="log₁₀ µm"
        index={Math.round(hz * 5)}
        band={[0, tooth]}
        domain={["0 Hz", "250 Hz"]}
        range={[-3, 4]}
      />
      <p className={u.soft}>
        밝은 띠는 선택한 속도에서 지나갈 수 있는 톱니 통과 빈도입니다. 눈금 0은 1 µm, 2는 100 µm입니다. 0.001
        µm보다 작은 변위는 바닥에 표시합니다.
      </p>
      <Metrics
        items={[
          ["첫 공진", f(narrow.hz[0], 2), "Hz"],
          ["추가 진폭", f(extra, 3), "µm"],
          ["축 편차 여유", f(left, 1), "µm"],
        ]}
      />
      <p className={left > 0 ? u.soft : u.warn}>
        0.40초 기준의 원래 휨에 가공 편차 50 µm, 가이드 기울기 49 µm와 선택한 지속 진동을 더해 200 µm에서
        뺐습니다.{" "}
        {left > 0
          ? "남는 값은 다른 조립 오차에 쓸 수 있는 잠정 여유입니다."
          : "허용 편차를 넘습니다. 관의 차폐 한도를 적용하기 전에 흔들림을 줄여야 합니다."}
      </p>
      <Grid
        heads={["0.40초 이동 조건", "첫 공진 Hz", "끝의 최대 편차 µm"]}
        rows={Object.entries(motion.tests).map(([k, v]) => [
          k === "tilt" ? "옆으로 눕힘" : k === "side" ? "가속도 전부를 옆으로" : configs[k as Pick],
          f(v.hz[0]),
          f(v.tip_um, 3),
        ])}
      />
    </div>
  );
}
