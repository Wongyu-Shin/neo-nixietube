"use client";
import { useState, useRef, useEffect } from "react";
import { lifetime, enclose, type Envelope } from "./continuous";
import { timeLabel, type Sample } from "./charge";
import { Grid } from "../../lab/ui";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";
import { f } from "../tilt/Chart";

const outward = (v: number, upper: boolean) =>
  Number.isFinite(v)
    ? f((upper ? Math.ceil(v * 10000) : Math.floor(v * 10000)) / 10000, 4)
    : v > 0
      ? "+∞"
      : "−∞";
type Outcome = { answer?: Envelope; error?: string; progress?: number };
export function Continuous({
  sample,
  y,
  fc,
  two,
}: {
  sample: Sample;
  y: number[][];
  fc: number;
  two: boolean;
}) {
  const active = useRef<number | null>(null);
  const [state, set] = useState<Outcome>({});
  useEffect(
    () => () => {
      if (active.current !== null) window.clearTimeout(active.current);
    },
    [],
  );
  function run() {
    const iter = enclose(sample, y, fc, two);
    function chunk() {
      try {
        const z = iter.next();
        if (z.done) {
          set({ answer: z.value });
          active.current = null;
          return;
        }
        set({ progress: z.value });
        active.current = window.setTimeout(chunk, 4);
      } catch (e) {
        active.current = null;
        set({ error: String(e) });
      }
    }
    set({ progress: 0 });
    active.current = window.setTimeout(chunk, 8);
  }
  const a = state.answer,
    busy = state.progress !== undefined;
  const when = (q: number) => (q === 0 ? "0초 극한" : timeLabel(lifetime(q, sample.dt[0])));
  return (
    <div className={c.bound}>
      <button className="btn" type="button" disabled={busy} onClick={run}>
        모든 소실 시간으로 넓혀서 검산
      </button>
      {busy && (
        <button
          className="btn"
          type="button"
          onClick={() => {
            if (active.current !== null) window.clearTimeout(active.current);
            set({});
          }}
        >
          계산 중지
        </button>
      )}
      <p className={s.note}>
        위에서 고른 시간과 관계없이 0보다 큰 모든 소실 시간과 손실 없음까지 검사합니다. 나머지 입력은 그대로
        씁니다. 계산한 양 끝의 목표 오차는 각각 0.002 µC/m²입니다.
      </p>
      <div role="status">
        {busy && <>검사한 구간 {state.progress}개</>}
        {state.error && <p>계산을 마치지 못했습니다. {state.error}</p>}
        {a && (
          <div
            className={d.result}
            data-testid="full-clock"
            data-alert={a.kind !== "bounded" || (a.lo <= 0 && a.hi >= 0)}
          >
            {a.kind === "both" ? (
              <>
                <strong>양쪽 모두 크기를 제한할 수 없습니다</strong>소실이 빨라지는 만큼 처음 밀도를 키워도
                허용되는 기록이 생깁니다. 이 모형만으로 처음의 양을 결정할 수 없습니다.
              </>
            ) : a.kind === "none" ? (
              <>
                <strong>소실 시간을 바꿔도 맞지 않습니다</strong>측정 오차와 유리 치수, 전하 분포와 시간
                모형을 다시 확인하세요.
              </>
            ) : (
              <>
                <strong>
                  {a.kind === "open" ? "추가 계산 필요 · " : ""}바깥 경계 {outward(a.lo, false)} ~{" "}
                  {outward(a.hi, true)} µC/m²
                </strong>
                {Number.isFinite(a.min) && (
                  <>
                    실제로 식을 만족하는 해를 {f(a.min, 4)}와 {f(a.max, 4)}에서 찾았습니다.{" "}
                  </>
                )}
                {a.kind === "bounded"
                  ? "목표 정밀도에 도달했습니다."
                  : "분할 한도에 도달해 경계가 더 좁아질 수 있습니다."}{" "}
                두 경계 사이에 맞지 않는 값도 있을 수 있습니다.{" "}
                {a.lo > 0 || a.hi < 0
                  ? "평균 0은 바깥 경계에서도 제외됩니다."
                  : "바깥 경계로는 평균 0을 제외하지 못합니다."}
              </>
            )}
          </div>
        )}
      </div>
      {a && a.parts.length > 0 && (
        <details className={c.expand}>
          <summary>
            나눠 본 구간 {a.count}개 중 가능성이 남은 구간 {a.parts.length}개
          </summary>
          <p className={s.note}>
            구간 전체를 감싸도록 계산했습니다. 표시한 소실 시간은 반올림했으며 각 구간의 끝이 실제로 가능한
            값이라는 뜻은 아닙니다.
          </p>
          <Grid
            heads={["소실 시간 범위", "외부 하한", "외부 상한"]}
            rows={a.parts.map((v) => [
              when(v.l) + " ~ " + when(v.r),
              outward(v.low, false),
              outward(v.high, true),
            ])}
          />
        </details>
      )}
    </div>
  );
}
