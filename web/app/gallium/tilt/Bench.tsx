"use client";
import { useState } from "react";
import { Metrics, Choice } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import { Plot, f, Switch, warm, cool } from "./Chart";
import bench from "./bench.json";
export function Focus() {
  const [arm, set] = useState("A"),
    [mode, choose] = useState("yes"),
    [idx, index] = useState("3");
  const b = bench[arm === "A" ? 0 : 1],
    on = mode === "yes";
  const take = (tilted: number) => b.rays.filter((c) => c.tilted === tilted);
  const x = take(1).map((v) => v.field),
    p = take(on ? 1 : 0)[Number(idx)];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>초점에서 얼마나 퍼질까</b>
        <span>접선 방향 · 광선 101개</span>
      </div>
      <Switch name="촬영 경로" value={arm} change={set} options={{ A: "A · 611 nm", B: "B · 588 nm" }} />
      <Choice
        name="시료 중심에서 떨어진 거리"
        value={idx}
        options={Object.fromEntries(x.map((v, i) => [i, v + " mm" + (Math.abs(v) > 1 ? " · 확대 검토" : "")]))}
        onChange={index}
      />
      <Switch name="센서 면" value={mode} change={choose} options={{ no: "광축에 수직", yes: "센서 기울임" }} />
      <Plot
        title="시료의 위치별 광선 퍼짐"
        x={x}
        index={Number(idx)}
        lines={[
          ["수직", warm, take(0).map((v) => v.rms)],
          ["기울임", cool, take(1).map((v) => v.rms)],
        ]}
        band={[-0.9, 0.9]}
        domain={["−2.7 mm", "+2.7 mm"]}
        unit="µm"
        digits={2}
        markers
      />
      <Metrics
        items={[
          ["센서 기울기", on ? f(b.tilt) : "0", "°"],
          ["한 점의 퍼짐", f(p.rms, 3), "µm"],
          ["25 µm가 차지하는 폭", f(p.pitch), "화소"],
        ]}
      />
      <p className={s.note}>
        초록색 음영은 가운데 1.8 mm입니다. 퍼짐은 시료 면으로 환산한 광선 위치의 표준편차입니다. 소수점 아래의 작은 값은
        이상적인 얇은 렌즈에서 기하학적 초점만 계산한 결과입니다. 회절, 렌즈 수차와 센서 픽셀 크기를 포함하면 실제 점은
        더 퍼집니다.
      </p>
    </div>
  );
}
const missing = [
  "두 경로의 렌즈·조리개·편광자·광원",
  "155 µm 시료 유리·배향·액정·접합",
  "교정판·배선·구동기·거리계",
  "고정대·카메라 동기화·세금·배송",
];
export function Budget() {
  const [items, input] = useState(["", "", "", ""]);
  const [mode, plan] = useState("new");
  const bad = items.some((v) => v !== "" && !/^\d{1,9}$/.test(v));
  const left = items.filter((v) => v === "").length;
  const base = mode === "new" ? 500000 + 2 * 79200 + 8400 : mode === "camera" ? 500000 + 8400 : 0;
  const cost = base + items.reduce((a, b) => a + Number(b), 0);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>측정대 예산을 따로 계산하기</b>
        <span>비교 견적 · 원</span>
      </div>
      <Switch
        name="장비 보유"
        value={mode}
        change={plan}
        options={{ new: "비교품 세 종류 구입", camera: "카메라 두 대 보유", all: "세 종류 모두 보유" }}
      />
      <div className={s.money}>
        {missing.map((name, i) => (
          <label key={name}>
            {name}
            <input
              aria-label={name}
              type="text"
              value={items[i]}
              inputMode="numeric"
              placeholder="견적 전"
              maxLength={9}
              onChange={(e) => input(items.map((v, j) => (j === i ? e.target.value : v)))}
            />
          </label>
        ))}
      </div>
      {bad ? (
        <p className={s.key} role="alert">
          금액은 원 단위 정수로 입력하세요.
        </p>
      ) : (
        <Metrics
          items={[
            ["비교품 소계", base.toLocaleString("ko-KR"), "원"],
            ["입력 포함 소계", cost.toLocaleString("ko-KR"), "원"],
            ["빠진 견적", left, "항목"],
          ]}
        />
      )}
      <p className={s.note}>
        빈칸은 소계에서 뺍니다. 비교품 세 종류의 규격이 설계와 달라 실제 주문 시 대체품 가격 차이도 반영해야 합니다. 이
        금액은 완성 제작비나 최소 비용을 뜻하지 않습니다.
      </p>
    </div>
  );
}
