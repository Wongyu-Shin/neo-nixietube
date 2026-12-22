"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks } from "../charts";
import { saveText } from "../../study/Controls";
import info from "../split.json";
import { names, plates, ideal, fly, required, equilibration, type Tag, type Loss } from "./model";
import { pct } from "../charts";
const series = (name: string, values: number[]) => ({ name, values });
const show = (v: number | null, u: string) => (v === null ? "다른 누설만으로 초과" : short(v) + " " + u);
const flightOptions = {
  perfect: "손실 없음",
  short: "두 방울을 잇는 자국",
  decay: "시간에 따른 소실",
  both: "두 효과를 함께",
};

function Geometry({
  tag,
  i,
  polarity,
  charge,
  joined = false,
}: {
  tag: Tag;
  i: number;
  polarity: number;
  charge: number;
  joined?: boolean;
}) {
  const plate = plates[tag],
    { r, inner, outer, half, path } = plate,
    v = path[i];
  const side = polarity >= 0 ? ["+", "−"] : ["−", "+"];
  const metal = charge > 0 ? side : ["0", "0"];
  const pad = joined && polarity !== 0 ? [...side].reverse() : ["0", "0"];
  const pos = (r + v.gap / 2) * 9.8,
    cy = 68 + v.y * 9.8;
  const tone = (t: string) => (t === "+" ? inks[0] : t === "−" ? inks[1] : "#c3cad6");
  return (
    <svg
      viewBox="0 0 548 285"
      className={p.drawing}
      aria-label="왼쪽은 위에서 본 전극과 방울, 오른쪽은 두 유리 사이의 단면입니다"
      role="img"
    >
      <rect x={6} y={6} width={249} height={259} rx={10} fill="#0a1119" stroke="#444c59" />
      <path d="M130.5 9v252" stroke="#384856" strokeDasharray="3 6" />
      <text x={401} y={21} textAnchor="middle" className={p.body}>
        {joined ? "전극에 전압을 건 동안" : "전극을 0 V에 연결한 뒤"}
      </text>
      {[0, 1].map((j) => (
        <rect key={j} x={274} width={261} height={12} y={64 + j * 90} rx={3} fill="#6096a7" opacity={0.62} />
      ))}
      {[0, 1].map((j) => (
        <g key={j}>
          <rect
            x={130.5 + (j ? inner : -outer) * 9.8}
            y={68 - half * 9.8}
            width={(outer - inner) * 9.8}
            height={2 * half * 9.8}
            fill="#be8b4e"
            fillOpacity={0.53}
            stroke="#e1b27b"
          />
          <circle
            cx={130.5 + (j === 0 ? -1 : 1) * pos}
            cy={cy}
            r={9.8 * r}
            fill="#556775"
            stroke={tone(metal[j])}
            strokeWidth={2.5}
            fillOpacity={0.82}
          />
          <path
            d={`M${130.5 + (j === 0 ? -1 : 1) * pos - 5.6 * r} ${cy - 4 * r} l${10 * r} ${-1.9 * r}`}
            opacity={0.22}
            stroke="#eee"
            strokeWidth={1.8 * r}
          />
          <text
            x={130.5 + (j === 0 ? -1 : 1) * pos}
            y={cy + 8}
            textAnchor="middle"
            style={{ fill: tone(metal[j]), fontSize: 23 }}
          >
            {metal[j]}
          </text>
          <g transform={`translate(${j === 0 ? 404 : 405} 0) scale(${j === 0 ? -1 : 1} 1)`}>
            {[58, 168].map((y) => (
              <g key={y}>
                <rect x={6} y={y} width={113} height={4.5} fill="#e4b168" opacity={i > 0 ? 0.52 : 1} />
                <text
                  transform={`translate(62 ${y === 58 ? 50 : 194}) scale(${j === 0 ? -1 : 1} 1)`}
                  style={{ fill: tone(pad[j]), fontSize: 19 }}
                  textAnchor="middle"
                >
                  {pad[j]}
                </text>
              </g>
            ))}
            <path
              d={`M${17 + 12 * v.gap} 76 H95 C139 83 139 146 95 154 H${17 + 12 * v.gap} C${-5 + 12 * v.gap} 147 ${-5 + 12 * v.gap} 83 ${17 + 12 * v.gap} 76Z`}
              fill="#455564"
              stroke={tone(metal[j])}
              strokeWidth={1.5}
            />
            <text
              transform={`translate(66 123) scale(${j === 0 ? -1 : 1} 1)`}
              style={{ fill: tone(metal[j]), fontSize: 22 }}
              textAnchor="middle"
            >
              {metal[j]}
            </text>
          </g>
        </g>
      ))}
      {joined && <path d="M380 116h48" stroke="#c5d5e0" strokeWidth={7} />}
      <g textAnchor="middle">
        <text x={404} y={226} className={p.body}>
          {joined ? "가운데 금속을 통해 이동" : `두 방울 사이 ${f(v.gap)} mm`}
        </text>
        <text x={404} y={250} opacity={0.69}>
          ±{short(charge)} pC
        </text>
        <text x={130} y={282}>
          ↓ {f(v.y, 1)} mm
        </text>
      </g>
    </svg>
  );
}
export function Capture() {
  const [power, setPower] = useState(5),
    [log, setLog] = useState(0),
    [ms, setMs] = useState(10),
    [reverse, flip] = useState(false);
  const plate = plates.large,
    a = plate.path[0];
  const r = 10 ** log,
    k = equilibration(a.cm, r, ms),
    q = (k * a.tm * power) / 2;
  const x = Array.from({ length: 61 }, (_, i) => (ms * i) / 60);
  return (
    <div className={s.plot}>
      <h3>끊어지기 전 · 왼쪽과 오른쪽이 통하는가</h3>
      <Geometry tag="large" i={0} polarity={reverse ? -power : power} charge={q} joined />
      <p className="hint">
        왼쪽은 위에서 본 모습, 오른쪽은 출발점에서 가로로 자른 개념도입니다. 금색은 바깥 전극, 푸른 띠는
        유리입니다. 전극에는 전압 부호를, 금속에는 순전하 부호를 적었습니다.
      </p>
      <div className={p.two}>
        <Range name="좌우 전압 차" value={power} step={0.05} min={0} max={5} onChange={setPower} unit="V" />
        <Range name="통하는 시간" value={ms} min={0.5} max={50} step={0.5} onChange={setMs} unit="ms" />
        <Range
          name="끊어지기 전 저항"
          value={log}
          min={-4}
          max={3}
          step={0.1}
          onChange={setLog}
          format={(v) => (v < 0 ? short(10 ** v * 1000) + " MΩ" : short(10 ** v) + " GΩ")}
        />
        <Choice
          name="전극 극성"
          options={{ l: "왼쪽 − · 오른쪽 ＋", r: "왼쪽 ＋ · 오른쪽 −" }}
          value={reverse ? "r" : "l"}
          onChange={(v) => flip(v === "r")}
        />
      </div>
      <Metrics
        items={[
          ["평형값에서 차지하는 비율", pct(k)],
          ["왼쪽 전하", short(reverse ? -q : q), "pC"],
          ["95%까지", short((-Math.log(0.05) * a.cm * r) / 2), "ms"],
        ]}
      />
      <Trace
        x={x}
        series={[
          series(
            "한쪽 전하량",
            x.map((v) => (equilibration(a.cm, r, v) * a.tm * power) / 2),
          ),
        ]}
        label="절댓값 pC · 접촉 시간"
        unit="ms"
        baseline={(a.tm * power) / 2}
      />
      <p>
        중앙의 가느다란 길을 저항 하나로 바꾼 계산입니다. 평형으로 가는 시간 상수는 R × Cₘ / 2입니다. {ms} ms
        안에 95%에 도달하려면 그 저항은{" "}
        <strong>{short(((-2 * ms) / (Math.log(0.05) * a.cm)) * 1000)} MΩ 이하</strong>여야 합니다. 산화막
        저항과 지속 시간은 조절해 보는 가정값입니다.
      </p>
    </div>
  );
}
const defaults = { ...ideal, life: 500, resistance: 330 };
export function Flight() {
  const [tag, select] = useState<Tag>("large"),
    [index, mark] = useState(28);
  const [setting, edit] = useState(defaults),
    [mode, setMode] = useState("perfect");
  const update = (o: Partial<typeof defaults>) => edit({ ...setting, ...o });
  const opts: Loss = {
    ...setting,
    resistance: mode === "short" || mode === "both" ? setting.resistance : null,
    life: mode === "decay" || mode === "both" ? setting.life : null,
  };
  const obj = plates[tag],
    rows = fly(obj.path, opts),
    here = rows[index],
    end = rows[28],
    threshold = required(end, 0.75, opts);
  const x = rows.map((r) => r.y);
  const peak = rows.reduce((a, b) => (a.voltage > b.voltage ? a : b));
  function save() {
    const keys = Object.keys(rows[0]) as Array<keyof typeof here>;
    saveText(
      "split-" + tag + ".csv",
      [
        "tag," + Object.keys(opts).join(",") + "," + keys.join(","),
        ...rows.map((r) => [tag, ...Object.values(opts), ...keys.map((k) => r[k])].join(",")),
      ].join("\n"),
    );
  }
  return (
    <div className={s.plot}>
      <h3>끊어진 뒤 · 남은 전하와 전위차</h3>
      <div className="picks">
        <button
          onClick={() => {
            edit(defaults);
            select("large");
            setMode("perfect");
            mark(28);
          }}
        >
          1 g 상한 예시
        </button>
        <button
          onClick={() => {
            edit({ ...defaults, drive: 0.05 });
            select("large");
            setMode("perfect");
            mark(28);
          }}
        >
          50 mV로 시작
        </button>
        <button
          onClick={() => {
            edit({ ...defaults, resistance: 325.47 });
            select("large");
            setMode("short");
            mark(28);
          }}
        >
          75% 보존 경계
        </button>
        <button
          onClick={() => {
            edit({ ...defaults, fill: 0 });
            setMode("perfect");
          }}
        >
          처음부터 절연
        </button>
      </div>
      <div className={p.two}>
        <Choice
          name="방울 합계 질량과 유리 두께"
          value={tag}
          options={names}
          onChange={(v) => select(v as Tag)}
        />
        <Choice name="분리한 뒤의 손실" options={flightOptions} value={mode} onChange={setMode} />
        <Range
          name="끊어지기 전 좌우 전압 차"
          min={0}
          max={5}
          step={0.05}
          value={setting.drive}
          unit="V"
          onChange={(drive) => update({ drive })}
        />
        <Range
          name="출발할 때 채운 비율"
          min={0}
          max={1}
          step={0.01}
          value={setting.fill}
          format={(v) => pct(v, 0)}
          onChange={(fill) => update({ fill })}
        />
        <Range
          name="이동 속도"
          min={10}
          max={300}
          step={5}
          value={setting.speed}
          unit="mm/s"
          onChange={(speed) => update({ speed })}
        />
        {opts.resistance !== null && (
          <Range
            name="분리 뒤 좌우 저항"
            min={0}
            max={5}
            step={0.01}
            value={Math.log10(setting.resistance)}
            format={(v) => short(10 ** v)}
            unit="GΩ"
            onChange={(v) => update({ resistance: 10 ** v })}
          />
        )}
        {opts.life !== null && (
          <Range
            name="독립 소실 시간 상수"
            min={5}
            max={2000}
            step={5}
            value={setting.life}
            unit="ms"
            onChange={(life) => update({ life })}
          />
        )}
      </div>
      <Geometry tag={tag} i={index} polarity={1} charge={here.charge} />
      <Range
        name="출발 후 거리"
        value={index}
        min={0}
        max={28}
        format={(i) => f(x[i], 1)}
        unit="mm"
        onChange={mark}
      />
      <p className="hint">
        옆 단면은 두 방울 사이의 틈을 과장했습니다. 단면 위아래의 금색 선은 뒤쪽으로 멀어진 전극의 위치를 겹쳐
        표시합니다. 거리 0에서는 전기적으로 막 끊어졌다고 가정합니다. 표면 전하와 방전은 끈 계산입니다.
      </p>
      <Metrics
        items={[
          ["두 방울의 전위차", short(here.voltage), "V"],
          ["한쪽 전하량", short(here.charge), "pC"],
          ["기체의 에너지", short(here.gasEnergy / 1000), "nJ"],
        ]}
      />
      <Trace
        x={x}
        series={[
          series(
            "두 방울 사이",
            rows.map((r) => r.voltage),
          ),
        ]}
        label="전위차 V · 이동"
        marker={index}
        cursor={mark}
        unit="mm"
      />
      <Trace
        x={x}
        series={[
          series(
            "한쪽 방울",
            rows.map((r) => r.charge),
          ),
          series(
            "오른쪽 바깥 전극",
            rows.map((r) => r.induced),
          ),
        ]}
        label="전하량 pC · 이동"
        marker={index}
        cursor={mark}
        unit="mm"
      />
      <Metrics
        items={[
          ["경과", short(here.time), "ms"],
          ["한쪽 용량 Cₘ", short(here.cm), "pF"],
          ["전극과의 결합 T", short(here.tm), "pF"],
        ]}
      />
      <p>
        {f(peak.y, 1)} mm에서 전위차가 {short(peak.voltage)} V까지 올라갑니다. 14 mm 지점에서는{" "}
        <b>{pct(end.remaining)}의 보존율</b>이 적용됩니다. 출발 전하가 0이면 이 비율에 관계없이 0입니다.
        왼쪽과 오른쪽은 크기가 같고 부호가 반대입니다.
      </p>
      <Grid
        heads={["목표 75% · 끝점 기준", "지금의 다른 손실을 유지할 때"]}
        rows={[
          ["필요한 두 방울 사이 저항", show(threshold.resistance, "GΩ 이상")],
          ["필요한 독립 소실 시간 상수", show(threshold.life, "ms 이상")],
        ]}
      />
      <Trace
        x={x}
        series={[
          series(
            "전기장 전체",
            rows.map((r) => r.energy / 1000),
          ),
          series(
            "누적으로 빠진 에너지",
            rows.map((r) => r.heat / 1000),
          ),
          series(
            "이동에 들인 일",
            rows.map((r) => r.work / 1000),
          ),
        ]}
        label="에너지 nJ · 이동"
        marker={index}
        cursor={mark}
        unit="mm"
      />
      <p>
        현재 위치에서 {short(rows[0].energy / 1000)} nJ로 출발한 장에 기계적 일 {short(here.work / 1000)} nJ를
        더하고 손실 {short(here.heat / 1000)} nJ를 빼면 {short(here.energy / 1000)} nJ가 됩니다. 이 가운데
        기체 안에 있는 몫은 {pct(here.gas)}입니다. 나머지는 유리와 그 밖에도 퍼져 있습니다.
      </p>
      <button className="btn" onClick={save}>
        선택한 조건의 29개 위치 내려받기
      </button>
    </div>
  );
}

export function Alignment() {
  const [tag, select] = useState("large"),
    [i, set] = useState(0);
  const rows = info.capture.filter((r) => r.tag === tag && !r.link && r.eps === 6.7);
  const y = info.offset.filter((r) => r.tag === tag);
  const eps = info.capture.filter((r) => r.tag === tag && !r.link && [0, 0.005, 0.01].includes(r.air));
  const ref = rows[0].q,
    q = rows[i].q;
  const a = plates[tag as Tag];
  return (
    <div className={s.plot}>
      <h3>전극이 유리에 붙지 않으면</h3>
      <Choice
        name="정렬 시험"
        value={tag}
        onChange={select}
        options={{ base: names.base, large: names.large }}
      />
      <Range
        name="유리와 바깥 전극 사이 공기층"
        value={i}
        min={0}
        max={rows.length - 1}
        onChange={set}
        format={(i) => String(1000 * rows[i].air)}
        unit="µm"
      />
      <Metrics
        items={[
          ["공기 환산 두께", f((a.electric + rows[i].air) * 1000), "µm"],
          ["한쪽 전하", f(q, 1), "pC"],
          ["밀착 대비", pct(q / ref)],
        ]}
      />
      <Trace
        x={rows.map((r) => 1000 * r.air)}
        series={[
          series(
            "3차원 계산",
            rows.map((r) => r.q),
          ),
          series(
            "평행판 근사",
            rows.map((r) => (a.mechanics.parallel * 5 * a.electric) / (a.electric + r.air)),
          ),
        ]}
        label="전하 pC · 공기층 두께"
        marker={i}
        cursor={set}
        unit="µm"
        dots
      />
      <p>
        전하를 담는 능력은 대략 전극이 덮는 면적을 절연층의 환산 두께로 나눈 값에 비례합니다. 유리{" "}
        {f(a.thickness * 1000, 0)} µm를 6.7로 나누고 코팅 0.17 µm를 1.93으로 나누면 합은{" "}
        {f(a.electric * 1000)} µm입니다. 공기 10 µm는 여기에 그대로 10 µm를 더합니다. 이 틈은{" "}
        <b>금속 방울과 유리 사이의 빈 곳</b>과 위치가 다릅니다.
      </p>
      <Grid
        heads={["유리 상대유전율", "밀착", "공기 5 µm", "공기 10 µm"]}
        rows={[4.6, 5.5, 6.7].map((e) => [
          e,
          ...eps.filter((z) => z.eps === e).map((z) => f(z.q, 1) + " pC"),
        ])}
      />
      <p>
        이번에는 공기층을 0으로 고정하고, 끊어지는 위치만 전극 중심에서 이동 방향으로 어긋나게 합니다. 위아래
        판은 함께 움직입니다.
      </p>
      <Trace
        x={[0, ...y.map((r) => r.offset)]}
        series={[series("끊어지는 순간", [ref, ...y.map((r) => r.tm * 2.5)])]}
        unit="mm"
        label="전하 pC · 중심 어긋남"
        dots
      />
      <p>
        4 mm 어긋나면 {f(y[3].tm * 2.5, 1)} pC입니다. 공기층과 위치 오차는 따로 바꿨습니다. 두 감소율을 그대로
        곱하면 가장자리 전기장이 달라지는 효과를 놓칩니다.
      </p>
    </div>
  );
}
