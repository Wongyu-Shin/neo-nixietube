"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import { Switch, Strip, Plot, f, cool, warm } from "./Chart";
import inv from "./inverse.json";
import { points } from "./decode";
import skin from "./skin.json";
import prof from "./profiles.json";
const variants = {
  bare: "막 없음",
  plain: "균일 3 nm",
  large: "1.80 mm 주기 · 최대 3 nm",
  narrow: "0.60 mm 주기 · 최대 3 nm",
  limit: "0.45 mm 주기 · 최대 3 nm",
  alias: "0.36 mm 주기 · 최대 3 nm",
  alias10: "0.36 mm 주기 · 최대 10 nm",
  wide10: "0.60 mm 주기 · 최대 10 nm",
  carrier: "0.20 mm 주기 · 최대 3 nm",
};
const samples = { blank: "전하 없음", faint: "약한 전하", line: "아홉 점", mix: "세 가지 주기" };
const match = (name: string, film: string) => (q: { key: string; film: string }) => q.key === name && q.film === film;
export function Skin() {
  const [key, set] = useState<keyof typeof samples>("blank"),
    [film, change] = useState("alias"),
    [op, pick] = useState("line");
  const here = match(key, film);
  const item = prof.data.find(here)!,
    stats = prof.stats.find(here)!,
    hits = prof.light.filter(here);
  const rows = skin.rows.filter(here);
  const trial = skin.data.find(here)!;
  const selected = op === "shift" ? 1 : 0;
  const both = op === "line";
  const inputs = inv.data[key].q;
  const result = both ? item.pred : points.map((i) => rows[selected][("q" + i) as "q0"]);
  const given = item.glass.map((_, i) =>
    !trial.mode ? trial.peak : 0.5 * trial.peak * (1 + Math.cos((2 * Math.PI * trial.mode * i) / 27 + 0.31)),
  );
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>밝기의 원인이 전하일까, 남은 막일까</b>
        <span>가상 입력 36종</span>
      </div>
      <div className={s.two}>
        <Choice name="전하 입력" value={key} onChange={(v) => set(v as keyof typeof samples)} options={samples} />
        <Choice name="투명한 잔막" value={film} onChange={change} options={variants} />
      </div>
      <Switch
        name="잔막 판독 방식"
        value={op}
        change={pick}
        options={{ raw: "이웃끼리 빼기", shift: "반 칸 맞추기", line: "두 줄 전체로 추정" }}
      />
      <Strip
        q={result}
        truth={inputs}
        note={key === "blank" ? "흰 선은 모두 0입니다. 색이 보이면 전하로 오인한 것입니다." : "주기 안의 위치 0~8"}
      />
      <Metrics
        items={[
          ["전하 오차", f(both ? stats.error : rows[selected].error, 4), "µC/m²"],
          ["가장 큰 오차", f(both ? stats.peak : rows[selected].worst, 4), "µC/m²"],
          ["밝기 잔차", f(both ? stats.residue : rows[selected].rms, 4), "%p"],
        ]}
      />
      <Grid
        heads={["판독 자료", "전하 오차 (µC/m²)"]}
        rows={[
          ["이웃의 두 폭", f(rows[0].error, 4)],
          ["반 칸 맞춘 두 폭", f(rows[1].error, 4)],
          ["가로 두 줄 전체", f(stats.error, 4)],
        ]}
      />
      <p className={s.note}>
        앞의 두 방식은 18개 차이값, 마지막 방식은 360곳의 밝기를 씁니다. 서로 다른 개수와 종류의 자료로 만든 밝기 잔차를
        같은 기준으로 비교하면 안 됩니다.
      </p>
      {both && (
        <>
          <Plot
            title="유리 윗면의 막 두께"
            unit="nm"
            lines={[
              ["입력", warm, given],
              ["추정", cool, item.glass],
            ]}
            markers
            domain={["0", "1.73 mm"]}
          />
          <Grid
            heads={["위치당 감광점", "전하 오차 중앙값", "95백분위 (µC/m²)"]}
            rows={hits.map((v) => [v.count, f(v.median, 3), f(v.p95, 3)])}
          />
          <p className={s.note}>
            위 막대는 잡음 없이 계산했습니다. 이 표는 교정표를 고정한 채 시료와 빈 유리의 밝기 잡음을 각각 바꾼
            2,048번의 모의 촬영입니다.
          </p>
        </>
      )}
      <details>
        <summary>원래 카메라 두 줄의 밝기</summary>
        <Plot
          title="10 µm 폭마다 평균"
          unit="%"
          lines={[
            ["A", warm, item.line[0].map((x) => 100 * x)],
            ["B", cool, item.line[1].map((x) => 100 * x)],
          ]}
          domain={["0", "1.79 mm"]}
        />
      </details>
    </div>
  );
}
