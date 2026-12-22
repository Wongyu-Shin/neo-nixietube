"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Choice, Range, Metrics } from "../../study/Controls";
import ChargeMap from "./Map";
import moving from "../sliding.json";
import bands from "../bands.json";
import extra from "../crosscheck.json";
import { sheetFor, pairs, extremes } from "./model";

const fmt = (n: number) =>
  Math.abs(n) < 1e-9
    ? "0"
    : Math.abs(n) < 0.01 || Math.abs(n) >= 10000
      ? n.toExponential(2)
      : String(+n.toPrecision(3));
const pct = (n: number) => fmt(n * 100) + "%";
const reach = ["접촉 저항 추가 없음", "추가 저항 있음 · ℓ = 5 mm", "가장자리 전류 차단"];
const ts = moving.maps.filter((d) => d.contact === 0).map((d) => d.scaled_ms);
const fields = { density: "표면에 남은 전하", volts: "방울과의 전위차" };
const time = (n: number) => (n === 0 ? "누설 없음" : fmt(n) + " ms");
export function Walk() {
  const [t, setT] = useState(8);
  const [c, setC] = useState(1);
  const [v, setV] = useState(20);
  const [u, setU] = useState("density");
  const m = ts[t];
  const here = (d: { scaled_ms: number; contact: number }) => d.scaled_ms === m && d.contact === c;
  const row = moving.maps.find(here)!;
  const sheet = sheetFor(v, m);
  const need = (d: (typeof moving.main.rows)[number]) =>
    d.required ? fmt(d.required) : d.hits === null ? "계산 생략" : "경로 없음";
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button
          onClick={() => {
            setT(8);
            setC(1);
            setV(20);
            setU("density");
          }}
        >
          처음 조건
        </button>
        <button onClick={() => setT(0)}>누설이 없다면</button>
        <button
          onClick={() => {
            setT(8);
            setC(0);
          }}
        >
          가장자리로 돌아간다면
        </button>
        <button
          onClick={() => {
            setT(8);
            setC(2);
          }}
        >
          가장자리를 막으면
        </button>
      </div>
      <div className={s.panes}>
        <Range
          name="환산 이동 시간"
          min={0}
          max={ts.length - 1}
          value={t}
          onChange={setT}
          format={(n) => time(ts[n])}
        />
        <Range name="수평 이동 속도" min={1} max={100} unit="mm/s" value={v} onChange={setV} />
        <Choice
          name="가장자리 경계"
          value={String(c)}
          options={Object.fromEntries(reach.entries())}
          onChange={(n) => setC(Number(n))}
        />
        <Choice name="표시할 값" options={fields} value={u} onChange={setU} />
      </div>
      <p className={s.quiet}>
        실제 이동 시간 <b>{fmt(4000 / v)} ms</b>에 대응하는 면저항은{" "}
        <b>{m ? fmt(sheet) + " Ω/□" : "무한대"}</b>입니다. 환산 시간을 정하고 속도만 바꾸면 같은 그림을 얻는
        면저항이 바뀝니다. 20 mm/s에서 200 ms를 고르면 10¹² Ω/□입니다.
      </p>
      <Metrics
        items={[
          ["표면 전체에 남은 순전하", pct(row.net)],
          ["원래 자국 안쪽¹", pct(row.within)],
          ["저장 에너지 비", pct(row.energy_ratio)],
          ["가장 큰 음전위의 크기", fmt(row.peak_V), "V"],
        ]}
      />
      <ChargeMap
        field={u === "volts" ? row.volts : row.density}
        radius={moving.main.radius}
        voltage={u === "volts"}
      />
      <p className={s.quiet}>
        ¹ 두 전하 비율은 모두 처음 생성한 {fmt(row.area_mm2)} pC를 분모로 씁니다. 바깥에는 부호를 포함해{" "}
        {fmt(row.available_pC - row.within * row.area_mm2)} pC가 남습니다. 여기서는 음전하가 순증가할 때 표에
        양수로 셉니다. 지도 색은 실제 부호를 따릅니다.
      </p>
      <Grid
        heads={["격자와 범위", "남은 전하", "자국 안쪽", "저장 비", "필요 초기값¹"]}
        rows={[
          [moving.main, "0.25 mm"],
          [moving.grid, "0.20 mm"],
          [moving.enlarged, "0.25 mm · 넓은 판"],
        ].map(([data, label]) => {
          const d = (data as typeof moving.main).rows.find(here)!;
          return [String(label), pct(d.net), pct(d.within), pct(d.energy_ratio), need(d)];
        })}
      />
      <p className={s.quiet}>
        ¹ 단위 µC/m². 누설 뒤의 전기장으로 기체 속 전자 증폭을 가늠하고, 거꾸로 금속이 떠나는 순간에 필요했던
        밀도를 구했습니다. 한 번의 점화도 보장하지 않습니다. 일부 시간에서만 경로를 계산했습니다.
      </p>
    </div>
  );
}

const times = [0, 20, 200, 500];
const designs: Record<string, string> = {
  0: "균일한 유리",
  1: "가로 띠 · 출발 1",
  2: "가로 띠 · 출발 2",
  9: "저항이 같은 가짜 띠",
  10: "저항 10배 · 가로",
  11: "저항 100배 · 세로",
  12: "띠 위에서도 대전",
};
export function Bands() {
  const [t, setT] = useState(2);
  const [id, setId] = useState(1);
  const [u, setU] = useState("density");
  const m = times[t];
  const { r, control, ratio, threshold, minYield } = pairs(bands.regular, id).find(
    (d) => d.r.scaled_ms === m,
  )!;
  const map = bands.maps.find((d) => d.time === m && d.id === id)!;
  const start = bands.regular.find((d) => d.id === id && d.scaled_ms === 0)!;
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="표면 처리 비교"
          options={designs}
          value={String(id)}
          onChange={(n) => setId(Number(n))}
        />
        <Choice name="띠 지도의 물리량" options={fields} value={u} onChange={setU} />
        <Range
          name="띠를 지나는 환산 시간"
          min={0}
          max={3}
          value={t}
          onChange={setT}
          format={(n) => time(times[n])}
        />
      </div>
      <Metrics
        items={[
          ["균일 유리 대비 에너지", fmt(ratio), "배"],
          ["균일 유리 대비 필요 밀도", threshold ? fmt(threshold) : "미정", "배"],
          ["처음 전하 생성 면적", pct(start.active)],
          ["남은 전하량", fmt(r.net * r.area), "pC"],
        ]}
      />
      <ChargeMap
        field={u === "volts" ? map.volts : map.density}
        radius={moving.main.radius}
        voltage={u === "volts"}
        pitch={r.pitch}
        width={r.width}
        phase={r.phase}
        along={r.along}
      />
      <Grid
        heads={["환산 " + time(m), "초기 생성량", "남은 에너지", "필요 초기 밀도"]}
        rows={[control, r].map((d, j) => [
          j ? designs[String(id)] : "균일 기준",
          fmt(d.active * d.area) + " pC",
          fmt(d.energy_pJ) + " pJ",
          d.required ? fmt(d.required) + " µC/m²" : "미정",
        ])}
      />
      <p className={s.quiet}>
        한 칸이 0.25 mm인 비교용 지도입니다. 띠 폭보다 거칠어 효과가 커 보일 수 있습니다. 아래에 더 촘촘한
        격자에서 다시 계산한 값을 실었습니다.
      </p>
      <p>
        띠를 제외한 부분에서도 처음 생성되는 전하 밀도가 달라진다면 에너지의 우열은 <b>{pct(minYield!)}</b>
        에서 갈립니다. 전하 밀도가 배가 되면 이 모형의 전위도 배가 되고 에너지는 네 배가 됩니다. 띠와 나머지
        영역의 생성량을 함께 같은 배수로 바꿀 때 적용됩니다.
      </p>
    </div>
  );
}

const refined = [0.25, 0.2, 0.125, 0.1];
const allCases = (dx: number) => (dx === 0.25 ? bands.regular : extra.rows.filter((d) => d.dx === dx));
const span = (x: number, y: number) => x.toFixed(3) + "–" + y.toFixed(3);
export function Finer() {
  const [t, setT] = useState(3);
  const [dose, setDose] = useState(100);
  const [dx, setDx] = useState(0.1);
  const m = [0, 20, 100, 200, 500][t];
  const rows = extra.rows.filter((d) => d.dx === dx);
  const controls = [
    [0, "균일 기준"],
    [1, "가로 띠"],
    [9, "저항 변화 없음"],
    [10, "저항 10배"],
    [11, "세로 띠"],
    [12, "띠 위도 대전"],
    [17, "전체 1.125배"],
    [18, "전체 1.25배"],
    [19, "전체 1.5배"],
    [20, "전체 2배"],
    [21, "전체 4배"],
    [22, "전체 13.375배"],
  ] as const;
  const compare = (id: number, name: string, ref = 0) => {
    const d = pairs(rows, id, ref).find((z) => z.r.scaled_ms === m)!;
    const f = id >= 17 ? dose / 100 : 1;
    return [
      name,
      fmt(d.r.net * f * d.r.area) + " pC",
      fmt(d.r.energy_pJ * f * f) + " pJ",
      fmt(d.ratio * f * f) + "배",
      d.r.required ? fmt(d.r.required / f) : "—",
    ];
  };
  return (
    <div className={s.plot}>
      <Range
        name="미세 격자에서 비교할 시간"
        min={0}
        max={4}
        value={t}
        onChange={setT}
        format={(i) => time([0, 20, 100, 200, 500][i])}
      />
      <Grid
        heads={["격자 간격", "에너지 비 · 최저–최고", "필요 밀도 비 · 최저–최고"]}
        rows={refined.map((h) => {
          const r = extremes(allCases(h), m);
          return [h + " mm", span(r.lo, r.hi), r.threshold ? span(r.threshold[0], r.threshold[1]) : "—"];
        })}
      />
      <p className={s.quiet}>
        한 주기를 여덟 등분해 띠 위치를 옮겼습니다. 모든 값은 같은 간격의 균일 기준과 비교한 배수입니다.
        위에서는 에너지 비가 1보다 크고 필요 밀도 비가 1보다 작을수록 유리합니다. 측정 오차나 신뢰구간을
        뜻하지 않습니다. 아래 표에서는 첫 위치의 띠만 씁니다.
      </p>
      <div className={s.panes}>
        <Choice
          name="세부 비교 격자"
          value={String(dx)}
          onChange={(s) => setDx(Number(s))}
          options={{ "0.1": "0.10 mm", "0.125": "0.125 mm", "0.2": "0.20 mm" }}
        />
        <Range name="전면 처리 뒤 대전량" min={25} max={150} value={dose} onChange={setDose} unit="%" />
      </div>
      <Grid
        heads={["처리 방법", "순전하¹", "에너지", "기준 대비", "필요값²"]}
        rows={controls.map(([i, n]) => compare(i, n))}
      />
      <p className={s.quiet}>
        ¹ 새로 드러난 면에서 1 µC/m²씩 생긴다고 출발합니다. ‘전체’ 여섯 조건에서만 이 밀도를 {fmt(dose / 100)}
        배로 바꿨습니다. ‘전체’ 뒤 숫자는 면저항 배수입니다. 13.375는 1배 재료 7/8과 100배 재료 1/8을
        가로지르는 한 줄의 직렬 등가값입니다. 2차원 흐름은 이 값과 다르게 동작합니다.
      </p>
      <p className={s.quiet}>
        ² 단위 µC/m². 이 표는 대전량이 달라진 만큼 역산해 <b>처리 전 기준으로 환산한</b> 필요 밀도를
        표시합니다. 예를 들어 처리 후에 절반만 생기면 원래 밀도는 두 배가 필요합니다. 모든 조건에서 기하와
        접촉부 자체 저항은 고정했습니다.
      </p>
      <Grid
        heads={["접촉부 변경", "순전하", "에너지", "같은 접촉부 대비", "필요값"]}
        rows={[
          compare(13, "0.05 mm · 균일", 13),
          compare(14, "0.05 mm · 띠", 13),
          compare(0, "0.5 mm · 균일"),
          compare(1, "0.5 mm · 띠"),
          compare(15, "5 mm · 균일", 15),
          compare(16, "5 mm · 띠", 15),
        ]}
      />
      <p className={s.quiet}>
        접촉부의 등가 길이만 바꾸면 띠의 장점이 유지되는지 봅니다. 기준 대비 배수는 두 행마다 균일판을 1로
        다시 잡습니다. 전면 처리 배율은 적용하지 않습니다.
      </p>
    </div>
  );
}
