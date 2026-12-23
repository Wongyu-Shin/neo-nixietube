"use client";
import { useEffect, useState, useRef } from "react";
import { Grid } from "../../lab/ui";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f, cool, warm } from "../tilt/Chart";
import { confirmFile, measure, movie, frames, type Frame } from "./frames";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";

function Still({ file, i }: { file: Blob; i: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [shown, set] = useState<number | null>(null),
    [failed, error] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const url = URL.createObjectURL(file);
    v.src = url;
    let token = 0;
    function report(_: number, m: VideoFrameCallbackMetadata) {
      set(Math.round(m.mediaTime * 30));
      if (v) token = v.requestVideoFrameCallback(report);
    }
    if (v.requestVideoFrameCallback) token = v.requestVideoFrameCallback(report);
    return () => {
      if (token) v.cancelVideoFrameCallback(token);
      v.removeAttribute("src");
      v.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const seek = () => {
      v.pause();
      v.currentTime = (i + 0.33) / 30;
    };
    if (v.readyState >= 1) seek();
    else v.addEventListener("loadedmetadata", seek);
    return () => v.removeEventListener("loadedmetadata", seek);
  }, [i, file]);
  return (
    <>
      <video
        ref={ref}
        muted
        playsInline
        preload="auto"
        aria-label="갈륨 시연 영상 중 선택 장면"
        onError={() => error(true)}
      />
      <div
        style={{
          position: "absolute",
          left: "4%",
          top: "3%",
          maxWidth: "92%",
          background: "#0a1123ee",
          color: "white",
          borderRadius: "6px",
          padding: "6px 10px",
          fontSize: 13,
          lineHeight: 1.5,
        }}
      >
        {failed
          ? "WebM을 재생할 수 없습니다. 원본 링크와 좌표표를 사용하세요."
          : shown === null
            ? "프레임 시각 미확인"
            : shown === i
              ? "표시된 프레임 " + shown
              : "프레임 " + shown + " · 좌표는 " + i + " 기준"}
      </div>
    </>
  );
}

function Overlay({ m, empty }: { m: Frame; empty: boolean }) {
  const { tip, left, right, x, top, bottom, h } = m,
    centre = (left + right) / 2;
  return (
    <svg
      viewBox="0 0 404 720"
      role="img"
      aria-label="원본 화면의 관 끝과 은색 윤곽의 가로 범위, 관 굵기를 읽은 세로선"
    >
      {empty && (
        <>
          <rect width={404} height={720} fill="#0b1621" />
          {Array.from({ length: 17 }, (_, i) => (
            <path key={i} d={"M0 " + i * 45 + "h404M" + i * 45 + " 0v720"} stroke="#152e41" />
          ))}
          <text x="18" y="42">
            관찰 좌표 · {m.frame}번째 프레임 (0부터)
          </text>
          <text x="18" y="461">
            원본에서 읽은 위치를 나타냅니다.
          </text>
          <text x="18" y="490">
            위의 버튼으로 영상을 겹쳐 볼 수 있습니다.
          </text>
        </>
      )}
      <g fill="none" stroke="#0b1018" strokeWidth={5}>
        <path d={"M" + tip + " " + h + "H" + centre + " M" + x + " " + top + "V" + bottom} />
      </g>
      <g strokeWidth={2} strokeLinecap="round">
        <path
          d={
            "M" +
            tip +
            " " +
            h +
            "H" +
            centre +
            "M" +
            tip +
            " " +
            (h - 14) +
            "v28M" +
            centre +
            " " +
            (h - 8) +
            "v16"
          }
          stroke={cool}
        />
        <path d={"M" + left + " " + (h - 26) + "v52M" + right + " " + (h - 26) + "v52"} stroke="#d54782" />
        <path
          d={
            "M" +
            x +
            " " +
            top +
            "V" +
            bottom +
            "M" +
            (x - 9) +
            " " +
            top +
            "h18M" +
            (x - 9) +
            " " +
            bottom +
            "h18"
          }
          stroke={warm}
        />
      </g>
      <circle cx={centre} cy={h} r={4} fill={cool} />
    </svg>
  );
}
export function Clip() {
  const [rows, update] = useState(frames),
    [i, pick] = useState(0),
    [file, change] = useState<Blob | null>(null),
    [error, issue] = useState("");
  const [busy, start] = useState(false),
    [err, margin] = useState(4),
    [on, overlay] = useState<"yes" | "no">("yes");
  const m = rows[i];
  const edit = (v: Partial<Frame>) => update((prev) => prev.map((r, j) => (i === j ? { ...r, ...v } : r)));
  const current = measure(m, err);
  const first = measure(rows[0], err),
    last = measure(rows[3], err);
  const load = async (f?: File) => {
    if (busy) return;
    start(true);
    issue("");
    try {
      let content: Blob;
      if (f) content = f;
      else {
        const response = await fetch(movie, { credentials: "omit", referrerPolicy: "no-referrer" });
        if (!response.ok) throw Error();
        content = await response.blob();
      }
      await confirmFile(content);
      change(content);
    } catch (e) {
      issue(
        e instanceof Error && e.message.includes("파일")
          ? e.message
          : "원본을 열지 못했습니다. 원본 WebM을 내려받아 직접 선택할 수도 있습니다.",
      );
    } finally {
      start(false);
    }
  };
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>원본 404 × 720 · 초당 30장</b>
        <span>François Nguyen · 2024</span>
      </div>
      <div className="actions">
        {!file ? (
          <button className="btn" onClick={() => load()} disabled={busy}>
            {busy ? "확인 중" : "위키미디어에서 원본 열기"}
          </button>
        ) : (
          <button
            className="btn"
            onClick={() => {
              change(null);
              issue("");
            }}
          >
            원본 닫기
          </button>
        )}
        <a className="btn" href={movie} rel="noreferrer">
          원본 WebM 링크
        </a>
      </div>
      {error && (
        <p role="alert" className={s.note}>
          {error}
        </p>
      )}
      <details>
        <summary>내려받은 같은 파일 사용하기</summary>
        <label>
          원본 WebM 선택
          <input
            type="file"
            accept="video/webm,.webm"
            disabled={busy}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) load(f);
              e.currentTarget.value = "";
            }}
          />
        </label>
      </details>
      <p className={s.note}>
        원본 열기를 누르면 위키미디어 서버에서 약 2.5 MB를 받아 옵니다. 직접 고른 파일은 이 브라우저에서만
        확인합니다.
      </p>
      <div className="picks" role="group" aria-label="관찰 시각">
        {rows.map((r, j) => (
          <button key={r.frame} aria-pressed={i === j} onClick={() => pick(j)}>
            {f(r.frame / 30)}초
          </button>
        ))}
      </div>
      <div className={s.split}>
        <div className={css.video}>
          {file && <Still file={file} i={m.frame} />}
          {(on === "yes" || !file) && <Overlay m={m} empty={!file} />}
        </div>
        <div>
          {file && (
            <Switch name="선 겹치기" options={{ yes: "자 표시", no: "원본만" }} value={on} change={overlay} />
          )}
          <p className={s.note}>
            청록선은 관 끝부터 분홍선 두 개의 중간까지입니다. 주황선은 같은 화면에서 읽은 유리관 굵기입니다.
            가로선 높이는 알아보기 쉽게 표시한 보조선입니다.
          </p>
          <Range name="관 끝" min={0} max={m.left - 1} value={m.tip} onChange={(tip) => edit({ tip })} />
          <Range
            name="은색 영역의 왼쪽"
            min={m.tip + 1}
            max={m.right - 1}
            value={m.left}
            onChange={(left) => edit({ left })}
          />
          <Range
            name="은색 영역의 오른쪽"
            min={m.left + 1}
            max={403}
            value={m.right}
            onChange={(right) => edit({ right })}
          />
          <Range
            name="관 위 경계"
            min={0}
            max={m.bottom - 41}
            value={m.top}
            onChange={(top) => edit({ top })}
          />
          <Range
            name="관 아래 경계"
            min={m.top + 41}
            max={719}
            value={m.bottom}
            onChange={(bottom) => edit({ bottom })}
          />
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                update(frames);
                margin(4);
                overlay("yes");
              }}
            >
              원래 좌표로
            </button>
          </div>
        </div>
      </div>
      <Metrics
        items={[
          ["끝에서 중심까지", current.dx, "px"],
          ["관의 세로 굵기", current.dy, "px"],
          ["관 굵기로 나눈 값", f(current.ratio), "배"],
        ]}
      />
      <Range name="경계 하나의 허용 오차" min={0} max={20} value={err} onChange={margin} unit="px" />
      <Grid
        heads={["프레임", "끝 · 좌 · 우", "세로선 X · 위 · 아래", "거리 비율", "범위"]}
        rows={rows.map((r) => {
          const v = measure(r, err);
          return [
            r.frame,
            [r.tip, r.left, r.right].join(" · "),
            [r.x, r.top, r.bottom].join(" · "),
            f(v.ratio),
            f(v.lo) + "~" + f(v.hi),
          ];
        })}
      />
      <output className={css.result} data-alert={last.lo <= first.hi}>
        <strong>
          {last.lo > first.hi
            ? "마지막 장면에서 더 오른쪽입니다"
            : "오차를 허용하면 두 범위가 겹치거나 순서가 바뀝니다"}
        </strong>
        시작과 끝의 거리 비율 차이는 {f(last.lo - first.hi)}~{f(last.hi - first.lo)}입니다. 모든 경계에 같은
        오차 폭을 적용하되 각 방향은 독립적으로 달라질 수 있습니다.
      </output>
    </div>
  );
}
