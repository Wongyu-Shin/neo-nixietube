"use client";
import { useState, useRef, useEffect } from "react";
import { Range, Choice, saveText, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import b from "./bench.module.css";
import { Grid } from "../../lab/ui";
import { Numerals } from "../Plate";
import plate from "../p10.json";
import { score, tasks, grids, names, exportResults, type Result, type Pattern, type Target } from "./trial";

function Strip({
  width,
  digit,
  pattern,
  dim,
}: {
  width: number;
  digit: number;
  pattern: Pattern;
  dim: number;
}) {
  return (
    <div className={b.clip}>
      <svg
        style={{ width: width * 1.32, minWidth: width * 1.32 }}
        viewBox="-33 -18 66 36"
        aria-label="판독용 전극 화면"
        role="img"
      >
        <rect x="-33" y="-18" height="36" width="66" fill="#08090a" />
        {plate.faces.map((p, i) => (
          <path
            key={i}
            d={p}
            fillRule="evenodd"
            fill={i === digit ? "#ff9650" : "#a6a6b6"}
            opacity={i === digit ? 1 : dim / 100}
          />
        ))}
        {pattern !== "none" && (
          <path
            d={pattern === "vertical" ? plate.vertical : plate.screen}
            fillRule="evenodd"
            fill="#333d43"
          />
        )}
      </svg>
    </div>
  );
}

export default function Reader() {
  const [width, size] = useState(190),
    [dim, fade] = useState(30),
    [digit, choose] = useState(8);
  const [pattern, mesh] = useState<Pattern>("slanted"),
    [cycle, run] = useState(false);
  const [queue, assign] = useState<Target[]>([]),
    [log, record] = useState<Result[]>([]),
    [repeats, set] = useState(1);
  const [frozen, block] = useState(false);
  const timer = useRef(0),
    covered = useRef(false),
    area = useRef<HTMLDivElement>(null),
    [small, crop] = useState(false);
  const current = queue[log.length];
  useEffect(() => {
    const areaRef = area.current!;
    const watch = new ResizeObserver(() => crop(areaRef.clientWidth < width * 1.32));
    watch.observe(areaRef);
    return () => watch.disconnect();
  }, [width]);
  useEffect(() => {
    if (!cycle) return;
    const id = setInterval(() => choose((i) => (i + 1) % 10), 1000);
    return () => clearInterval(id);
  }, [cycle]);
  useEffect(() => {
    if (!current || frozen) return;
    covered.current = document.hidden;
    const id = requestAnimationFrame(() => {
      timer.current = performance.now();
    });
    const check = () => {
      if (document.hidden) covered.current = true;
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [current, frozen]);
  useEffect(() => {
    if (!frozen) return;
    const id = setTimeout(() => block(false), 360);
    return () => clearTimeout(id);
  }, [frozen]);
  const start = () => {
    if (small) return;
    run(false);
    block(true);
    record([]);
    assign(tasks(repeats));
  };
  const answer = (read: number) => {
    if (!current || frozen || !timer.current || small) return;
    const entry = {
      ...current,
      read,
      ms: Math.round(performance.now() - timer.current),
      hidden: covered.current,
    };
    record((prev) => [...prev, entry]);
    timer.current = 0;
    block(true);
  };
  const completed = log.length > 0 && !current;
  const pause = () => {
    assign([]);
    block(false);
  };
  const reset = () => {
    record([]);
    assign([]);
    block(false);
  };
  const grade = grids.map((pattern) => ({ pattern, ...score(log, pattern) }));
  return (
    <>
      <section className={s.plot}>
        {!current && !completed && (
          <>
            <h3>50 mm에 맞추기</h3>
            <div className={b.scale}>
              <div style={{ width, minWidth: width }} />
            </div>
            <Range name="기준선 길이" value={width} min={110} max={554} onChange={size} unit="px" />
            <Range name="꺼진 숫자의 밝기" value={dim} min={0} max={75} step={5} onChange={fade} unit="%" />
            <div className={s.toolbar}>
              {grids.map((p) => (
                <button key={p} onClick={() => mesh(p)} aria-pressed={pattern === p}>
                  {names[p]}
                </button>
              ))}
            </div>
          </>
        )}
        {current && (
          <p>
            응답 {log.length} / {queue.length} · 주황색 숫자를 선택하세요.
          </p>
        )}
        <div ref={area} className={b.stage}>
          <Strip
            width={width}
            digit={current ? (frozen ? -1 : current.digit) : digit}
            pattern={current?.pattern ?? pattern}
            dim={dim}
          />
        </div>
        {small && (
          <p className={s.warn}>
            폭이 부족해 모형이 잘립니다. 기준선을 유지한 채 가로 화면이나 더 넓은 기기를 사용하세요.
          </p>
        )}
        {!completed && (
          <div className={b.keyboard}>
            {current ? (
              <fieldset disabled={frozen || small} className={b.keys}>
                <legend>보이는 숫자</legend>
                <div className={s.numbers}>
                  {plate.faces.map((_, i) => (
                    <button key={i} type="button" onClick={() => answer(i)}>
                      {i}
                    </button>
                  ))}
                </div>
                <div className={s.toolbar}>
                  <button onClick={() => answer(-1)}>모르겠음</button>
                </div>
              </fieldset>
            ) : (
              <>
                <Numerals
                  digit={digit}
                  select={(i) => {
                    run(false);
                    choose(i);
                  }}
                />
                <div className={s.toolbar}>
                  <button onClick={() => run(!cycle)} aria-pressed={cycle}>
                    {cycle ? "멈추기" : "1초마다 변경"}
                  </button>
                  <button
                    onClick={() => {
                      run(false);
                      choose(-1);
                    }}
                  >
                    모두 끄기
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        {current && (
          <div className={s.toolbar}>
            <button onClick={pause}>여기서 그만하고 집계</button>
          </div>
        )}
        {!current && !completed && (
          <>
            <div className={s.panes}>
              <Choice
                name="대조 시험 길이"
                value={String(repeats)}
                options={{ "1": "30회 · 1세트", "2": "60회 · 2세트", "4": "120회 · 4세트" }}
                onChange={(value) => set(+value)}
              />
            </div>
            <div className={s.toolbar}>
              <button disabled={small} onClick={start}>
                무작위 시험 시작
              </button>
            </div>
          </>
        )}
        {completed && (
          <>
            <Metrics
              items={[
                ["기록", String(log.length), "회"],
                ["화면 이탈", String(log.filter((r) => r.hidden).length), "회"],
              ]}
            />
            <Grid
              heads={["조건", "정답 / 응답", "정답 중앙 시간", "오독"]}
              rows={grade.map((g) => [
                names[g.pattern],
                g.correct + " / " + g.count,
                g.median === null ? "—" : Math.round(g.median) + " ms",
                g.errors.join(", ") || "—",
              ])}
            />
            <div className={s.toolbar}>
              <button onClick={() => saveText("p10-read.csv", exportResults(log, width, dim))}>
                기록 CSV 저장
              </button>
              <button onClick={reset}>지우고 다시 준비</button>
            </div>
            <p className={s.quiet}>
              탭을 떠난 응답은 CSV에 hidden=1로 남고 집계에서 빠집니다. 물음표는 모르겠음을 뜻합니다. 응답
              시간은 화면을 보고 버튼을 누르는 동작까지 포함합니다.
            </p>
          </>
        )}
      </section>
    </>
  );
}
