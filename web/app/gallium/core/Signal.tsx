"use client";
import { useState, useRef } from "react";
import { Replay } from "./Replay";
import { Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { f, Switch, warm, cool } from "../tilt/Chart";
import {
  density,
  model,
  initial,
  surfaces,
  analyse,
  limits,
  programs,
  parse,
  template,
  type Kind,
  type Resolution,
  type Shape,
  type Limits,
  type Reading,
} from "./charge";
import travel from "./travel.json";
import css from "./slate.module.css";
import s from "../loupe/loupe.module.css";

const values = (x: number, d = 3) => (x > 0 ? "+" : "") + f(x, d);
const names = (n: number) => (n > 0 ? "양전하" : n < 0 ? "음전하" : "미정");
const width = (kind: Kind) => travel[kind].window[0].width;
const sample = () => model("soda", "nominal", density(initial), 0, null, width("soda")).reading;

function Marks({ d, mid, late }: { d: number[]; mid: number[]; late: number[] }) {
  const top = Math.max(...d.map(Math.abs), 0.2);
  return (
    <figure>
      <svg
        viewBox="0 0 620 262"
        role="img"
        aria-label="출발부터 도착까지 60칸의 초기 밀도, 중간 판독과 도착 때 남은 밀도"
      >
        <rect width="620" height="262" rx="10" fill="#0b1119" />
        <rect x="219" y="10" width="182" height="217" fill="#193335" />
        {[-30, -10, 10, 30].map((p, i) => (
          <text key={i} x={310 + p * 9.1} y={248} fill="#bfced9" textAnchor="middle" fontSize="15">
            {p}
          </text>
        ))}
        {[d, mid, late].map((data, i) => (
          <g key={i} transform={"translate(0 " + (43 + i * 75) + ")"}>
            <line x1="37" x2="583" y1="0" y2="0" stroke="#668098" />
            {data.map((v, n) => (
              <rect
                key={n}
                x={37 + 9.1 * n}
                y={Math.min(0, (-28 * v) / top)}
                width="8.6"
                height={(28 * Math.abs(v)) / top}
                fill={v > 0 ? warm : cool}
              />
            ))}
            <text
              x="46"
              y="-10"
              fill="#d5e0ed"
              strokeWidth="5"
              stroke="#0b1119"
              paintOrder="stroke"
              fontSize="15"
            >
              {["처음", "중간", "도착"][i]}
            </text>
            {i === 1 && <path d="M373.7 -34v70" strokeDasharray="4 3" stroke="white" />}
          </g>
        ))}
      </svg>
      <figcaption className={s.note}>
        가로축은 표면이 드러날 때의 방울 중심 위치(mm)입니다. 한 칸은 1 mm입니다. 위쪽 주황은 양수, 아래쪽
        청록은 음수입니다. 배경의 초록 띠는 전극의 물리적 위치 −10~+10 mm입니다. 방울 뒤쪽의 접촉선은 중심보다
        약간 왼쪽에 있습니다.
      </figcaption>
    </figure>
  );
}

function Result({ reading, p, out = false }: { reading: Reading; p: Limits; out?: boolean }) {
  const a = analyse(reading, p);
  const invalid = a.outside || out;
  return (
    <>
      <Grid
        heads={["시점", "여유를 포함한 범위", "필요한 부호"]}
        rows={[
          ["중간", f(a.x.low) + " ~ " + f(a.x.high) + " pC", invalid ? "보류" : names(a.x.sign)],
          ["도착", f(a.y.low) + " ~ " + f(a.y.high) + " pC", invalid ? "보류" : names(a.y.sign)],
        ]}
      />
      <output className={css.result} aria-live="polite" data-alert={invalid || !a.mixed}>
        <strong>
          {invalid
            ? "입력과 가정이 맞지 않습니다"
            : a.mixed
              ? "한 부호만으로 설명할 수 없습니다"
              : "두 부호가 필요하다고 결론 내릴 수 없습니다"}
        </strong>
        {invalid
          ? "전하의 크기, 위치 또는 계기 범위를 먼저 확인하세요."
          : a.mixed
            ? "가정이 성립하면 중간에 " +
              names(a.x.sign) +
              "가 최소 " +
              f(a.x.minimum) +
              " pC, 도착 때 " +
              names(a.y.sign) +
              "가 최소 " +
              f(a.y.minimum) +
              " pC 필요합니다. 두 전하가 동시에 남았는지는 이 판정만으로 알 수 없습니다."
            : "서로 반대 부호를 요구하는 두 결과가 있어야 합니다. 신호가 서로 상쇄됐거나 잔류 전하가 작을 수 있습니다."}
      </output>
      <p className={s.note}>
        각 범위에는 계기의 오차를 포함합니다. 중간에는 출발 전하와 위치별 감도의 작은 음수까지 합쳐 ±
        {f(a.early, 4)} pC를, 도착에는 시작과 끝의 방울 영향을 합쳐 ±{f(a.last, 4)} pC를 추가했습니다.
      </p>
    </>
  );
}

export function Signal() {
  const [kind, choose] = useState<Kind>("soda"),
    [grid, mesh] = useState<Resolution>("nominal");
  const [shape, set] = useState<Shape>(initial);
  const [q0, charge] = useState(0),
    [life, fade] = useState(0),
    [noise, tolerance] = useState(0.1);
  const update = (u: Partial<Shape>) => set((old) => ({ ...old, ...u }));
  const d = density(shape),
    data = model(kind, grid, d, q0, life || null, width(kind));
  const { mid, late, reading } = data;
  const short = shape.program === "neutral" || shape.program === "uniform";
  const b = mid.beta;
  const file = "data:text/csv;charset=utf-8," + encodeURIComponent(template(reading));
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 구간에 전하 남기기</b>
        <span>가상 입력 · 한 번 통과</span>
      </div>
      <Switch
        name="자국의 부호"
        options={programs}
        value={shape.program}
        change={(program) => update({ program })}
      />
      <Marks d={d} mid={mid.remaining} late={late.remaining} />
      <div className={s.two}>
        {!short && (
          <>
            <Range
              name="두 구간의 경계"
              min={-12}
              max={12}
              unit="mm"
              value={shape.cut}
              onChange={(cut) => update({ cut })}
            />
            <Range
              name="각 구간 길이"
              min={1}
              max={18}
              unit="mm"
              value={shape.width}
              onChange={(width) => update({ width })}
            />
          </>
        )}
        {shape.program !== "neutral" && (
          <Range
            name={short ? "처음 밀도" : "첫 구간의 크기"}
            min={0}
            max={1.5}
            step={0.01}
            value={shape.scale}
            onChange={(scale) => update({ scale })}
            unit="µC/m²"
          />
        )}
        {!short && (
          <Range
            name="둘째 구간의 배율"
            min={0}
            max={1.5}
            step={0.05}
            value={shape.ratio}
            onChange={(ratio) => update({ ratio })}
            unit="배"
          />
        )}
        <Range name="출발 전하" min={-40} max={40} value={q0} onChange={charge} unit="pC" />
        <Range
          name="약 37%가 남는 거리"
          min={0}
          max={180}
          value={life}
          onChange={fade}
          format={(n) => (n ? n + " mm" : "감소 없음")}
        />
        <Range
          name="각 판독의 오차 한도"
          min={0}
          max={2}
          step={0.01}
          value={noise}
          onChange={tolerance}
          unit="pC"
        />
      </div>
      <Switch name="전하 시험 표면" options={surfaces} value={kind} change={choose} />
      <Switch
        name="세 전극의 계산 격자"
        options={{ nominal: "기본 격자", refined: "조밀한 격자" }}
        value={grid}
        change={mesh}
      />
      <Metrics
        items={[
          ["벽에 남은 총합", values(late.sum, 2), "pC"],
          ["양과 음의 절댓값 합", f(late.abs), "pC"],
          ["도착한 방울", values(late.q, 2), "pC"],
        ]}
      />
      <Grid
        heads={["방울 중심", "가운데 C", "오른쪽 R", "긴 봉 하나"]}
        rows={[mid, late].map((q, i) => [
          i ? "+30 mm" : "+7 mm",
          values(q.c) + " pC",
          values(q.r) + " pC",
          values(q.rod) + " pC",
        ])}
      />
      <p className={s.note}>
        긴 봉은 기본 격자를 기준으로 비교합니다. 이 배치에서 중간의 두 전극을 합친 값은 {f(b, 4)} × C −{" "}
        {f(1 - b, 4)} × R = {values(b * mid.c - (1 - b) * mid.r)} pC입니다. 아래 판정은 조립 오차를 고려해 앞
        계수를 0.13부터 0.40까지 허용합니다.
      </p>
      <Result
        reading={reading}
        p={{ ...limits, noise }}
        out={Math.max(mid.abs, late.abs) > limits.wall || Math.abs(late.q) > limits.qEnd}
      />
      <div className="actions">
        <button
          className="btn"
          onClick={() => {
            set(initial);
            charge(0);
            fade(0);
            tolerance(0.1);
            choose("soda");
            mesh("nominal");
          }}
        >
          처음 예시
        </button>
        <a className="btn" download="core-example.csv" href={file}>
          세 위치 신호 CSV
        </a>
      </div>
    </div>
  );
}

export function Meter() {
  const [raw, edit] = useState(() => template(sample())),
    [p, update] = useState(limits),
    [issue, setError] = useState("");
  const id = useRef(0);
  const change = (v: Partial<Limits>) => update((t) => ({ ...t, ...v }));
  let reading: Reading | undefined,
    err = issue;
  try {
    reading = parse(raw);
  } catch (e) {
    err = err || (e as Error).message;
  }
  return (
    <>
      <Replay
        apply={(v) => {
          id.current++;
          setError("");
          edit(v);
        }}
      />
      <h3 id="read" style={{ scrollMarginTop: "6rem" }}>
        세 위치의 판독표로 부호 확인
      </h3>
      <div className={s.lab}>
        <div className={s.head}>
          <b>두 채널로 세 위치 비교</b>
          <span>이 브라우저 안에서만 읽음</span>
        </div>
        <label>
          판독표 CSV · 최대 4 KiB
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const seq = ++id.current;
              if (file.size > 4096) {
                setError("파일이 큽니다. 머리글과 판독 세 줄만 남겨 주세요.");
                return;
              }
              try {
                const next = await file.text();
                if (id.current === seq) {
                  setError("");
                  edit(next);
                }
              } catch {
                if (id.current === seq) setError("판독표를 열 수 없습니다.");
              }
            }}
          />
        </label>
        <label>
          수정할 수 있는 입력
          <textarea
            rows={5}
            value={raw}
            maxLength={4096}
            spellCheck={false}
            onChange={(e) => {
              id.current++;
              setError("");
              edit(e.target.value);
            }}
          />
        </label>
        <div className="actions">
          <button
            className="btn"
            onClick={() => {
              id.current++;
              setError("");
              edit(template(sample()));
              update(limits);
            }}
          >
            가상 예시 복원
          </button>
          <a
            download="core-sample.csv"
            className="btn"
            href={"data:text/csv;charset=utf-8," + encodeURIComponent(template(sample()))}
          >
            입력 양식 겸 가상 예시
          </a>
        </div>
        <div className={s.two}>
          <Range
            name="영점 보정 후 오차"
            min={0}
            max={3}
            value={p.noise}
            step={0.01}
            unit="pC"
            onChange={(noise) => change({ noise })}
          />
          <Range
            name="출발 전하 한도"
            min={0}
            max={500}
            value={p.q0}
            unit="pC"
            onChange={(q0) => change({ q0 })}
          />
          <Range
            name="도착 전하 한도"
            min={0}
            max={1000}
            value={p.qEnd}
            unit="pC"
            onChange={(qEnd) => change({ qEnd })}
          />
          <Range
            name="벽 전하 절댓값 합 한도"
            min={1}
            max={1000}
            value={p.wall}
            unit="pC"
            onChange={(wall) => change({ wall })}
          />
          <Range
            name="가운데 선 계수 하한"
            min={0}
            max={Math.min(0.5, p.upper)}
            step={0.001}
            value={p.lower}
            onChange={(lower) => change({ lower })}
          />
          <Range
            name="가운데 선 계수 상한"
            min={Math.max(0.001, p.lower)}
            max={1}
            step={0.001}
            value={p.upper}
            onChange={(upper) => change({ upper })}
          />
          <Range
            name="음수 감도 허용 폭"
            min={0}
            max={0.01}
            step={0.0001}
            value={p.negative}
            onChange={(negative) => change({ negative })}
          />
          <Range
            name="양 끝에서 C가 읽는 비율"
            min={0}
            max={0.01}
            step={0.0001}
            value={p.refC}
            onChange={(refC) => change({ refC, terminal: refC })}
          />
          <Range
            name="출발 때 R이 읽는 비율"
            min={0}
            max={0.0001}
            step={0.000001}
            value={p.refR}
            onChange={(refR) => change({ refR })}
          />
        </div>
        {err || !reading ? (
          <p className={css.result} role="alert">
            {err}
          </p>
        ) : (
          <>
            <Metrics
              items={[
                ["중간 C", values(reading.c), "pC"],
                ["중간 R", values(reading.r), "pC"],
                ["도착 C", values(reading.end), "pC"],
              ]}
            />
            <Result p={p} reading={reading} />
          </>
        )}
        <p className={s.note}>
          이 결과는 입력한 전하와 오차 한도가 맞을 때의 수학적 판정입니다. 잘못된 위치, 전하를 잃은 시점,
          포화, 잔류 도전막은 숫자 세 줄로 확인할 수 없습니다. 도착 R은 가능한 전체 범위를 넘었는지만
          살핍니다.
        </p>
      </div>
    </>
  );
}
