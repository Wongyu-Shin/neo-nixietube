"use client";
import { useRef, useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Range, Metrics, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import { split, trace, pairWeight, scenario, parse, bounds, transfer } from "./model";

const fmt = (v: number, n = 3) => (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n);
const demo = {
  both: "왼쪽 −10 pC, 오른쪽 +10 pC",
  jump: "표면 전위차만 변한 경우",
  weak: "양쪽 각각 0.025 pC",
  same: "두 쪽 모두 양전하",
};

export function Split() {
  const [d, thick] = useState(1),
    [delta, distance] = useState(2),
    [offset, move] = useState(0);
  const v = split(d, delta, offset, 10);
  const X = (x: number) => 320 + x * 49;
  const weights = Array.from({ length: 361 }, (_, i) => pairWeight((i - 180) / 30, d));
  const path = (left = false) =>
    "M" + weights.map((n, i) => fmt(X((i - 180) / 30)) + " " + fmt(342 - 110 * (left ? 1 - n : n))).join("L");
  return (
    <div className={s.plot}>
      <div className={s.plate}>
        <svg
          viewBox="0 0 640 388"
          role="img"
          aria-label="유리 위에서 같은 크기의 양전하와 음전하가 떨어진 거리에 따라 왼쪽과 오른쪽 전극이 읽는 비가 달라집니다."
        >
          <text x="320" y="27" fontSize="16" textAnchor="middle">
            위판 · 공기 틈 {fmt(d, 2)} mm
          </text>
          <rect x="26" width="588" y={116} height={62 * d} fill="#1d3544" />
          {[0, 1].map((i) => (
            <g key={i}>
              {[116 - 62 * d - 12, 116 + 62 * d].map((y, j) => (
                <rect
                  key={j}
                  x={26 + i * 296}
                  y={y}
                  width={292}
                  height={12}
                  rx="2"
                  fill={i ? "#d58a56" : "#71afc7"}
                />
              ))}
              <path d={path(!i)} stroke={i ? "#f69957" : "#8dd7ed"} strokeWidth="2.4" fill="none" />
              <text x={i ? 595 : 45} y="224" fontSize="16" textAnchor={i ? "end" : "start"}>
                {i ? "오른쪽" : "왼쪽"}에서 읽는 비율
              </text>
            </g>
          ))}
          <path d="M26 116H614M320 63V343M26 287H614" stroke="#94a8b5" strokeDasharray="4 5" opacity=".6" />
          <text x="30" y="202" fontSize="17">
            아래판 · 유리 {fmt(d, 2)} mm
          </text>
          {[-1, 1].map((i) => {
            const p = offset + (i * delta) / 2,
              x = X(p),
              y = 342 - 110 * pairWeight(p, d);
            return (
              <g key={i}>
                <path d={"M" + x + " 116V342"} stroke="#aab8c9" opacity=".68" strokeDasharray="2 5" />
                <circle cx={x} cy={116 + (i > 0 ? -12 : 12)} r={12} fill={i > 0 ? "#f69957" : "#8dd7ed"} />
                <g
                  transform={"translate(" + x + "," + (116 + (i > 0 ? -12 : 12)) + ")"}
                  stroke="#0b1018"
                  strokeWidth="2.8"
                >
                  <path d="M-7 0H7" />
                  {i > 0 && <path d="M0 -7V7" />}
                </g>
                <circle cx={x} cy={y} r="5" fill="#f69957" />
                <circle cx={x} cy={574 - y} r="5" fill="#8dd7ed" />
              </g>
            );
          })}
          {[-5, -2, 0, 2, 5].map((n) => (
            <text key={n} x={X(n)} y="370" fontSize="16" textAnchor="middle">
              {n}
            </text>
          ))}
          <text x="614" textAnchor="end" y="370" fontSize="15">
            mm
          </text>
        </svg>
      </div>
      <div className={s.panes}>
        <Range name="두 전하 사이" min={0} max={6} step={0.05} unit="mm" value={delta} onChange={distance} />
        <Range
          name="중심에서 이동"
          min={-2.5}
          max={2.5}
          step={0.05}
          unit="mm"
          value={offset}
          onChange={move}
        />
        <Range
          name="유리와 위쪽 틈 각각"
          min={0.25}
          max={1.15}
          step={0.05}
          unit="mm"
          value={d}
          onChange={thick}
        />
      </div>
      <Metrics
        items={[
          ["구별된 몫", fmt(v.portion * 100, 2), "%"],
          ["왼쪽 합계로 추정", fmt(v.left), "pC"],
          ["오른쪽 합계로 추정", fmt(v.right), "pC"],
          ["전체 순전하", "0", "pC"],
        ]}
      />
      <p className={s.quiet}>
        이상적인 두 반평면에서 ±10 pC를 계산한 값입니다. 표시를 겹치지 않게 위아래로 벌렸고 실제 두 지점은
        같은 평면에 있습니다. 경계에서 멀리 떨어지면 두 전하가 같은 센서에 들어가 다시 상쇄됩니다.
      </p>
    </div>
  );
}

export function Reader() {
  const [csv, set] = useState(() => trace(scenario("both")));
  const [picked, pick] = useState("both"),
    [problem, report] = useState("");
  const file = useRef<HTMLInputElement>(null);
  let result: ReturnType<typeof bounds> | undefined,
    error = problem;
  if (!error)
    try {
      result = bounds(parse(csv));
    } catch (e) {
      error = String((e as Error).message);
    }
  function useText(s: string) {
    pick("input");
    set(s);
    report("");
  }
  async function read(f?: File) {
    if (!f) return;
    if (f.size > 16000) {
      report("16 kB 이하의 전극 쌍 기록만 넣어 주세요.");
      return;
    }
    try {
      useText(await f.text());
    } catch {
      report("CSV가 열리지 않습니다. 텍스트를 아래 칸에 붙여 넣어 주세요.");
    }
  }
  return (
    <div className={s.plot}>
      <Choice
        name="전하 판독 예시"
        options={{ ...demo, input: "직접 입력 또는 CSV" }}
        value={picked}
        onChange={(id) => {
          report("");
          pick(id);
          set(id === "input" ? "" : trace(scenario(id as keyof typeof demo)));
        }}
      />
      <div className="actions">
        <input
          hidden
          type="file"
          accept=".csv,text/csv"
          ref={file}
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button className="btn" onClick={() => file.current?.click()}>
          양면 기록 열기
        </button>
        <button
          className="btn"
          disabled={!result}
          onClick={() => result && saveText("paired-sign.csv", trace(result.data))}
        >
          입력 CSV 저장
        </button>
      </div>
      <textarea
        rows={4}
        spellCheck={false}
        aria-label="양면 전극 판독 CSV"
        value={csv}
        onChange={(e) => useText(e.target.value)}
      />
      {error && (
        <p className={s.warn} role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <p className={s.status} aria-live="polite">
            <b>{result.result}</b> ·{" "}
            {picked === "input"
              ? "입력한 오차 상한과 아래 물리 조건이 유효할 때만 성립합니다."
              : "합성 예시입니다. 두 전극에 부호가 반대인 전위차 성분을 넣었습니다."}
          </p>
          <Metrics
            items={[
              ["양전하 하한", fmt(result.positive, 4), "pC"],
              ["음전하 크기 하한", fmt(result.negative, 4), "pC"],
              ["절댓값 합의 하한", fmt(result.absolute, 4), "pC"],
              ["읽은 값의 합", fmt(result.net, 4), "pC"],
            ]}
          />
          <Grid
            heads={["전극 쌍", "−(위 + 아래) pC", "가능한 최솟값", "가능한 최댓값"]}
            rows={result.data.map((v) => [v.id, fmt(v.q, 5), fmt(v.lo, 5), fmt(v.hi, 5)])}
          />
          <p className={s.quiet}>
            합의 오차 상한은 {fmt(result.err, 5)} pC입니다. 전극 밖으로 빠지는 전기장 때문에 합이 유리의
            순전하와 다를 수 있습니다. 하한이 0이라는 결과에는 부호를 구별하기에 정밀도가 부족한 상황도
            들어갑니다.
          </p>
        </>
      )}
    </div>
  );
}

export function Waves() {
  const [d, setD] = useState(1),
    [a, setA] = useState(1),
    [b, setB] = useState(25),
    [e, setE] = useState(4.6),
    [period, setLambda] = useState(4);
  const m = transfer(d, a, b / 1000, e, period);
  const comp = transfer(d, m.long, b / 1000, e, period);
  return (
    <div className={s.plot}>
      <h3>하나의 줄무늬에 맞춰 판 높이 바꾸기</h3>
      <div className={s.panes}>
        <Range
          name="공간 주기 λ"
          min={0.5}
          max={16}
          step={0.1}
          unit="mm"
          value={period}
          onChange={setLambda}
        />
        <Range name="시편의 상대유전율" min={2} max={8} step={0.1} value={e} onChange={setE} />
        <Range name="유리 두께 d" min={0.25} max={1.5} step={0.01} unit="mm" value={d} onChange={setD} />
        <Range name="유리 뒷면 공기층 b" min={0} max={100} step={5} unit="µm" value={b} onChange={setB} />
        <Range
          name="위판까지의 공기 틈 a"
          min={0.2}
          max={2.5}
          step={0.001}
          unit="mm"
          value={a}
          onChange={setA}
        />
        <div className="actions">
          <button className="btn" onClick={() => setA(d)}>
            두께와 같게
          </button>
          <button className="btn" onClick={() => setA(Math.round(m.match * 1000) / 1000)}>
            이 주기에 맞춤
          </button>
          <button className="btn" onClick={() => setA(Math.round(m.long * 1000) / 1000)}>
            긴 주기에 맞춤
          </button>
        </div>
      </div>
      <Metrics
        items={[
          ["실제 전하에 대한 감도", fmt(100 * m.charge, 3), "%"],
          ["이 주기의 상쇄 높이", fmt(m.match, 4), "mm"],
          ["긴 주기의 상쇄 높이", fmt(m.long, 4), "mm"],
        ]}
      />
      <Grid
        heads={["1 V 전위차의 영향", "오차 fC/mm²"]}
        rows={[
          ["위 전극만", fmt(m.topJump * 1000, 6)],
          ["아래 전극만", fmt(m.lowerJump * 1000, 6)],
          ["현재 두 신호의 합", fmt(m.jump * 1000, 6)],
          ["긴 주기 높이로 바꾼 합", fmt(comp.jump * 1000, 6)],
        ]}
      />
      <p className={s.quiet}>
        금속판을 연속된 면으로 두고 각 지점에서 읽는 경우입니다. 전하가 λ마다 한 번씩 같은 패턴을 반복할 때의
        진폭입니다. 1 µm 단위로 위판 위치를 반올림합니다. 1 fC는 0.001 pC입니다.
      </p>
    </div>
  );
}
