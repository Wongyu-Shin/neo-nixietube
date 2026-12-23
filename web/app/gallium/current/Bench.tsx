"use client";
import { useRef, useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Curves } from "../memory/Bench";
import { options, F } from "../memory/model";
import { circuit, design, demo, grid, fit, success, seconds, estimate, make, title, type Fit } from "./model";
import v from "../orbit/drum.module.css";
const names = ["두 선 · 0.30 mm", "두 선 · 1 mm", "한 선 · 0.30 mm"];
const circuits = [0, 2];
function Tabs({ i, set, all = false }: { i: number; set: (x: number) => void; all?: boolean }) {
  return (
    <div className="picks">
      {(all ? [0, 1, 2] : circuits).map((j) => (
        <button key={j} aria-pressed={i === j} onClick={() => set(j)}>
          {names[j]}
        </button>
      ))}
    </div>
  );
}
export function Charge() {
  const [i, pick] = useState(0),
    [c, cap] = useState(2),
    [r, rf] = useState(4),
    [bias, set] = useState(20),
    [at, read] = useState(23),
    [j, ch] = useState(0);
  const C = circuit.caps[c],
    R = circuit.res[r],
    g = grid(i, C, R);
  const a = demo(i, C, R, bias);
  const b = a.rows[j];
  return (
    <div className={v.lab}>
      <h3>전류와 측정 범위</h3>
      <Tabs
        i={i}
        set={(x) => {
          pick(x);
          ch(0);
        }}
        all
      />
      <svg
        className={v.diagram}
        viewBox="0 0 440 208"
        role="img"
        aria-label="전극에서 증폭기 음의 입력으로, 커패시터와 병렬 저항을 거쳐 출력으로 이어진 적산 회로"
      >
        <g fill="none" strokeWidth="1.9" stroke="#86cbd0">
          <path d="M35 120H164M126 120V33H190l6 -7 9 14 8 -14 8 14 8 -14 8 14 6 -7H303V139H267M126 74H211M222 74H303M211 60V88M222 60V88M303 139H410M145 175V158H164M132 175H158M137 180H153M141 185H149" />
          <path stroke="#f1b980" fill="#332d27" d="M164 92V187L267 139Z" />
        </g>
        <g fill="#86cbd0">
          {[
            [126, 74],
            [126, 120],
            [303, 74],
            [303, 139],
            [35, 120],
            [410, 139],
          ].map(([x, y]) => (
            <circle key={x + "-" + y} cx={x} cy={y} r="4" />
          ))}
        </g>
        <g textAnchor="middle">
          <text x="217" y="18" className={v.name}>
            누설 경로 {R} TΩ
          </text>
          <text x="56" y="102" className={v.name}>
            {j ? "Q" : "R"} 전극
          </text>
          <text x="245" y="59">
            {C} pF
          </text>
          <text x="177" y="125">
            −
          </text>
          <text x="177" y="163">
            +
          </text>
          <text x="209" y="144" className={v.name}>
            증폭기
          </text>
          <text x="86" y="180">
            공통 전위
          </text>
          <text x="365" y="119" className={v.name}>
            {F(b.v[at], 4)} V
          </text>
          <text x="363" y="163">
            출력 기록
          </text>
        </g>
      </svg>
      <div className={v.pair}>
        <Choice
          name="전하를 받는 커패시터"
          options={options(circuit.caps.map((c) => c + " pF"))}
          value={String(c)}
          onChange={(s) => cap(+s)}
        />
        <Choice
          name="등가 병렬 저항"
          options={options(circuit.res.map((r) => r.toLocaleString("ko-KR") + " TΩ"))}
          value={String(r)}
          onChange={(s) => rf(+s)}
        />
      </div>
      <Range name="항상 흐르는 전류" min={-20} max={20} value={bias} onChange={set} unit="fA" />
      {i !== 2 && (
        <div className="picks">
          {["R 전극", "Q 전극"].map((x, y) => (
            <button key={x} aria-pressed={j === y} onClick={() => ch(y)}>
              {x}
            </button>
          ))}
        </div>
      )}
      <Curves
        curves={[b.v, b.v.map(() => 2), b.v.map(() => -2)]}
        labels={["요구 출력", "상한", "하한"]}
        tags={circuit.sec.map((t) => F(t, 2) + "초")}
        index={at}
        unit="V"
      />
      <Range
        name="회로를 볼 시각"
        min={0}
        max={23}
        value={at}
        onChange={read}
        format={(x) => F(circuit.sec[x], 2)}
        unit="s"
      />
      <Metrics
        items={[
          ["커패시터에 남은 양", F(C * b.v[at], 4), "pC"],
          ["저항으로 빠진 양", F(b.leak[at], 4), "pC"],
          ["입력 합계", F(b.charge[at], 4), "pC"],
        ]}
      />
      <p className={v.note} data-bad={g.peak >= 2}>
        {a.peak >= 2
          ? "예시부터 ±2 V 범위를 넘습니다."
          : g.peak >= 2
            ? "이 예시는 들어오지만 다른 부호나 전하에서는 범위를 넘을 수 있습니다."
            : "기준 모양과 입력 범위에서는 출력 여유가 있습니다."}{" "}
        예시 최대 {F(a.peak, 3)} V, 전하의 부호와 위치, 전류 ±20 fA를 모두 고려한 기준 치수 최대{" "}
        {F(g.peak, 3)} V입니다.
      </p>
      <p className={v.caption}>
        가로축은 뒤로 갈수록 간격이 넓은 24개 시각입니다. 방울 +40 pC, 유리 안쪽 +1 pC, 바깥은 0인 예시입니다.
        한계를 넘는 구간은 회로가 내야 하는 전압을 연장해 보입니다.
      </p>
      <Grid
        heads={["전체 판독 결과에 섞인 오차", "pC"]}
        rows={[
          ["24점으로만 적분한 상한", F(g.coarse, 6)],
          ["62.5 ms 이내로 나눈 상한", g.fast < 1e-6 ? "0.000001 미만" : F(g.fast, 6)],
          ["전압 한 칸 오차의 상한", F(g.adc, 4)],
          ["누설 전도도 0.5% 오차의 상한", F(0.005 * g.leak, 4)],
          ["저항 열잡음의 표준편차", F(g.thermal, 5)],
        ]}
      />
      <p className={v.caption}>
        앞 네 행은 이 조건에서 기존 24점 계수로 읽은 개별 영향입니다. 마지막 행은 25 °C 저항의 무작위
        변동입니다. 모두 출력이 잘리지 않는 선형 회로에서 계산했습니다.
      </p>
    </div>
  );
}
export function SelectWindow() {
  const [i, pick] = useState(0),
    [c, set] = useState(1),
    [x, noise] = useState(2),
    [j, num] = useState(4);
  const a = design.sizes.map((n) => fit(i, design.caps[c], design.drift[x], n));
  const z = a[j];
  const entry = a.find(success);
  return (
    <div className={v.lab}>
      <h3>후보 168가지에서 측정 시간 고르기</h3>
      <Tabs i={i} set={pick} />
      <div className="picks">
        {design.caps.map((u, h) => (
          <button key={u} aria-pressed={c === h} onClick={() => set(h)}>
            {u} pF
          </button>
        ))}
      </div>
      <Range
        name="예측하지 못한 잔여 전류 한계"
        min={0}
        max={design.drift.length - 1}
        value={x}
        onChange={noise}
        format={(d) => F(design.drift[d], 2)}
        unit="fA"
      />
      <Curves
        curves={[a.map((p) => p.bound), a.map((p) => p.maximum), a.map(() => 0.5)]}
        labels={["설계 조건", "추가 128조건", "판정 기준"]}
        index={j}
        tags={a.map((x) => seconds(x.n))}
        unit="pC"
      />
      <Range
        name="기록을 끝내는 시각"
        min={0}
        max={a.length - 1}
        value={j}
        onChange={num}
        format={(d) => seconds(a[d].n)}
      />
      <Metrics
        items={[
          ["설계 조건 상한", F(z.bound, 3), "pC"],
          ["추가 128조건 최대", F(z.maximum, 3), "pC"],
          ["요구 출력 최대", F(z.peak, 3), "V"],
        ]}
      />
      <p className={v.note} data-bad={!success(z)}>
        {z.n}개 시각을 사용합니다.{" "}
        {z.peak >= 2
          ? "전압이 먼저 한계에 걸립니다."
          : z.bound >= 0.5
            ? "설계한 조건에서부터 오차가 큽니다."
            : z.fail
              ? "별도 시험 " + z.fail + "개에서 0.5 pC 이상입니다."
              : "이 두 조건표에서 전압과 오차가 기준 안에 있습니다."}{" "}
        {entry
          ? "이 조합에서 두 표를 통과한 가장 짧은 시간은 " + seconds(entry.n) + "입니다."
          : "두 표를 모두 통과한 시간이 없습니다."}
      </p>
      <Grid
        heads={["오차의 구성", "설계 조건 · pC"]}
        rows={[
          ["치수·재료·방울·표면 분포", F(z.geometry, 5)],
          ["각 전압에 한 칸의 오차", F(z.read, 5)],
          ["임의의 잔여 전류", F(z.extra, 5)],
        ]}
      />
      <p className={v.caption}>
        등가 저항 1,000 TΩ, 일정한 전류 ±20 fA가 흐를 때를 기준으로 합니다. 출력 계산에는 0.1 fA와 선택한 잔여
        전류 중 큰 쪽을 더했습니다. 오차 상한에는 선택한 잔여 전류가 포함됩니다. 이 아래에서 동시에 한계까지
        바꾼 사례를 다시 확인하세요.
      </p>
    </div>
  );
}
function download(j: Fit, uv: number) {
  const url = URL.createObjectURL(
    new Blob([make(j, 1, 20, 16, true, uv)], { type: "text/csv;charset=utf-8" }),
  );
  const el = document.createElement("a");
  el.href = url;
  el.download = "integrator-" + j.key + "-" + j.n + ".csv";
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

type Outcome = ReturnType<typeof estimate>;
type Rule = {
  n: number;
  k: number[];
  uv: number;
  current: number;
  peak: number;
  vertex: number;
  bound: number;
  inside: number;
};
export function Record({ rules }: { rules: Rule[] }) {
  const [x, choose] = useState(1),
    [out, set] = useState<Outcome | null>(null);
  const [typed, name] = useState("예시");
  const job = useRef(0),
    fileBox = useRef<HTMLInputElement>(null);
  const row = rules[x],
    j = fit(0, 22, 0.02, row.n);
  const pick = (i: number) => {
    job.current++;
    choose(i);
    set(null);
  };
  const example = (q: number) => {
    job.current++;
    if (fileBox.current) fileBox.current.value = "";
    name("방울 +40 pC · 안쪽 " + q + " pC");
    set(estimate(j, make(j, q, 20, 16, true, row.uv), row.k));
  };
  const textMax = Math.max(row.bound, row.vertex, row.inside);
  async function open(file?: File) {
    if (!file) return;
    const key = ++job.current;
    name(file.name.slice(0, 65));
    set(null);
    if (file.size > 4e6) {
      set({ error: "한 회차의 4 MB 이하 CSV를 선택하세요." });
      return;
    }
    try {
      const data = await file.text();
      if (key === job.current) set(estimate(j, data, row.k));
    } catch {
      if (key === job.current) set({ error: "파일을 읽을 수 없습니다. UTF-8 CSV를 확인하세요." });
    }
  }
  return (
    <div className={v.lab}>
      <h3>두 채널 원시 전압에서 전하를 복원합니다</h3>
      <div className="picks">
        {rules.map((rule, i) => (
          <button key={i} aria-pressed={i === x} onClick={() => pick(i)}>
            {seconds(rule.n)}
          </button>
        ))}
      </div>
      <p>
        22 pF · 1,000 TΩ · 전압 오차 {row.uv} µV · 잔여 전류 {row.current} fA. R·Q 두 전압을 초 단위 시간과
        함께 기록합니다. 모의 기록에는 20 fA의 고정 전류와 {row.uv} µV 간격의 반올림을 넣었습니다.
      </p>
      <div className="picks">
        {[-1, 0, 1].map((q) => (
          <button key={q} onClick={() => example(q)}>
            {q > 0 ? "+1" : q} pC 전압 예시
          </button>
        ))}
        <button onClick={() => download(j, row.uv)}>전압 예시 저장</button>
      </div>
      <label className={v.caption}>
        원시 전압 CSV 선택{" "}
        <input
          key={x}
          ref={fileBox}
          type="file"
          aria-label="원시 전압 CSV 선택"
          style={{ display: "block", maxWidth: "100%", margin: "8px 0 14px" }}
          accept=".csv,.tsv,.txt"
          onChange={(e) => {
            void open(e.currentTarget.files?.[0]);
          }}
        />
      </label>
      <p className={v.caption}>
        첫 줄 <code>{title(j.key)}</code>. 시간 0부터 {circuit.sec[j.n - 1]}초까지 62.5 ms 이하의 간격으로
        기록합니다. 전압 단위는 V입니다. 같은 시각의 두 채널 사이에 지연이 있으면 먼저 정렬해야 합니다. 자료는
        이 브라우저에서만 처리합니다.
      </p>
      <div aria-live="polite">
        {out &&
          ("error" in out ? (
            <p className={v.note} data-bad="true" role="alert">
              {out.error}
            </p>
          ) : (
            <>
              <p className={v.caption} style={{ overflowWrap: "anywhere" }}>
                {typed} · {out.rows.toLocaleString("ko-KR")}행 · 최대 간격 {F(1000 * out.maxStep, 3)} ms
              </p>
              <Metrics
                items={[
                  ["출력 최대", F(out.peak, 4), "V"],
                  ["추정한 안쪽 전하", F(out.value, 5), "pC"],
                  ["세 조건표 최대", F(textMax, 3), "pC"],
                ]}
              />
              <p className={v.note} data-bad={textMax >= 0.5 || Math.abs(out.value) > 1 + textMax}>
                {textMax >= 0.5
                  ? "선택한 측정 시간의 오차 기준을 만족하지 못했습니다."
                  : Math.abs(out.value) > 1 + textMax
                    ? "가정한 전하량으로 설명하기 어렵습니다."
                    : "형식과 출력 범위가 맞습니다. 실제 시료의 시간비와 위치, 계측기의 누설은 별도 확인이 필요합니다."}
              </p>
              <details>
                <summary>각 시각에 전선으로 들어온 양</summary>
                <Grid
                  heads={["초", "R pC", "Q pC", "최종합에 더한 양 pC"]}
                  rows={out.Q.map(([a, b], i) => [
                    F(circuit.sec[i], 4),
                    F(a, 6),
                    F(b, 6),
                    F(a * row.k[2 * i] + b * row.k[2 * i + 1], 5),
                  ])}
                />
              </details>
            </>
          ))}
      </div>
    </div>
  );
}
