"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import { base, Download } from "../../lab/ui";
import { saveText, Metrics, Range, Choice } from "../../study/Controls";
import s from "../../study/study.module.css";
import { analyze, defaultCalibration, readLinear, report, tags, type Frames, type Tag } from "./meter";
import demo from "../footprint.json";

const labels = ["암영상", "56° 빈 유리", "56° 시편", "146° 빈 유리", "146° 시편"];
type Output = ReturnType<typeof analyze>;
const show = (x: number) => Number(x.toFixed(3)).toLocaleString("ko");
const titles: Record<string, string> = {
  "0": "25 nm 미만의 최소 비율",
  "1": "5 nm 이하의 최대 비율",
  "2": "56° 밝기 ÷ 빈 유리",
  "3": "146° 밝기 ÷ 빈 유리",
};
function ImagePlot({ out, mode }: { out: Output; mode: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cell, point] = useState<{ x: number; y: number }>();
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    const img = c.createImageData(out.width, out.height);
    const field = mode;
    for (let k = 0; k < out.pixels.length; k += 4) {
      let v = out.pixels[k + field];
      const a = field > 1 ? Math.min(1, Math.sqrt(Math.max(0, v / 2))) : v;
      const rgb = field > 1 ? [245, 228, 212] : field === 0 ? [255, 142, 84] : [110, 201, 233];
      const ok = out.pixels[k] !== -1;
      img.data[k] = ok ? 14 + (rgb[0] - 14) * a : 227;
      img.data[k + 1] = ok ? 20 + (rgb[1] - 20) * a : 53;
      img.data[k + 2] = ok ? 29 + (rgb[2] - 29) * a : 182;
      img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, [out, mode]);
  const val =
    cell && cell.x < out.width && cell.y < out.height
      ? out.pixels.slice((cell.y * out.width + cell.x) * 4, (cell.y * out.width + cell.x + 1) * 4)
      : null;
  const w = out.width * out.xPitch,
    h = out.height * out.yPitch;
  return (
    <>
      <div className={s.plate}>
        <canvas
          ref={canvas}
          width={out.width}
          height={out.height}
          style={{
            display: "block",
            width: "100%",
            maxWidth: Math.max(1, (650 * w) / h),
            aspectRatio: w + "/" + h,
            height: "auto",
            margin: "auto",
            imageRendering: "pixelated",
          }}
          aria-label={titles[String(mode)]}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            point({
              x: Math.min(
                out.width - 1,
                Math.max(0, Math.floor(((e.clientX - b.left) * out.width) / b.width)),
              ),
              y: Math.min(
                out.height - 1,
                Math.max(0, Math.floor(((e.clientY - b.top) * out.height) / b.height)),
              ),
            });
          }}
        />
      </div>
      <p className={s.quiet}>
        {mode > 1 ? "밝기 비 0–2를 제곱근 눈금으로 표시합니다." : "어두운 곳은 0%, 밝은 곳은 100%입니다."}{" "}
        자홍색은 판정할 수 없습니다. 영상 위에서 위치를 움직여 값을 봅니다.
      </p>
      <p className={s.quiet}>
        {cell && val ? (
          <>
            가로 {cell.x + 1} · 세로 {cell.y + 1} 화소　
            {val[0] < 0 ? "보류" : show(val[mode] * (mode > 1 ? 1 : 100)) + (mode > 1 ? " 배" : "%")}
          </>
        ) : (
          <>
            시야 {show(w / 1000)} × {show(h / 1000)} mm
          </>
        )}
      </p>
    </>
  );
}

export default function Images() {
  const [src, source] = useState<"demo" | "own">("demo");
  const [uploaded, set] = useState<Frames>({});
  const [sample, load] = useState<Frames>({});
  const [error, fail] = useState("");
  const [warn, problem] = useState("");
  const [dual, toggle] = useState(true);
  const [mode, select] = useState("0");
  const [delta, adjust] = useState(2);
  const [x, dx] = useState(defaultCalibration.xPitch.toFixed(5)),
    [y, dy] = useState(defaultCalibration.yPitch.toFixed(5));
  const [ack, accept] = useState(false);
  const [version, reset] = useState(0);
  const versions = useRef<Record<string, number>>({});
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all(
      tags.map(async (key) => {
        const r = await fetch(base + "/lab/metal-" + key + ".pgm", { signal: ctrl.signal });
        if (!r.ok) throw new Error();
        return [key, readLinear(await r.arrayBuffer())] as const;
      }),
    )
      .then((pairs) => {
        if (!ctrl.signal.aborted) load(Object.fromEntries(pairs));
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          problem("합성 자료를 불러오지 못했습니다. 아래 파일을 직접 선택해도 됩니다.");
      });
    return () => ctrl.abort();
  }, []);
  async function receive(key: Tag, file: File | undefined) {
    const rev = (versions.current[key] ?? 0) + 1;
    versions.current[key] = rev;
    set((m) => ({ ...m, [key]: undefined }));
    fail("");
    if (!file) return;
    try {
      if (file.size > 4100000) throw Error("파일이 4.1 MB를 넘습니다.");
      const raster = readLinear(await file.arrayBuffer());
      if (versions.current[key] === rev) set((m) => ({ ...m, [key]: raster }));
    } catch (e) {
      if (versions.current[key] === rev) fail(file.name + " · " + (e as Error).message);
    }
  }
  const own = src === "own",
    frames = own ? uploaded : sample;
  const request = useMemo(() => {
    if (own && !ack) return { note: "분석 조건을 확인해야 시편을 계산할 수 있습니다." };
    if (!own && !sample.dark) return { note: warn || "합성 자료를 읽는 중입니다." };
    try {
      return {
        out: analyze(frames, {
          delta: delta / 100,
          xPitch: own ? Number(x) : defaultCalibration.xPitch,
          yPitch: own ? Number(y) : defaultCalibration.yPitch,
          dual,
        }),
      };
    } catch (e) {
      return { note: (e as Error).message };
    }
  }, [own, ack, sample, warn, frames, delta, x, y, dual]);
  const r = request.out;
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button aria-pressed={!own} onClick={() => source("demo")}>
          합성 시편
        </button>
        <button aria-pressed={own} onClick={() => source("own")}>
          내 PGM 열기
        </button>
        <button
          onClick={() => {
            for (const k of tags) versions.current[k] = (versions.current[k] ?? 0) + 1;
            set({});
            reset((n) => n + 1);
            fail("");
            accept(false);
            source("demo");
            adjust(2);
            toggle(true);
            select("0");
            dx(defaultCalibration.xPitch.toFixed(5));
            dy(defaultCalibration.yPitch.toFixed(5));
          }}
        >
          초기화
        </button>
      </div>
      <div className={s.panes}>
        <Choice
          name="기록 방향 수"
          options={{ one: "56° 한 방향", both: "56° + 146° 두 방향" }}
          value={dual ? "both" : "one"}
          onChange={(v) => {
            toggle(v === "both");
            if (mode === "3") select("2");
          }}
        />
        <Choice
          name="표시 지도"
          options={dual ? titles : Object.fromEntries(Object.entries(titles).slice(0, 3))}
          value={mode}
          onChange={select}
        />
        <Range
          name="밝기 비 허용 오차"
          unit="%p"
          value={delta}
          onChange={adjust}
          min={0.1}
          max={10}
          step={0.1}
        />
      </div>
      {own && (
        <>
          <p>
            교정된 선형 밝기의 PGM P5 파일만 기기 안에서 읽습니다. 같은 해상도와 최댓값을 가진 회색조
            8~16비트가 필요합니다. 화면용 감마 변환, 자동 노출, 압축과 자동 보정이 적용된 사진은 지원하지
            않습니다.
          </p>
          <div className={s.panes} key={version}>
            {tags.map((key, i) => (
              <label style={{ display: dual || i < 3 ? "grid" : "none" }} key={key}>
                {labels[i]}
                {uploaded[key] && <small>읽음</small>}
                <input
                  style={{ gridColumn: "1/-1" }}
                  type="file"
                  accept=".pgm"
                  onChange={(e) => receive(key, e.currentTarget.files?.[0])}
                />
              </label>
            ))}
          </div>
          <p>
            시편에 둔 길이 기준으로 각각 측정한 1화소의 폭과 높이를 µm로 넣습니다. 센서 자체의 화소 크기가
            아닙니다. 초기값은 예제에만 맞습니다.
          </p>
          <div className={s.panes}>
            <label>
              가로 µm/px
              <input type="number" min={0.001} step="any" value={x} onChange={(e) => dx(e.target.value)} />
            </label>
            <label>
              세로 µm/px
              <input type="number" min={0.001} step="any" value={y} onChange={(e) => dy(e.target.value)} />
            </label>
          </div>
          <p>
            <label>
              <input type="checkbox" checked={ack} onChange={(e) => accept(e.target.checked)} /> 같은 건조
              시편과 광학 조건, 일정한 노출과 위치, 선형 응답과 보정 눈금을 확인했습니다.
            </label>
          </p>
          {!!error && (
            <p role="alert" className={s.warn}>
              {error}
            </p>
          )}
        </>
      )}
      {r ? (
        <>
          <ImagePlot out={r} mode={Number(mode)} />
          <Metrics
            items={[
              ["25 nm 미만 · 최소", show(r.low), "mm²"],
              ["5 nm 이하 · 최대", show(r.high), "mm²"],
              ["전체 시야", show(r.area), "mm²"],
              ["보류 화소", r.invalid.toLocaleString("ko")],
            ]}
          />
          <p className={s.quiet}>
            포화 {r.saturated}개 · 기준 신호 부족 {r.weak}개 · 모형 범위 밖 {r.outside}개. 보류 면적은 하한에
            0, 상한에 100%로 포함됩니다.
          </p>
          {!!r.invalid && (
            <p className={s.warn}>
              보류된 곳에 있는 물질과 두 영상의 정렬을 확인하기 전에는 시편을 비교하지 마세요.
            </p>
          )}
          {!own && (
            <p>
              합성 원본의 25 nm 미만은 {demo.true25.toFixed(2)} mm², 5 nm 이하는 {demo.true5.toFixed(2)}{" "}
              mm²입니다. 측정 오차를 작게 가정하면 수치가 좁혀져도 실제 오차를 넘겨짚을 수 있습니다.
            </p>
          )}
          <div className={s.toolbar}>
            <button onClick={() => saveText(own ? "gap-study.csv" : "synthetic-gap.csv", report(r))}>
              판정 요약 CSV
            </button>
          </div>
        </>
      ) : (
        <p className={s.warn} role="status">
          {request.note}
        </p>
      )}
      <details>
        <summary>합성 시험 자료 다섯 장 받기</summary>
        <div className="actions">
          {tags.map((key, i) => (
            <Download key={key} file={"metal-" + key + ".pgm"}>
              {labels[i]}
            </Download>
          ))}
        </div>
      </details>
    </div>
  );
}
