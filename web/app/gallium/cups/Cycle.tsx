"use client";
import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import { Choice, Range } from "../../study/Controls";
import { Grid, Download } from "../../lab/ui";
import { f, Plot, cool, warm } from "../tilt/Chart";
import { budget, type Budget, type Key, labels, hints, eventWarning, interval, pair, stamp } from "./read";
import Solver from "./Solver";
import { cross } from "./comb";
import { Bands } from "./Bands";
import stations from "./columns.json";
import records from "./return.json";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";
const controls: [keyof Budget, string, number, number, string][] = [
  ["heads", "네 상태에 있던 두 시편 전하 크기의 합", 10000, 100, "fC"],
  ["static", "두 위치의 배경 전하 크기의 합", 5000, 100, "fC"],
  ["changed", "두 위치에서 달라진 배경 전하 크기의 합", 1600, 5, "fC"],
  ["potential", "고정된 전위차 최대", 300, 5, "mV"],
  ["capacitance", "전위 오차에 대한 채널 감도 한도", 300, 5, "pF"],
  ["drift", "두 위치에서 달라진 최대 전위차의 합", 100, 0.01, "mV"],
  ["repeat", "재정렬로 생길 수 있는 오차", 100, 1, "fC"],
  ["meter", "이동 한 번당 계측 오차", 100, 1, "fC"],
];
function Park({
  name,
  values,
  legs,
}: {
  name: Key | "custom";
  values: number[];
  legs: ReturnType<typeof stamp>["legs"];
}) {
  const [b, set] = useState(budget),
    [area, scale] = useState(4.62);
  const a = interval(values, b, area);
  const v = a.terms;
  const flag = eventWarning(name, "park", b.changed, b.drift);
  return (
    <>
      <div className={s.head}>
        <b>정지한 두 위치의 차이</b>
        <span>단위 fC</span>
      </div>
      <Grid
        heads={["측정 방향", "G · 유리", "M · 금속"]}
        rows={[
          ["① 접촉 전 · 관에서 중앙으로", ...legs[0].map((a) => f(a.y))],
          ["② 분리 후 · 중앙에서 관으로", ...legs[1].map((a) => f(a.y))],
          ["두 신호를 더한 값", ...values.map((z, j) => <b key={j}>{f(z)}</b>)],
        ]}
      />
      <details className={c.expand}>
        <summary>정지 구간에서 확인한 흔들림과 바이어스 전류</summary>
        <Grid
          heads={["이동", "처음 → 끝 표본 수", "기울기 fA", "시작 폭 fC", "도착 폭 fC"]}
          rows={legs.flatMap((leg, i) =>
            leg.map((x, j) => [
              i + 1 + " · " + "GM"[j],
              x.start + " → " + x.stop,
              f(x.bias, 2),
              f(x.pre, 3),
              f(x.post, 3),
            ]),
          )}
        />
        <p>
          앞쪽에서 일정한 기울기를 뺀 뒤 각 정지 구간에서 최대와 최소의 차이를 표시합니다. 전류가 작으면
          디지털 값이 한 칸도 변하지 않아 기울기가 0으로 보일 수 있습니다.
        </p>
      </details>
      <details className={c.expand}>
        <summary>전체 오차 ±{f(a.error)} fC에 들어간 가정 바꾸기</summary>
        <p>
          이 값들은 설계 검토용입니다. 실제 파일에서 측정한 한도를 적용하려면{" "}
          <Link href="/gallium/cups/guard#budget">전하와 전위차를 세는 범위</Link>를 먼저 확인하세요.
        </p>
        {controls.map(([k, label, max, step, unit]) => (
          <Range
            key={k}
            name={label}
            value={b[k]}
            min={0}
            max={max}
            step={step}
            unit={unit}
            onChange={(n) => set((o) => ({ ...o, [k]: n }))}
          />
        ))}
        <div className={c.actions}>
          <button onClick={() => set(budget)}>기본값</button>
          <button onClick={() => set((o) => ({ ...o, drift: 80 }))}>홀더가 각 40 mV 변함</button>
          <button onClick={() => set((o) => ({ ...o, changed: 1120 }))}>막대 오염 이동 허용</button>
        </div>
        <Grid
          heads={["영향", "최대 기여 fC"]}
          rows={[
            ["시편 전하와 끝단 감도", f(v.heads, 3)],
            ["고정 배경 전하", f(v.static, 3)],
            ["달라진 배경 전하", f(v.changed, 3)],
            ["변형된 방울과 홀더", f(v.geometry, 3)],
            ["달라진 전위차", f(v.bias, 3)],
            ["정렬 오차", f(v.repeat, 3)],
            ["왕복의 계측 오차", f(v.meter, 3)],
          ]}
        />
      </details>
      {flag && <p className={u.warn}>{flag}</p>}
      <div className={u.rule}>
        입력한 가정 아래에서 한쪽 오차는 ±{f(a.error, 2)} fC입니다. 흰 표시는 두 신호의 합입니다.
      </div>
      <Bands low={a.low} high={a.high} marks={values} delta />
      <Range
        name="실제로 떨어져 나온 면적"
        min={0.1}
        max={12.56}
        step={0.01}
        value={area}
        unit="mm²"
        onChange={scale}
      />
      <p className={s.note}>
        유리 쪽 변화를 모두 이 면적에 배분하면{" "}
        <b>
          {f(a.density[0][0], 4)} ~ {f(a.density[0][1], 4)} µC/m²
        </b>
        입니다. 입력한 면적의 불확실성이나 유리 뒷면 전하는 별도입니다. 금속과 유리의 변화량 합계는{" "}
        {f(a.sum[0])} ~ {f(a.sum[1])} fC입니다.
      </p>
    </>
  );
}
type Data = ReturnType<typeof pair>;
function CheckClock({ data }: { data: Data }) {
  const info = useMemo(() => {
    try {
      const read = data.legs.map((legs, i) => legs.map((z) => cross(z.t, z.v, data.durations[i])));
      return { read };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "시각을 확인하세요." };
    }
  }, [data]);
  return (
    <details className={c.expand}>
      <summary>60 Hz와 120 Hz를 줄인 값으로 정지 구간 교차 확인</summary>
      {info.read ? (
        <>
          <p>
            출발 전 두 묶음과 도착 뒤 한 묶음에 13개씩 썼습니다. ‘반올림’은 두 파일에서 각 디지털 값이 반
            눈금만큼 같은 쪽으로 불리하게 움직일 때의 오차입니다.
          </p>
          <Grid
            heads={["왕복", "기본 fC", "13개씩 fC", "차이 fC", "반올림 ±fC"]}
            rows={data.values.map((v, j) => {
              const a = info.read[0][j],
                b = info.read[1][j];
              return ["GM"[j], f(v, 3), f(a.y + b.y, 3), f(a.y + b.y - v, 3), f(a.round + b.round, 3)];
            })}
          />
          <Grid
            heads={["전압에 1 mV가 섞일 때", "60 Hz · fC", "120 Hz · fC"]}
            rows={info.read.flatMap((z, i) =>
              z.map((a, j) => [(i ? "밖으로 " : "안으로 ") + "GM"[j], f(a.hz60, 5), f(a.hz120, 5)]),
            )}
          />
          <p>
            두 번째 표는 각 파일의 표본 시각으로 계산한 한 주파수의 최대 영향입니다. 반올림 전의 선형
            계산입니다. 두 방법의 차이가 크면 교류 간섭과 정지 중 전하 소실, 충격을 모두 의심해야 합니다.
          </p>
        </>
      ) : (
        <p>{info.error}</p>
      )}
      <p>
        이 결과는 별도의 비교값입니다. 기본 판정과 이동 중 파형에는 적용하지 않습니다.{" "}
        <Link href="/gallium/cups/circuit#comb">13개가 필요한 이유</Link>
      </p>
    </details>
  );
}
function UserData({ set }: { set: (packet: Data | null) => void }) {
  const [text, put] = useState(["", ""]),
    [duration, seconds] = useState(["0.4", "0.4"]);
  const [error, warn] = useState(""),
    version = useRef([0, 0]);
  async function file(index: number, f?: File) {
    const id = ++version.current[index];
    put((old) => old.map((v, i) => (i === index ? "" : v)));
    set(null);
    warn("");
    if (!f) return;
    if (f.size > 512000) {
      warn("파일 하나는 512 kB 이내로 맞추세요.");
      return;
    }
    try {
      const src = await f.text();
      if (id !== version.current[index]) return;
      put((old) => old.map((v, i) => (i === index ? src : v)));
    } catch {
      if (id === version.current[index]) warn("읽지 못한 파일입니다.");
    }
  }
  return (
    <>
      <div className={s.two}>
        {["접촉 전 · 안으로", "분리 후 · 밖으로"].map((v, i) => (
          <div key={v}>
            <label>
              {v} CSV
              <input
                aria-label={v + " CSV"}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => file(i, e.currentTarget.files?.[0])}
              />
            </label>
            <label>
              이동 시간(초)
              <input
                type="number"
                aria-label={v + " 이동 시간"}
                min=".2"
                max="3"
                step=".01"
                value={duration[i]}
                onChange={(e) => {
                  const n = e.currentTarget.value;
                  seconds((old) => old.map((x, j) => (i === j ? n : x)));
                  set(null);
                  warn("");
                }}
              />
            </label>
          </div>
        ))}
      </div>
      <div className={c.actions}>
        <button
          disabled={!text.every(Boolean)}
          onClick={() => {
            try {
              const data = pair(text[0], text[1], Number(duration[0]), Number(duration[1]));
              warn("");
              set(data);
            } catch (e) {
              set(null);
              warn(e instanceof Error ? e.message : "파일을 확인하세요.");
            }
          }}
        >
          두 기록 계산
        </button>
      </div>
      {error && (
        <p className={u.warn} role="alert">
          {error}
        </p>
      )}
      <p className={s.note}>
        첫 줄은 <code>t_s,channel,out_V</code>입니다. G와 M을 번갈아 초당 총 600행으로 기록합니다. 파일은
        브라우저 안에서만 처리합니다. <Link href="/gallium/cups/circuit#file">시각과 부호 약속</Link>
      </p>
    </>
  );
}
export default function Cycle() {
  const [name, select] = useState<Key | "custom">("normal");
  const [custom, upload] = useState<Data | null>(null);
  const data = useMemo(() => (name === "custom" ? custom : stamp(name)), [name, custom]);
  const sim = name === "custom" ? null : records.cases[name];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>왕복한 전하를 읽기</b>
        <span>{sim ? "모의 전압 두 파일" : "내 기기의 기록"}</span>
      </div>
      <Choice
        name="시험 조건"
        value={name}
        options={{ ...labels, custom: "내 CSV 두 개 열기" }}
        onChange={(v) => {
          select(v as Key | "custom");
          upload(null);
        }}
      />
      <div className={c.actions}>
        {(["normal", "offset", "smudge", "fast"] as const).map((v) => (
          <button
            key={v}
            aria-pressed={name === v}
            onClick={() => {
              select(v);
              upload(null);
            }}
          >
            {labels[v]}
          </button>
        ))}
      </div>
      {name === "custom" ? <UserData set={upload} /> : <p>{hints[name]}</p>}
      {sim && (
        <div className="actions">
          {sim.names.map((file, i) => (
            <Download key={file} file={"metal-cups-leg-" + file + ".csv"}>
              {i === 0 ? "안으로" : "밖으로"} {sim.time[i]}초 CSV
            </Download>
          ))}
        </div>
      )}
      {custom &&
        custom.legs.map((a, i) => (
          <Plot
            key={i}
            lines={[
              ["G", cool, a[0].v.map((v) => v * 1000)],
              ["M", warm, a[1].v.map((v) => v * 1000)],
            ]}
            title={(i ? "분리 후" : "접촉 전") + " · 수평축은 채널별 표본 번호"}
            unit="mV"
            digits={2}
          />
        ))}
      {data && (
        <>
          <Park name={name} values={data.values} legs={data.legs} />
          {custom && <CheckClock data={custom} />}
          <p>
            아래에서는 홀더의 전위 변화와 실제 전하가 만드는 파형을 비교합니다. 위와 독립된 한도를 씁니다.
            이동 중 전하가 변하지 않고, 시편이 지정된 속도 곡선을 따라야 합니다.{" "}
            <Link href="/gallium/cups/limits#model">두 계산이 달라지는 이유</Link>
          </p>
          <Solver paired grid={data.delta} example={name} />
          <details className={c.expand}>
            <summary>위치별 입력 49개 보기</summary>
            <Grid
              heads={["이동 mm", "G 변화 fC", "M 변화 fC"]}
              rows={data.delta.map((v, i) => [stations.x[i], f(v[0], 3), f(v[1], 3)])}
            />
          </details>
        </>
      )}
    </div>
  );
}
