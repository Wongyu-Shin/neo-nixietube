"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { short, f } from "../charts";
import { cases, reconstruction, tests, flux } from "./model";
const names = ["아래 원판", "아래 고리", "아래 보호판", "위 원판", "위 고리", "위 보호판"];
export function Pair() {
  const [index, select] = useState(1),
    [top, change] = useState(100),
    [wet, film] = useState(100),
    [net, bias] = useState(100);
  const m = cases[index * 2],
    a = reconstruction(m, 0, wet / 100, top / 100, net / 100),
    b = reconstruction(m, 1, wet / 100, top / 100, net / 100);
  const diff = a.map((v, j) => b[j] - v);
  const match = Math.max(...diff.map((x) => Math.abs(x)));
  const same = top === 100 && wet === 100 && net === 100;
  return (
    <div className={s.plot}>
      <h3>같은 전극 기록을 만들어 내는 두 조건</h3>
      <div className={s.panes}>
        <Choice
          name="접촉선 세분 횟수"
          options={{ "0": "7회", "1": "9회", "2": "11회" }}
          value={String(index)}
          onChange={(v) => select(+v)}
        />
        <Range name="젖은 면 전위 변화의 비율" min={0} max={100} value={wet} onChange={film} unit="%" />
        <Range name="위에 남은 전하의 비율" min={0} max={100} value={top} onChange={change} unit="%" />
        <Range name="초기 순전하의 비율" min={0} max={100} value={net} onChange={bias} unit="%" />
      </div>
      <button
        className="btn"
        type="button"
        onClick={() => {
          change(100);
          film(100);
          bias(100);
        }}
      >
        처음의 두 조건으로 복원
      </button>
      <Grid
        heads={["공통 센서", "없음 · 2.24 mm", "있음 · 2.26 mm", "차이 (pC)"]}
        rows={names.map((n, j) => [n, f(a[j], 5), f(b[j], 5), same ? "≈ 0" : f(diff[j], 5)])}
      />
      <p className={s.status} role="status">
        여섯 값의 최대 차이 {same ? short(m.diff) : short(match)} pC ·{" "}
        {same
          ? "반올림 전의 연립방정식에서 같은 관측을 만들었습니다."
          : "처음 해에서 지정한 항만 줄였습니다. 다른 반례가 없는지 새로 탐색하지는 않습니다."}
      </p>
      <p className={s.quiet}>
        ‘없음’과 ‘있음’은 아래 유리에 남은 전하를 뜻합니다. 표는 pC 단위입니다. 아래 유리의 차이만 남기고
        싶으면 세 조절값을 모두 0으로 옮기세요.
      </p>
      <details>
        <summary>두 시편에 각각 부여한 값</summary>
        <Grid
          heads={["방해 요인", "아래 전하 없음", "아래 전하 있음"]}
          rows={[
            "처음 금속 전하 (pC)",
            "위 전하 밀도 (µC/m²)",
            "아래 중앙 (mV)",
            "아래 가장자리 (mV)",
            "위 중앙 (mV)",
            "위 가장자리 (mV)",
          ].map((s, k) => [
            s,
            ...m.settings.map((row) => f((row[k] * (k === 0 ? net : k === 1 ? -top : wet)) / 100, 6)),
          ])}
        />
        <p>
          중앙과 가장자리의 전위는 반지름 2.85 mm 근처에서 매끄럽게 이어집니다. 중앙에 주는 가중치는 (1 +
          tanh((2.85 − r)/0.020))/2, 바깥은 나머지입니다. 입력이 100%일 때 각 항에 허용한 한도의{" "}
          {f(m.scale * 100, 1)}% 이내에서 여섯 식을 동시에 만족합니다.
        </p>
        <p>
          위쪽 전하를 0으로 고정해 같은 모양의 두 구역만 허용한 뒤 다시 풀면 한도의{" "}
          {f(cases[index * 2 + 1].scale, 1)}배가 필요합니다. 이 숫자는 이 특정 반례를 만들 수 있는지에 대한
          검사입니다.
        </p>
      </details>
    </div>
  );
}
export function Compare() {
  const [radius, choose] = useState(2),
    [m, surface] = useState(1),
    [idx, pick] = useState("0");
  const sample = [0, 1, 3, 10][m];
  const all = tests.filter((x) => x.level === 2.25 && x.mv === sample && x.radius === radius * 5);
  const v = all[+idx];
  const mode = (s: string) => (s === "hold" ? "한 번 보정 후 유지" : "전압을 걸지 않음");
  return (
    <div className={s.plot}>
      <h3>몇 개를 더 읽으면 구분할 수 있을까</h3>
      <div className={s.panes}>
        <Range
          name="2.25 mm에서 간격 오차"
          min={0}
          max={2}
          value={radius}
          onChange={choose}
          format={(i) => (i ? "±" + i * 5 + " µm" : "한 위치만")}
        />
        <Range
          name="젖은 면의 전위 편차"
          min={0}
          max={3}
          value={m}
          onChange={surface}
          format={(i) => [0, 1, 3, 10][i] + " mV"}
        />
      </div>
      <Grid
        heads={["보정 방식", "읽은 수", "오차 경계 (pC)", "0.05 pC에서"]}
        rows={all.map((t) => [
          mode(t.kind),
          t.ports,
          f(t.allowed, 6),
          t.allowed > 0.05 ? "구분 가능" : "보장 못함",
        ])}
      />
      <details>
        <summary>가장 유리한 고정 조합과 검산값</summary>
        <Choice
          name="조합을 볼 행"
          value={idx}
          onChange={pick}
          options={Object.fromEntries(all.map((r, i) => [i, mode(r.kind) + " · " + r.ports + "개"]))}
        />
        <Grid heads={["전극", "곱할 수"]} rows={v.weights.map((a, j) => [names[j], f(a, 7)])} />
        <p>
          계수의 절댓값을 합쳐 1 이하로 제한합니다. 각 전극이 최대 e까지 틀려도 합성 오차는 e 이하입니다. 아래
          전하가 없을 때 가장 큰 값 {short(v.high)} pC와 있을 때 가장 작은 값 {short(v.low)} pC 사이에 2e보다
          큰 간격이 필요합니다.
        </p>
        <p>
          이 조합의 오차 경계 {f(v.allowed, 7)} pC, 최적 고정 조합에 대한 상한 {f(v.ceiling, 7)} pC입니다.{" "}
          {v.allowed > 0
            ? "두 값의 가운데인 " + short(v.cut) + " pC를 판단선으로 둡니다."
            : "판단선을 정할 수 없습니다."}
        </p>
      </details>
    </div>
  );
}
export function BackAction() {
  const [i, move] = useState("1"),
    [pre, charge] = useState("30"),
    [depth, fine] = useState("11"),
    [band, select] = useState("20");
  const rows = flux.filter((q) => q.depth === +depth && q.h === [2, 2.25][+i] && q.bias === +pre);
  return (
    <div className={s.plot}>
      <h3>기준 전압을 바꾸면 금속 표면에서 일어나는 일</h3>
      <div className={s.panes}>
        <Choice
          name="방울의 초기 순전하"
          value={pre}
          onChange={charge}
          options={{ 0: "0 pC", 30: "+30 pC" }}
        />
        <Choice name="계산할 위치" value={i} onChange={move} options={{ "0": "2.00 mm", "1": "2.25 mm" }} />
        <Choice
          name="가장자리 평균 폭"
          value={band}
          onChange={select}
          options={{ 20: "20 µm", 50: "50 µm", 200: "200 µm" }}
        />
        <Choice
          name="전하 평균 격자"
          value={depth}
          onChange={fine}
          options={{ 7: "7회 세분", 9: "9회 세분", 11: "11회 세분" }}
        />
      </div>
      <Grid
        heads={["위 원판 (V)", "아래 원판 (pC)", "아래 가장자리", "위 가장자리", "위 전체"]}
        rows={rows.map((z) => [
          (z.mode === "hold" ? "유지 " : "") + f(z.volts, 4),
          f(z.qref, 4),
          f(band === "20" ? z.edge0_20 : band === "50" ? z.edge0_50 : z.edge0_200, 4),
          f(band === "20" ? z.edge1_20 : band === "50" ? z.edge1_50 : z.edge1_200, 4),
          f(z.avg1, 4),
        ])}
      />
      <p className={s.quiet}>
        마지막 세 열은 금속에서 유리에 닿은 부분의 평균 전하 밀도(µC/m²)입니다. 아직 유리에 전하를 남기지 않은
        상태로 초기 순전하와 원판 전압의 영향만 봅니다. 0 V와 유지 조건에서 출발한 대조군의 실제 분리 전하를
        함께 재야 합니다.
      </p>
    </div>
  );
}
