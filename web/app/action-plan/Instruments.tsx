"use client";

import { useRef, useState } from "react";
import glyphs from "../lab/glyphs.json";
import parts from "../lab/parts.json";
import { base, Icon } from "../lab/ui";
import { assess, blank, digits, eyeTest, motionTrace, template, type Protocol } from "./trials";
import styles from "./plan.module.css";

function download(name: string, data: string, svg = false) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + data], {
      type: svg ? "image/svg+xml;charset=utf-8" : "text/tab-separated-values;charset=utf-8",
    }),
  );
  link.download = name + (svg ? ".svg" : ".tsv");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}

export function FilmKit() {
  const [error, report] = useState(false);
  async function colorCopy() {
    report(false);
    try {
      const response = await fetch(base + "/lab/r4-ac.svg");
      if (!response.ok) throw new Error();
      const sheet = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
      const plates = sheet.querySelectorAll("g");
      let colored = 0;
      for (const group of plates) {
        if (!/^\d{2} \/ \d$/.test(group.querySelector("text")?.textContent ?? "")) continue;
        const contour = group.querySelector('path[fill-rule="evenodd"]');
        if (!contour) throw new Error();
        contour.setAttribute("fill", "#ed4b10");
        colored++;
      }
      if (colored !== 10) throw new Error();
      download("r4-color", new XMLSerializer().serializeToString(sheet), true);
    } catch {
      report(true);
    }
  }
  return (
    <>
      <button className="btn" onClick={colorCopy}>
        <Icon name="download" />
        교체용 주황 숫자
      </button>
      <button
        className="btn"
        onClick={() =>
          download(
            "r4-observer",
            ["trial\ttarget\tanswer", ...eyeTest().map((item, i) => [i + 1, item, ""].join("\t"))].join(
              "\r\n",
            ),
          )
        }
      >
        <Icon name="download" />
        보조자용 순서표
      </button>
      {error && (
        <span role="alert">도안을 읽지 못했습니다. 원본 A·C 도안에서 숫자만 주황색으로 인쇄하세요.</span>
      )}
    </>
  );
}

function Plate({ slot, sparse, chosen }: { slot: number; sparse: boolean; chosen: boolean }) {
  const grid = parts[slot].name.startsWith("A");
  const glyph = glyphs[slot - Number(slot > 2) - Number(slot > 10)];
  return (
    <g
      stroke={chosen ? "#ff9b59" : grid ? "#616c83" : "#41464e"}
      fill="none"
      strokeWidth=".3"
      strokeLinejoin="bevel"
      strokeLinecap="round"
    >
      {grid ? (
        <>
          {[-7, -5, -3, -1, 1, 3, 5, 7].map((x) => (
            <path key={x} d={`M${x} -8V8`} />
          ))}
          {(sparse ? [-8, 0, 8] : [-8, -6, -4, -2, 0, 2, 4, 6, 8]).map((y) => (
            <path key={y} d={`M-7 ${y}H7`} />
          ))}
        </>
      ) : (
        glyph.map((path, k) => <polyline key={k} points={path.map(([x, y]) => x + "," + -y).join(" ")} />)
      )}
    </g>
  );
}

export function ReadDeck() {
  const instrument = useRef<HTMLDivElement>(null);
  const [sparse, setSparse] = useState(true);
  const [digit, setDigit] = useState("8");
  const [deck, setDeck] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const test = deck.length > 0 && answers.length < deck.length;
  const done = deck.length > 0 && deck.length === answers.length;
  const target = test ? deck[answers.length] : digit;
  const correct = answers.filter((answer, i) => answer !== blank && deck[i] === answer).length;
  const errors = answers.filter((answer, i) => deck[i] === blank && answer !== blank).length;
  const arm = sparse ? "R4C" : "R4A";
  const [lastResult, saveResult] = useState("");
  const missed = deck.flatMap((x, i) => (x !== blank && x !== answers[i] ? [x + " → " + answers[i]] : []));
  const result = arm + " · 정답 " + correct + "/20 · 빈 화면 오인 " + errors + "/20";
  function start() {
    if (done) saveResult(result);
    setDeck(eyeTest());
    setAnswers([]);
    requestAnimationFrame(() => instrument.current?.scrollIntoView({ block: "start" }));
  }
  function reset() {
    if (done) saveResult(result);
    setDeck([]);
    setAnswers([]);
  }
  return (
    <div className="instrument" ref={instrument}>
      <div className={styles.kicker}>
        <span>01 — 12 / {arm}</span>
        <span>{test ? answers.length + 1 + " / 40" : "정면 투영"}</span>
      </div>
      {!test && !done && (
        <>
          <div className="picks">
            {[false, true].map((v) => (
              <button key={String(v)} aria-pressed={sparse === v} onClick={() => setSparse(v)}>
                {v ? "C · 가로살 1개" : "A · 가로살 7개"}
              </button>
            ))}
          </div>
          <svg
            className={styles.diagram}
            viewBox="0 -24 640 219"
            role="img"
            aria-label="01번이 관찰자 쪽에 있는 열두 장의 필름. 03번과 11번은 양극 망"
          >
            <defs>
              <linearGradient id="apFilm" x2=".8" y2="1">
                <stop stopColor="#d1dfff" stopOpacity=".19" />
                <stop offset="1" stopColor="#627393" stopOpacity=".03" />
              </linearGradient>
            </defs>
            <path d="M24 158 614 44M23 82 611 2" stroke="#8192aa" strokeOpacity=".28" strokeDasharray="4 6" />
            {parts
              .slice()
              .reverse()
              .map(({ slot, name }) => {
                const selected = name === digit;
                const grid = name.startsWith("A");
                return (
                  <g key={slot} transform={`translate(${48 + 49 * slot} ${107 - slot * 4})`}>
                    <g transform="matrix(3.3 1.35 0 5 0 0)">
                      <rect
                        x="-9.3"
                        y="-10"
                        width="18.6"
                        height="20"
                        rx=".6"
                        fill="url(#apFilm)"
                        stroke={selected ? "#ff8a4f" : grid ? "#88afff" : "#767e90"}
                        strokeWidth=".18"
                      />
                      <Plate slot={slot} sparse={sparse} chosen={selected} />
                    </g>
                    <text
                      y={selected ? -67 : -66}
                      fill={selected ? "#ff9b59" : grid ? "#abbfff" : "#ccd0d8"}
                      fontSize="15"
                      textAnchor="middle"
                    >
                      {name}
                    </text>
                    <text y="77" fill="#a1a8b4" fontSize="12" textAnchor="middle">
                      {String(slot + 1).padStart(2, "0")}
                    </text>
                  </g>
                );
              })}
          </svg>
        </>
      )}
      {!done && (
        <div className={styles.readout}>
          <svg
            className={styles.front}
            viewBox="-10 -10 20 20"
            role="img"
            aria-label="앞쪽 망과 다른 숫자가 가리는 정면 시야"
          >
            {parts
              .slice()
              .reverse()
              .map(({ slot, name }) => (
                <Plate key={slot} slot={slot} sparse={sparse} chosen={name === target} />
              ))}
          </svg>
          <div>
            <b>{test ? "주황색으로 보이는 숫자는?" : "한 장씩 강조해 보세요"}</b>
            <p className="hint">
              {test
                ? "주황색이 없으면 ‘없음’을 고르세요. 40번 모두 답한 뒤 결과를 공개합니다."
                : "위는 순서를 보려고 벌린 모습입니다. 정면은 같은 좌표에 획을 겹쳐 앞에서 가리는 부분을 지웠습니다."}
            </p>
            <div className={styles.keypad}>
              {[...digits, blank].map((value) => (
                <button
                  key={value}
                  aria-pressed={test ? undefined : digit === value}
                  onClick={() => (test ? setAnswers([...answers, value]) : setDigit(value))}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {done && (
        <div aria-live="polite">
          <b>{result}</b>
          <p>
            {correct >= 18 && errors <= 1
              ? "화면 선별 통과. 같은 망을 필름으로 확인하세요."
              : "정면에서 다시 설계할 부분을 찾으세요. 틀린 숫자와 앞쪽 층을 대조합니다."}
          </p>
          {missed.length > 0 && <p className="hint">오독한 숫자와 답 · {missed.join(", ")}</p>}
        </div>
      )}
      {lastResult && !test && <p className="hint">직전 회차 · {lastResult}</p>}
      <div className="actions">
        {!test && (
          <button className="btn primary" onClick={start}>
            {done ? "다시 시험" : "무작위 40회 시작"} <Icon name="arrow" />
          </button>
        )}
        {done && (
          <button
            className="btn"
            onClick={() =>
              download(
                "read-" + arm,
                [
                  "mesh\ttrial\ttarget\tanswer",
                  ...deck.map((x, i) => [arm, i + 1, x, answers[i]].join("\t")),
                ].join("\r\n"),
              )
            }
          >
            <Icon name="download" />
            답안 TSV
          </button>
        )}
        {(test || done) && (
          <button className="btn" onClick={reset}>
            {done ? "다른 망 선택" : "시험 취소"}
          </button>
        )}
      </div>
      <p className="hint">
        화면용 도식에는 유리, 판 두께, 연결 탭과 빛 번짐을 생략했습니다. 새 시험이나 페이지 이동 전에 답안을
        내려받으세요.
      </p>
    </div>
  );
}

export function TiltPreview() {
  const [amp, amplitude] = useState(25);
  const [cursor, seek] = useState(57);
  const trace = motionTrace(amp);
  const current = trace[cursor];
  const event = trace.findIndex((frame) => frame.triggered);
  const x = (i: number) => 67 + i * 5.8;
  const y = (mg: number) => 82 - mg * 0.112;
  return (
    <div className="instrument">
      <div className={styles.kicker}>
        <span>5 V / USB</span>
        <span>50 ms 간격 · 입력 예시</span>
      </div>
      <div className={styles.readout}>
        <svg viewBox="0 0 220 202" role="img" aria-label="거치대를 기울인 방향과 25개 LED의 밝기 단계">
          <defs>
            <radialGradient id="apGlow">
              <stop stopColor="#ffad77" />
              <stop offset=".4" stopColor="#ff4b26" />
              <stop offset="1" stopColor="#ee140b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d="M10 101H210M110 10V192" stroke="#667084" strokeDasharray="3 4" />
          <g transform={`rotate(${current.degrees} 110 101)`}>
            <path d="M19 50H201V159H19Z" stroke="#8e97a5" fill="#333941" />
            <rect
              x="38"
              y="42"
              width="144"
              height="119"
              rx="13"
              fill="#0c0e12"
              stroke="#8993a5"
              strokeWidth="1.5"
            />
            <path d="M95 42V29H125V42" stroke="#8892a2" fill="#59606f" />
            {[50, 170].map((cx, i) => (
              <g key={cx}>
                <circle cx={cx} cy="92" r="7" stroke="#606874" fill="#242930" />
                <text x={cx} y="119" fill="#bac0c6" fontSize="12" textAnchor="middle">
                  {i ? "B" : "A"}
                </text>
              </g>
            ))}
            {current.pixels.map((v, i) => (
              <g key={i} transform={`translate(${76 + (i % 5) * 17} ${65 + Math.floor(i / 5) * 17})`}>
                <rect x="-3.7" y="-4" width="7.4" height="8" rx="1.4" fill="#33211e" />
                {v > 0 && (
                  <>
                    <circle r="14" fill="url(#apGlow)" opacity={v / 11} />
                    <rect x="-3" y="-3" width="6" height="6" rx="1" fill="#ffaf8d" opacity={v / 9} />
                  </>
                )}
              </g>
            ))}
            <path d="M38 149H182" stroke="#818893" strokeWidth="2" />
          </g>
        </svg>
        <div>
          <div className={styles.value}>{current.mg} mg</div>
          <b>
            {current.glow
              ? "반전 감지 · 잔광 " + current.glow + "/18"
              : current.side
                ? "방향 기억 · 소등"
                : "첫 기울기 대기"}
          </b>
          <p className="hint">
            {event < 0
              ? "양쪽 모두 문턱을 넘지 못했습니다. 최대 각도를 키워 보세요."
              : "예시에서 반전은 " +
                (event * 0.05).toFixed(2) +
                "초에 감지됩니다. 이전 방향을 기억한 채 반대쪽 문턱까지 기다립니다."}
          </p>
        </div>
      </div>
      <svg
        viewBox="0 0 547 214"
        className={styles.diagram}
        role="img"
        aria-label="4초 동안 기울기 센서의 가로축 값과 LED 잔광 단계"
      >
        {[-340, 0, 340].map((v) => (
          <g key={v}>
            <text x="51" y={y(v) + 4} textAnchor="end" fill="#bfc4d1" fontSize="13">
              {v}
            </text>
            <path d={`M67 ${y(v)}H531`} stroke="#606a7a" strokeDasharray={v ? "4 4" : undefined} />
          </g>
        ))}
        <polyline
          points={trace.map((v, i) => x(i) + "," + y(v.mg)).join(" ")}
          fill="none"
          stroke="#93b8ff"
          strokeWidth="2.5"
        />
        <text x="10" y="178" fill="#ff9c69" fontSize="14">
          잔광
        </text>
        {trace.map((v, i) => (
          <rect
            key={i}
            x={x(i) - 2}
            y={181 - v.glow * 1.7}
            width="4"
            height={1 + v.glow * 1.7}
            fill={v.glow ? "#ff8147" : "#606a7a"}
          />
        ))}
        {[0, 1, 2, 3, 4].map((s) => (
          <text key={s} x={x(s * 20)} y="206" textAnchor="middle" fill="#a7adba" fontSize="13">
            {s}s
          </text>
        ))}
        <path d={`M${x(cursor)} 8V187`} stroke="#fff" strokeOpacity=".75" />
        <circle cx={x(cursor)} cy={y(current.mg)} r="4.5" fill="#fff" />
      </svg>
      <label htmlFor="apTime">
        시간을 움직여 보기 <output>{(cursor * 0.05).toFixed(2)} s</output>
      </label>
      <input
        id="apTime"
        type="range"
        min="0"
        max="80"
        value={cursor}
        onChange={(e) => seek(+e.target.value)}
      />
      <label htmlFor="apAngle">
        최대 기울기 <output>±{amp}°</output>
      </label>
      <input
        id="apAngle"
        type="range"
        min="0"
        max="35"
        value={amp}
        onChange={(e) => amplitude(+e.target.value)}
      />
      <p className="hint">
        파란 선은 가로축 중력 성분 1,000 × sin θ입니다. 정수로 반올림해 펌웨어에 넣은 결과입니다. 주황 막대는
        남은 단계 수입니다. 빠른 회전의 가속도와 실제 LED 광량은 포함하지 않습니다.
      </p>
    </div>
  );
}

type Assessment = ReturnType<typeof assess>;
function Measurements({ tube, stats }: { tube: boolean; stats: Exclude<Assessment, string>["stats"] }) {
  const width = tube ? 10 : 20;
  const rows = tube
    ? Array.from({ length: 6 }, (_, i) => ({
        label: stats[i * 10].key.split(" · ")[0],
        values: stats.slice(i * 10, i * 10 + 10).map(({ value }) => value),
      }))
    : stats.map(({ key, samples }) => ({ label: key, values: samples }));
  return (
    <div className={styles.matrix}>
      <p className="hint">
        {tube
          ? "숫자별 점화 전압 95백분위(V)입니다. 주황색은 120 V를 넘은 값입니다."
          : "왼쪽부터 시험 1~20회입니다. 주황색 1은 섬광 후보, 0은 미검출입니다."}
      </p>
      <div tabIndex={0} role="region" aria-label={tube ? "관별 점화 전압" : "반전별 섬광 후보"}>
        <table>
          <thead>
            <tr>
              <th scope="col">{tube ? "관" : "셀"}</th>
              {Array.from({ length: width }, (_, i) => (
                <th key={i} scope="col">
                  {i + Number(!tube)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, values }) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {values.map((x, i) => (
                  <td key={i} data-high={x > (tube ? 120 : 0)}>
                    {x}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LabSheet({ kind }: { kind: Protocol }) {
  const [verdict, show] = useState<Assessment>("");
  const tube = kind === "strike" || kind==="planar";
  return (
    <div className="instrument">
      <div className={styles.kicker}>
        <span>{kind==="planar"?"R1 ↔ P10":kind==="alloy"?"Mobile / Fixed / Empty / Sham":tube ? "R1 ↔ R2" : "Cu / Glass / Empty"}</span>
        <span>{tube ? "1,200" : kind==="alloy"?"240":"180"}회</span>
      </div>
      <h3>{tube ? "점화 시험표와 최악값 계산" : "반전 시험표와 대조군 판정"}</h3>
      <p>
        시험 전에 순서를 한 번 섞어 파일을 보관하세요. 회차마다 모든 조건이 한 번씩 나옵니다. 스프레드시트에서
        빈 열만 채운 뒤 UTF-8 탭 구분 텍스트로 저장합니다.
      </p>
      <p className="hint">
        {tube
          ? "status에 정상 OK, 미점화 MISS, 다른 숫자 동시 점등 GHOST를 씁니다. OK일 때만 strike_V에 단위 없이 V 수치를 적습니다."
          : kind==="alloy"?"event에 광학 후보가 있으면 1, 없으면 0을 적습니다. Mobile은 이동 합금, Fixed는 고정 합금, Empty는 빈 셀, Sham은 합금까지 움직이되 검출기 앞을 가린 전기 잡음 대조입니다.": "event에는 시간 조건을 만족한 섬광 후보가 있으면 1, 없으면 0을 적습니다. Glass는 같은 지름의 유리, Empty는 빈 셀입니다."}{" "}
        중단한 행은 STOP으로 표시합니다. 영상·파형과 시험 조건은 같은 시편 ID와 회차로 별도 보관하세요.
      </p>
      <div className="actions">
        <button className="btn" onClick={() => download("neo-" + kind, template(kind))}>
          <Icon name="download" />
          무작위 시험표 TSV
        </button>
        <label className={styles.upload}>
          기록한 시험표 열기
          <input
            type="file"
            accept=".tsv,.txt"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = "";
              if (f.size > 500000) return show("파일 크기가 500 kB를 초과합니다. 시험표만 따로 저장하세요.");
              try {
                show(assess(kind, await f.text()));
              } catch {
                show("파일을 읽을 수 없습니다. UTF-8 탭 구분 텍스트로 저장하세요.");
              }
            }}
          />
        </label>
      </div>
      <p className={styles.verdict} aria-live="polite">
        {typeof verdict === "string"
          ? verdict || "이 브라우저에서만 계산합니다. 파일은 서버로 보내지 않습니다."
          : verdict.summary}
      </p>
      {typeof verdict !== "string" && <Measurements tube={tube} stats={verdict.stats} />}
    </div>
  );
}
