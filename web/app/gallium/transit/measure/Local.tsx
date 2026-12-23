"use client";
import { useEffect, useState, useRef } from "react";
import { base } from "../../../lab/ui";
import { Range } from "../../../study/Controls";
import { F } from "../../memory/model";
import s from "../transit.module.css";
import { detect, camera, pixel, locate, type Calibration } from "./pixels";
import { cause, extract, readMotion, storeTable, saveLocal, type Raw } from "./measure";
import { Estimate } from "./Readout";

const init = { ...camera(940, 752), width: 940, height: 752, sec: 0 };
function draw(input: HTMLVideoElement, canvas: HTMLCanvasElement, w: number, h: number) {
  if (input.readyState < 2) throw Error("영상의 첫 장이 열릴 때까지 기다려 주세요.");
  const p = canvas.getContext("2d", { willReadFrequently: true });
  if (!p) throw Error("이 브라우저가 영상 픽셀 읽기를 지원하지 않습니다.");
  p.drawImage(input, 0, 0, w, h);
  const data = p.getImageData(0, 0, w, h).data,
    gray = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4)
    gray[i] = (77 * data[j] + 150 * data[j + 1] + 29 * data[j + 2] + 128) >> 8;
  return gray;
}
function seek(v: HTMLVideoElement, t: number, signal: AbortSignal) {
  return new Promise<void>((res, rej) => {
    if (signal.aborted) {
      rej(Error("분석을 중지했습니다."));
      return;
    }
    const remove = () => {
      clearTimeout(cancel);
      v.removeEventListener("seeked", done);
      v.removeEventListener("error", error);
      signal.removeEventListener("abort", abort);
    };
    const done = () => {
      remove();
      res();
    };
    const error = () => {
      remove();
      rej(Error("영상 위치를 읽지 못했습니다. 일정한 프레임 속도로 저장한 MP4를 확인하세요."));
    };
    const abort = () => {
      remove();
      rej(Error("분석을 중지했습니다."));
    };
    const cancel = window.setTimeout(error, 5000);
    if (!v.seeking && Math.abs(v.currentTime - t) < 0.0001 && v.readyState >= 2) {
      done();
      return;
    }
    v.addEventListener("seeked", done);
    v.addEventListener("error", error);
    signal.addEventListener("abort", abort, { once: true });
    v.currentTime = t;
  });
}

export function Local() {
  const player = useRef<HTMLVideoElement>(null);
  const pending = useRef<AbortController | null>(null);
  const fileUrl = useRef("");
  const [source, setSource] = useState(""),
    [loaded, L] = useState(false),
    [ready, R] = useState(false),
    [data, D] = useState(init);
  const [start, A] = useState(0),
    [end, B] = useState(0),
    [fps, H] = useState(25),
    [at, frame] = useState(0);
  const [text, T] = useState(""),
    [err, E] = useState(""),
    [status, S] = useState(""),
    [busy, pause] = useState(false),
    [done, P] = useState(0);
  const [dot, marker] = useState<Raw | null>(null);
  const [srcKind, kind] = useState("");
  const config = { cx: data.cx, cy: data.cy, pitch: data.pitch, depth: data.depth };
  const { width: w, height: h } = data;
  const repeat = () => {
    if (fileUrl.current) URL.revokeObjectURL(fileUrl.current);
    fileUrl.current = "";
  };
  useEffect(
    () => () => {
      pending.current?.abort();
      repeat();
    },
    [],
  );
  const validRate = Number.isFinite(fps) && fps >= 5 && fps <= 240;
  const last = validRate ? Math.max(0, Math.floor(data.sec * fps - 0.45)) : 0;
  const time = (i: number) => Math.min(data.sec - 0.001, (i + 0.35) / fps);
  function reset() {
    T("");
    E("");
    S("");
    P(0);
    marker(null);
  }
  function changeSource(f: File | null, mode = "") {
    if (!f && !mode) return;
    if (f && f.size > 300000000) {
      E("300 MB 이하의 짧은 영상으로 선택하세요.");
      return;
    }
    reset();
    repeat();
    H(25);
    A(0);
    B(0);
    frame(0);
    D(init);
    L(false);
    R(false);
    kind(mode);
    if (f) {
      fileUrl.current = URL.createObjectURL(f);
      setSource(fileUrl.current);
    } else setSource(base + "/optics/transit-" + mode + ".mp4");
  }
  function load(v: HTMLVideoElement) {
    if (v.videoWidth < 1 || v.videoHeight < 1 || v.duration < 0.2 || !Number.isFinite(v.duration)) {
      E("0.2초 이상이며 길이를 읽을 수 있는 영상이 필요합니다.");
      return;
    }
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const width = Math.round(v.videoWidth * k),
      height = Math.round(v.videoHeight * k);
    D({ ...camera(width, height), width, height, sec: v.duration });
    L(true);
    A(0);
    B(Math.min(399, Math.max(0, Math.floor(v.duration * 25 - 0.45))));
  }
  const step = (i: number) => {
    frame(i);
    marker(null);
    if (player.current && validRate) player.current.currentTime = time(i);
  };
  function change(k: keyof Calibration, v: number) {
    marker(null);
    S("눈금 변경 · 기존 픽셀은 다시 환산합니다. 중심선이나 배율을 바꾸면 검출도 다시 실행하세요.");
    E("");
    D({ ...data, [k]: v });
  }
  function detectAt(v: HTMLVideoElement, can: HTMLCanvasElement, i: number) {
    const edges = detect(w, h, draw(v, can, w, h), config);
    return { ms: (1000 * i) / fps, top: edges.top, bottom: edges.bottom };
  }
  function offscreen() {
    const d = document.createElement("canvas");
    d.width = w;
    d.height = h;
    return d;
  }
  async function run(one = false) {
    const el = player.current;
    const low = one ? at : start,
      high = one ? at : end,
      n = high - low + 1;
    if (!el || busy || !ready) return;
    if (
      !validRate ||
      !Number.isInteger(low) ||
      !Number.isInteger(high) ||
      low < 0 ||
      high > last ||
      (!one && (n < 3 || n > 600))
    ) {
      E("5~240 fps와 3~600장 범위의 처음·마지막 번호를 확인하세요.");
      return;
    }
    const job = new AbortController(),
      can = offscreen();
    pending.current = job;
    pause(true);
    E("");
    S("");
    P(0);
    marker(null);
    if (!one) T("");
    let skipped = 0,
      i = low;
    const out: Raw[] = [];
    try {
      for (; i <= high; i++) {
        await seek(el, time(i), job.signal);
        if (job.signal.aborted) return;
        try {
          const e = detectAt(el, can, i);
          out.push(e);
          marker(e);
        } catch (e) {
          marker(null);
          if (one) throw e;
          skipped++;
        }
        frame(i);
        P((i - low + 1) / n);
      }
      if (one) {
        S("현재 프레임의 위끝과 아래끝을 표시했습니다.");
        return;
      }
      if (!out.length) throw Error("윤곽을 찾은 프레임이 없습니다. 화면과 보정값을 확인하세요.");
      const values = extract(out, config);
      T(storeTable(values.rows, out));
      S(n + "장 중 " + out.length + "장 인식 · " + skipped + "장 제외. 아래 표와 윤곽을 대조하세요.");
    } catch (e) {
      E(i + "번 프레임 · " + cause(e));
    } finally {
      pause(false);
      pending.current = null;
    }
  }
  async function sample(tag: string) {
    if (busy) return;
    E("");
    pause(true);
    const job = new AbortController();
    pending.current = job;
    try {
      const r = await fetch(base + "/optics/transit-" + tag + ".mp4", { signal: job.signal });
      if (!r.ok) throw Error("영화 파일");
      const b = await r.blob();
      if (!job.signal.aborted) changeSource(new File([b], tag + ".mp4", { type: "video/mp4" }), tag);
    } catch {
      E("예제 영상을 열지 못했습니다.");
    } finally {
      pause(false);
      pending.current = null;
    }
  }
  async function readFile(f?: File) {
    if (!f) return;
    E("");
    S("");
    P(0);
    T("");
    if (f.size > 2000000) {
      E("CSV는 2 MB 이내로 잘라 주세요.");
      return;
    }
    try {
      T(await f.text());
      S("입력한 CSV · 픽셀 좌표가 있으면 위의 눈금을 적용합니다.");
    } catch {
      E("CSV를 읽을 수 없습니다.");
    }
  }
  function parse() {
    if (!text.trim()) return;
    try {
      return { ...readMotion(text, config), error: "" };
    } catch (e) {
      return { rows: [], edges: undefined, error: cause(e) };
    }
  }
  const input = parse(),
    read = input?.edges?.find((e) => Math.abs(e.ms - (1000 * at) / fps) < 0.001);
  const e = dot ?? read;
  const local = validRate && e ? locate(e, config) : null;
  const cal = (
    <>
      <div className={s.duo}>
        <Range
          name="영상 중심선 X"
          min={0}
          max={w}
          step={0.5}
          onChange={(v) => change("cx", v)}
          value={config.cx}
          unit="px"
        />
        <Range
          name="용기 중앙 Y"
          min={1}
          max={h}
          step={0.25}
          onChange={(v) => change("cy", v)}
          value={config.cy}
          unit="px"
        />
        <Range
          name="앞면의 1 mm"
          min={5}
          max={Math.max(100, h / 6)}
          step={0.01}
          onChange={(v) => change("pitch", v)}
          value={config.pitch}
          format={(v) => F(v, 2)}
          unit="px"
        />
        <Range
          name="카메라에서 축까지"
          min={50}
          max={2000}
          value={config.depth}
          onChange={(v) => change("depth", v)}
          unit="mm"
        />
      </div>
      <div className={s.actions}>
        <button
          className="btn"
          onClick={() => {
            D({ ...data, ...camera(w, h) });
            marker(null);
          }}
        >
          예제의 눈금으로
        </button>
      </div>
    </>
  );
  return (
    <div className={s.bench}>
      <div className="picks">
        <button disabled={busy} aria-pressed={srcKind === "held"} onClick={() => sample("held")}>
          고정 영상 열기
        </button>
        <button disabled={busy} aria-pressed={srcKind === "free"} onClick={() => sample("free")}>
          자유 영상 열기
        </button>
      </div>
      <label className={s.file}>
        내 영상 선택
        <input
          type="file"
          aria-label="내 영상 선택"
          accept="video/*"
          disabled={busy}
          onChange={(event) => {
            changeSource(event.target.files?.[0] ?? null);
            event.target.value = "";
          }}
        />
      </label>
      {source && (
        <>
          <div className={s.movie}>
            <video
              playsInline
              muted
              preload="auto"
              key={source}
              ref={player}
              src={source}
              aria-label="분석할 원본"
              onLoadedMetadata={(ev) => load(ev.currentTarget)}
              onLoadedData={() => R(true)}
              onError={() => {
                E("영상을 열지 못했습니다. 브라우저가 재생할 수 있는 MP4나 WebM을 선택하세요.");
                R(false);
              }}
            />
            {loaded && (
              <svg viewBox={"0 0 " + w + " " + h} aria-hidden>
                <g
                  strokeWidth={Math.max(1, h * 0.003)}
                  opacity={0.82}
                  stroke="#fff"
                  strokeDasharray={h * 0.013 + " " + h * 0.01}
                >
                  <path d={"M" + data.cx + " 0V" + h} />
                  {[0, 3, 4.5, 6, 7, 9].map((v) => (
                    <path key={v} stroke={v === 4.5 ? "#afffe2" : "white"} d={"M0 " + pixel(v, config) + "h" + w} />
                  ))}
                </g>
                <g stroke="#8fe2da" strokeWidth={h * 0.003}>
                  {[-2.62, 2.62].map((f) => (
                    <path key={f} d={"M" + (data.cx + data.pitch * f) + " 0V" + h} />
                  ))}
                </g>
                <g stroke="#f4d686" strokeWidth={h * 0.004}>
                  {[-1, 1].map((f) => (
                    <path key={f} d={"M0 " + (data.cy + 4.5 * data.pitch * f) + "h" + w * 0.18} />
                  ))}
                </g>
                {e &&
                  [e.top, e.bottom].map((y) => (
                    <path
                      key={y}
                      d={"M" + (data.cx - 1.75 * data.pitch) + " " + y + "h" + data.pitch * 3.5}
                      stroke="#ff9b67"
                      strokeWidth={h * 0.005}
                    />
                  ))}
              </svg>
            )}
          </div>
          {loaded && (
            <>
              <div className={s.eyeline}>
                <span>
                  {w} × {h} px · {F(data.sec, 3)} s
                </span>
                <span>{local ? "윤곽 중간 " + F(local.mid, 3) + " mm" : "눈금 확인"}</span>
              </div>
              <fieldset disabled={busy} className={s.box}>
                <Range
                  name="확인할 프레임"
                  min={0}
                  max={last || 1}
                  value={at}
                  onChange={(v) => {
                    if (validRate) step(v);
                  }}
                  format={(v) => (validRate ? v + " · " + F(v / fps, 3) + " s" : "")}
                />
                <div className={s.actions}>
                  <button className="btn" disabled={!ready} onClick={() => run(true)}>
                    이 장에서 윤곽 찾기
                  </button>
                  <button className="btn" disabled={!validRate} onClick={() => A(at)}>
                    여기서 시작
                  </button>
                  <button className="btn" disabled={!validRate} onClick={() => B(at)}>
                    여기서 끝
                  </button>
                </div>
                <p className={s.caption}>
                  흰 세로선을 방울 중심에 맞춥니다. 왼쪽 짧은 노란 선 두 개는 앞 유리의 실제 9 mm 눈금에, 연두색
                  가로선은 중앙 높이에 맞춥니다. 양옆 청록 선에는 빈 배경이 있어야 합니다. 주황 선은 인식한 두 끝입니다.
                </p>
                {cal}
                <div className={s.num}>
                  <label>
                    초당 영상 수
                    <input
                      aria-label="초당 영상 수"
                      type="number"
                      min={5}
                      max={240}
                      step="any"
                      value={Number.isFinite(fps) ? fps : ""}
                      onChange={(ev) => {
                        const f = ev.target.valueAsNumber;
                        reset();
                        H(f);
                        A(0);
                        B(f >= 5 && f <= 240 ? Math.min(599, Math.max(0, Math.floor(data.sec * f - 0.45))) : 0);
                        frame(0);
                        if (player.current) player.current.currentTime = 0;
                      }}
                    />
                  </label>
                  {[
                    [start, A, "첫 번호"],
                    [end, B, "끝 번호"],
                  ].map(([val, set, name]) => (
                    <label key={String(name)}>
                      {String(name)}
                      <input
                        aria-label={String(name)}
                        type="number"
                        value={Number.isFinite(val) ? Number(val) : ""}
                        min={0}
                        max={last}
                        onChange={(e) => {
                          reset();
                          (set as typeof A)(e.target.valueAsNumber);
                        }}
                      />
                    </label>
                  ))}
                </div>
                <div className={s.actions}>
                  <button className="btn primary" disabled={!ready} onClick={() => run()}>
                    선택 구간 분석
                  </button>
                </div>
              </fieldset>
              {busy && (
                <>
                  <progress aria-label="영상 읽기 진행률" max={1} value={done} />
                  <button className="btn" onClick={() => pending.current?.abort()}>
                    분석 중지
                  </button>
                </>
              )}
            </>
          )}
        </>
      )}
      <h3>좌표를 입력하거나 고치기</h3>
      <p className={s.caption}>
        ms는 밀리초, mid는 용기 안의 mm입니다. top과 bottom을 넣으면 픽셀 단위로 읽고 현재 보정값을 우선 적용합니다.
        영상이 없으면 예제의 940 × 752 눈금부터 시작합니다.
      </p>
      {!loaded && (
        <details>
          <summary>좌표 CSV의 눈금 조절</summary>
          {cal}
        </details>
      )}
      <label className={s.file}>
        좌표 CSV 선택
        <input
          aria-label="좌표 CSV 선택"
          type="file"
          accept=".csv,.tsv,.txt"
          disabled={busy}
          onChange={(ev) => {
            readFile(ev.target.files?.[0]);
            ev.target.value = "";
          }}
        />
      </label>
      <textarea
        aria-label="시간과 윤곽 좌표"
        maxLength={2000000}
        rows={6}
        placeholder={"ms,mid\n0,2.35\n40,2.38\n80,2.42"}
        value={text}
        spellCheck={false}
        disabled={busy}
        onChange={(e) => {
          T(e.target.value);
          marker(null);
          S("");
          E("");
        }}
      />
      <div aria-live="polite" className={s.caption}>
        {status}
      </div>
      {err && (
        <div role="alert" className={s.err}>
          {err}
        </div>
      )}
      {input?.error ? (
        <div role="alert" className={s.err}>
          {input.error}
        </div>
      ) : (
        input && (
          <>
            {input.edges && (
              <div className={s.actions}>
                <button
                  className="btn"
                  onClick={() => saveLocal("metal-transit-coordinates.csv", storeTable(input.rows, input.edges))}
                >
                  윤곽 좌표 CSV 저장
                </button>
              </div>
            )}
            <Estimate
              name="내 자료"
              rows={input.rows}
              fromVideo
              exportable
              caption={"입력한 " + input.rows.length + "장으로 비교"}
            />
          </>
        )
      )}
    </div>
  );
}
