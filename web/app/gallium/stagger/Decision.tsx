"use client";
import { useState } from "react";
import Link from "next/link";
import { Grid } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import c from "../core/slate.module.css";
import { f, Switch } from "../tilt/Chart";
import { surfaces, type Kind } from "../core/charge";
import { bound, guarded, limit } from "./math";
import { type Example, cases } from "./scene";
import traces from "./traces.json";
import audit from "./audit.json";
const alternatives = { nominal: "기준 계산", checks: "조립 오차 포함", shell: "큰 도체로 교정" };
type Source = keyof typeof alternatives;
export function fmt(x: number, d = 3) {
  if (!Number.isFinite(x)) return "한도 없음";
  if (Math.abs(x) > 1e6 || (Math.abs(x) > 0 && Math.abs(x) < 0.5 * 10 ** -d)) return x.toExponential(2);
  return f(x, d);
}
export function Ruling({
  y,
  g,
  energy,
  noise,
  prior,
}: {
  y: number[];
  g: number[];
  energy: number;
  noise: number;
  prior: number;
}) {
  const b = bound(y, g, energy, noise, prior);
  const isOpposite = y[0] * y[1] < 0;
  const heading = b.opposite
    ? "같은 순간에 양전하와 음전하가 모두 필요합니다"
    : b.pos || b.neg
      ? "한쪽 부호만 확실합니다"
      : "정해지는 부호가 없습니다";
  return (
    <>
      <Grid
        heads={["도착", "읽은 값", "오차와 방울 영향", "현재 벽의 기여 범위 (pC)"]}
        rows={y.map((v, i) => [
          i ? "B" : "A",
          fmt(v) + " pC",
          "±" + fmt(b.cost[i]) + " pC",
          fmt(b.low[i]) + " ~ " + fmt(b.high[i]),
        ])}
      />
      <p className={c.result} data-alert={!b.opposite}>
        <strong>{heading}</strong>
        {b.pos > 0 && <>양전하는 적어도 {fmt(b.pos)} pC입니다. </>}
        {b.neg > 0 && <>음전하의 크기는 적어도 {fmt(b.neg)} pC입니다. </>}
        {!b.opposite && <>이 결과에는 서로 상쇄된 전하가 숨어 있을 수 있습니다. </>}
        {isOpposite && b.least > 0 && (
          <>
            한 부호만 남아 있었다면 시작과 끝 중 한 번은 전기장 에너지가 적어도 {fmt(b.least / 1000, 4)}{" "}
            mJ여야 합니다.{" "}
          </>
        )}
        이 범위는 전극과 오차, 전하가 남을 수 있는 위치에 대한 입력 조건이 맞을 때 성립합니다.
      </p>
    </>
  );
}
export function Demo() {
  const [kind, set] = useState<Kind>("soda"),
    [mode, pick] = useState<Example>("pair");
  const [scale, adjust] = useState(1);
  const y = traces[kind].signals[mode][60].map((x) => x * scale);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>결론을 뒤집으려면</b>
        <span>10 mm 엇갈린 모형</span>
      </div>
      <Switch name="모의 시료" value={kind} options={surfaces} change={set} />
      <Switch
        name="두 전극에 줄 자료"
        value={mode}
        options={{ ...cases, rails: "관마다 다른 부호" }}
        change={pick}
      />
      <Range name="가정한 전하 밀도의 배수" min={0} max={3} step={0.01} value={scale} onChange={adjust} />
      <Limits y={y} kind={kind} received={0} assumed key={kind} />
    </div>
  );
}
export function Limits({
  y,
  kind,
  received,
  assumed = false,
}: {
  y: number[];
  kind: Kind;
  received: number;
  assumed?: boolean;
}) {
  const [mode, select] = useState<Source>(assumed ? "nominal" : "shell");
  const [energy, setE] = useState(130),
    [noise, setN] = useState(assumed ? 0.1 : 0),
    [prior, setP] = useState(0),
    [radius, setR] = useState(1.4),
    [m, setM] = useState(0.05);
  const a = traces[kind],
    test = audit[kind].test;
  const shell = guarded(radius, m);
  const g = mode === "nominal" ? a.gain : mode === "checks" ? test.gain : [shell, shell];
  const total = received + noise;
  return (
    <>
      <Switch name="방울 영향 추정" options={alternatives} value={mode} change={select} />
      <div className={s.two}>
        <Range
          name="양 끝에서 각각 허용한 최대 에너지"
          value={energy}
          min={1}
          max={999}
          step={1}
          unit="µJ"
          onChange={setE}
        />
        <Range
          name={assumed ? "채널마다 허용한 판독 오차" : "산출 오차에 더할 여유"}
          value={noise}
          min={0}
          max={7}
          step={0.01}
          unit="pC"
          onChange={setN}
        />
        <Range
          name="처음 유리가 각 채널에 남긴 신호 한도"
          value={prior}
          min={0}
          max={8}
          step={0.01}
          unit="pC"
          onChange={setP}
        />
        {mode === "shell" && (
          <>
            <Range
              name="방울에 들어가는 구의 반지름"
              value={radius}
              min={0.25}
              max={1.5}
              step={0.05}
              unit="mm"
              onChange={setR}
            />
            <Range
              name="시작과 끝의 결합 용량 합 한도"
              value={m}
              min={0.001}
              max={0.3}
              step={0.001}
              unit="fF"
              onChange={setM}
            />
          </>
        )}
      </div>
      <p className={s.note}>
        {mode === "shell" ? (
          <>
            ‘결합 용량 합’은 채널마다 따로 제한합니다. 이 값은{" "}
            <Link href="/gallium/stagger/calibrate">큰 금속 모형과 작은 구</Link>로 얻는 간섭 상한에
            사용합니다. 같은 입력에서 두 부호를 확정하려면 두 채널 모두{" "}
            {fmt(limit(y, total, prior, energy, radius), 5)} fF 미만이어야 합니다. 0이면 이 방법으로 확정할 수
            없습니다.
          </>
        ) : mode === "checks" ? (
          <>
            선택한 표면에서 대조한 64개 출발·도착 조건 중 큰 쪽을 조합했습니다. 모든 공차가 한꺼번에 겹치는
            경우에는 별도 검증이 필요합니다.
          </>
        ) : (
          <>
            기준 셀의 방울 모양과 위치를 그대로 사용합니다. 그 형상을 바꿔도 같은 식에 새 계수를 넣을 수
            있습니다.
          </>
        )}
      </p>
      <Metrics
        items={[
          ["방울 계수 A", fmt(g[0], 4)],
          ["방울 계수 B", fmt(g[1], 4)],
          ["계측 오차", fmt(total), "pC"],
        ]}
      />
      <p className={s.note}>
        방울 계수는 에너지 상한 1 µJ의 제곱근당 pC입니다. 100 µJ에서는 이 값의 10배까지 방울 전위에
        배정합니다.
      </p>
      <Ruling y={y} g={g} energy={energy} noise={total} prior={prior} />
    </>
  );
}
