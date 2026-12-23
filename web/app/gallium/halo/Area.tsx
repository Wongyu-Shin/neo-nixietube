"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import {
  angles,
  names,
  levels,
  choices,
  scenesText,
  scenes,
  F,
  pct,
  err,
  rel,
  area,
  designs,
  example,
  chargeCeiling,
  chargeDensity,
  measured,
  lossOf,
  optBound,
  photons,
} from "./model";
import v from "../orbit/drum.module.css";
import s from "./halo.module.css";

const fields = (i: number) => measured(i).map((x) => F(x, 7));
export function Inspection() {
  const [scene, select] = useState(1),
    [option, pick] = useState(3),
    [wi, method] = useState(true),
    [level, cut] = useState(10);
  const [density, adjust] = useState(40),
    [q, change] = useState(40);
  const [user, set] = useState<string[] | null>(null),
    [cost, uncertainty] = useState(err),
    [relative, repeat] = useState(rel);
  const powers = user ?? fields(scene);
  const loss = powers.map((x) => (x.trim() ? lossOf(+x / 100) : NaN));
  const result = optBound(loss, option, wi, level, cost, relative);
  const indexes = designs[option];
  const valid = result && !result.invalid;
  const sigma = valid ? chargeDensity(q, result.hi) : null;
  return (
    <div className={v.lab}>
      <h3>주어진 빛에서 가능한 면적 범위</h3>
      <div className={v.pair}>
        <Choice
          name="모의 신호"
          value={String(scene)}
          options={choices(scenesText)}
          onChange={(n) => {
            select(+n);
            set(null);
          }}
        />
        <Choice
          name="측정할 각도"
          value={String(option)}
          options={choices(names)}
          onChange={(n) => pick(+n)}
        />
        <Choice
          name="광학 물성의 범위"
          value={wi ? "wide" : "sample"}
          options={{ wide: "연속 범위 · 보수적", sample: "교정 가정 · 129조합" }}
          onChange={(x) => method(x === "wide")}
        />
        <Choice
          name="이하로 셀 두께"
          value={String(level)}
          options={Object.fromEntries(levels.map((h) => [h, h + " nm"]))}
          onChange={(x) => cut(+x)}
        />
      </div>
      <div className={s.spread}>
        <strong>빈 화면에 대한 반사광 비율</strong>
        <button onClick={() => set(null)}>예제 값 복원</button>
      </div>
      <div className={s.fields}>
        {indexes.map((i) => (
          <label key={i}>
            {angles[i]}° 입력 %
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={powers[i]}
              aria-label={angles[i] + "도 반사율"}
              aria-invalid={!(loss[i] >= 0 && loss[i] <= area)}
              onChange={(e) => set(powers.map((r, j) => (i === j ? e.target.value : r)))}
            />
          </label>
        ))}
      </div>
      <p className={v.caption}>
        {user ? "직접 입력한 값을 사용합니다." : "해당 시간의 계산값입니다."} 3 × 3 mm 시야에서 오일만 있을
        때를 100으로 둡니다. 감마와 자동 노출을 끄고 암전류를 뺀 선형 신호가 필요합니다.
      </p>
      <div className={v.pair}>
        <Range
          name="각도별 절대 오차"
          min={0.0001}
          max={0.02}
          step={0.0001}
          value={cost}
          onChange={uncertainty}
          unit="mm²"
          format={(x) => F(x, 4)}
        />
        <Range
          name="손실값의 상대 오차"
          min={0}
          max={10}
          step={0.1}
          value={relative * 100}
          onChange={(x) => repeat(x / 100)}
          unit="%"
          format={(x) => F(x, 1)}
        />
      </div>
      <div className="picks">
        <button
          onClick={() => {
            uncertainty(err);
            repeat(rel);
          }}
        >
          오차 가정 복원
        </button>
        <button
          onClick={() => {
            pick(0);
            method(true);
            cut(10);
            select(1);
            set(null);
          }}
        >
          72°만 보기
        </button>
        <button
          onClick={() => {
            pick(1);
            method(true);
            cut(10);
            select(1);
            set(null);
          }}
        >
          80°만 보기
        </button>
      </div>
      {valid ? (
        <>
          <div aria-live="polite">
            <Metrics
              items={[
                ["최소 면적", F(result.lo, 5), "mm²"],
                ["최대 면적", F(result.hi, 5), "mm²"],
                ["전체 대비 최대", pct(result.hi / area, 3)],
                [
                  "입력 단면의 넓이",
                  user ? "알 수 없음" : F(scenes[scene].area[levels.indexOf(level)], 5),
                  user ? "" : "mm²",
                ],
              ]}
            />
          </div>
          <p className={v.note}>
            {result.hi >= area - 1e-9
              ? "이 각도와 오차로는 최대 면적이 화면 전체보다 작다고 말할 수 없습니다."
              : result.lo > 1e-7
                ? "가정한 광학 범위에서는 " +
                  level +
                  " nm 이하인 부분이 필요합니다. 직접 닿았는지는 여전히 정해지지 않습니다."
                : "계산한 하한은 0입니다. 이 구간에 들어간 면적의 최솟값을 양수로 보장할 수 없습니다."}
          </p>
          <h3>한순간에 전하가 생겼다는 가정</h3>
          <div className={v.pair}>
            <Range
              name="가정한 최대 전하 밀도"
              min={1}
              max={500}
              value={density}
              onChange={adjust}
              unit="µC/m²"
            />
            <Range
              name="설명하려는 전하량"
              min={0.1}
              max={100}
              step={0.1}
              value={q}
              onChange={change}
              unit="pC"
            />
          </div>
          <Metrics
            items={[
              ["이 가설의 최대 전하", F(chargeCeiling(result.hi, density), 3), "pC"],
              ["필요한 최소 밀도", sigma === null ? "정의 불가" : F(sigma, 1), "µC/m²"],
            ]}
          />
          <p className={v.note} data-bad={chargeCeiling(result.hi, density) < q}>
            {chargeCeiling(result.hi, density) < q
              ? "지금 보이는 영역에서 이 밀도 이하로 한 번만 이동했다는 가정으로는 목표 전하를 설명할 수 없습니다."
              : "선택한 상한만으로는 이 가설을 배제하지 못합니다."}{" "}
            전에 닿았던 곳, 이동 경로에서 누적된 전하, 외부의 전기 유도, 오일 자체의 기여는 별도로 확인합니다.
          </p>
          <details>
            <summary>상한에 쓰인 계수와 오차를 직접 더하기</summary>
            <Grid
              heads={["각도", "손실 D (mm²)", "계수 w", "곱 (mm²)"]}
              rows={indexes.map((i) => [
                angles[i] + "°",
                F(loss[i], 7),
                F(result.top.w[i], 6),
                F(result.top.products[i], 7),
              ])}
            />
            <p>
              곱을 모두 더한 뒤 전 시야 보정 {F(area * result.top.b, 8)} mm²와 오차 여유{" "}
              {F(result.top.noise, 7)} mm²를 더합니다. 결과를 9 mm²로 제한합니다. 아래쪽 한계에는 별도로 만든
              계수를 사용합니다. 화면에서는 선택한 조건의 여섯 예제로 미리 구한 계수 중 지금 입력한 값에 가장
              좁은 범위를 주는 것을 각각 고릅니다.
            </p>
            <p>
              입력값이 모든 광학 조건에 맞는지 판정하는 기능에는 한계가 있습니다. 두 한계가 서로 엇갈리면
              중단합니다. 그 밖에도 가능한 두께 분포가 하나도 없을 수 있습니다. 새 시편은 코드에서 해당 값으로
              최적화를 다시 실행해 확인합니다.
            </p>
          </details>
        </>
      ) : (
        <p className={v.note} data-bad="true">
          {result
            ? "최소값이 최대값을 넘습니다. 신호·오차·광학 조건을 함께 만족할 수 없습니다."
            : "사용하는 각도의 비율을 0~100 사이 숫자로 채워 주세요."}
        </p>
      )}
    </div>
  );
}

export function Matched() {
  const [id, choose] = useState(4),
    [option, pick] = useState(3);
  const q = example(id, option)!;
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="8시간 뒤 계면"
          value={String(id)}
          options={{ 1: "미끄럼 없음", 4: "자유 표면" }}
          onChange={(i) => choose(+i)}
        />
        <Choice name="맞출 신호" value={String(option)} options={choices(names)} onChange={(i) => pick(+i)} />
      </div>
      <p className={v.caption}>
        첫 번째 분포는 계산한 방울입니다. {F(scenes[id].min, 1)} nm까지 가까워졌지만 오일 두께가 0인 곳은
        없습니다. 아래는 같은 신호를 내도록 계산한 두 번째 분포입니다.
      </p>
      <Grid
        heads={["오일 두께", "배정한 면적", "시야에서 차지하는 몫"]}
        rows={[
          ...q.gaps.map((h, i) => [h + " nm", F(q.areas[i], 8) + " mm²", pct(q.areas[i] / area, 5)]),
          ["충분히 멂", F(q.remaining, 8) + " mm²", pct(q.remaining / area, 5)],
        ]}
      />
      <p className={v.note}>
        두 번째 분포에는 두께 0인 영역이 {F(q.near, 7)} mm² 있습니다. 선택한 {designs[option].length}개 신호의
        최대 차이는 반올림 전 {q.maximumError.toExponential(2)} mm²입니다.
      </p>
    </div>
  );
}

export function Budget() {
  const [a, choose] = useState(4),
    [n, count] = useState(8000),
    [e, mean] = useState(5000),
    [x, share] = useState(50);
  const d = scenes[1].loss[a],
    r = 1 - d / area;
  const needed = photons(r, (err * x) / 100);
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="광량 시험 각도"
          value={String(a)}
          options={choices(angles.map((k) => k + "°"))}
          onChange={(val) => choose(+val)}
        />
        <Range name="광자 통계에 배정한 몫" min={10} max={100} step={5} value={x} onChange={share} unit="%" />
        <Range name="쓸 수 있는 화소 수" min={1000} max={100000} step={1000} value={n} onChange={count} />
        <Range name="화소별 평균 전자 수" min={100} max={20000} step={100} value={e} onChange={mean} />
      </div>
      <Metrics
        items={[
          ["반사광 감소", pct(1 - r, 4)],
          ["허용한 3σ", pct((err * x) / 100 / area, 4)],
          ["빈 화면의 광전자", F(needed / 1e6, 1), "백만"],
          ["필요한 최소 촬영", Math.ceil(needed / n / e), "장씩"],
        ]}
      />
      <p className={v.caption}>
        8시간 고정 표면에서 기준 영상과 합금 영상을 같은 노출로 각각 얻는 경우입니다. 잡음이 독립적인 경우만
        계산합니다. 기준 영상 {Math.ceil(needed / n / e)}장과 시편 영상 {Math.ceil(needed / n / e)}장을
        찍더라도 빛의 세기나 위치가 함께 변하면 평균만으로는 해결되지 않습니다.
      </p>
    </div>
  );
}
