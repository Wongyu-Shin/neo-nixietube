"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import { base, Grid } from "../../lab/ui";
import { Choice, Range, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import c from "./oxide.module.css";
import {
  center,
  normalize,
  analysis,
  nominal,
  regions,
  calibration,
  paint,
  R,
  W,
  H,
  type Quad,
  type Anchor,
  type Plate,
} from "./frame";

const names = ["빈 장면 A", "빈 장면 B", "검사할 장면"];
const modes = {
  target: "면적을 아는 반사판",
  zero: "도착한 방울만",
  faint: "반사판은 같고 광원이 다름",
  resting: "방울이 아직 출발점에 있음",
  local: "내 기기에서 세 장 열기",
};
type Image = { f: ImageData; marks: Anchor[] };
const label = (e: unknown) => (e instanceof Error ? e.message : "이미지 읽기 오류");
const format = (n: number) => n.toFixed(2);
async function decode(blob: Blob) {
  if (!/^image\/(png|jpeg|webp)$/.test(blob.type) || blob.size > 40 * 1024 * 1024)
    throw Error("40 MB 이하 PNG, JPEG, WebP 사진을 선택하세요.");
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 3200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    if (Math.min(canvas.width, canvas.height) < 100) throw Error("사진이 너무 작습니다.");
    const g = canvas.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return g.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}
async function sample(kind: string, signal: AbortSignal) {
  const r = await fetch(base + "/optics/bridge-" + kind + "-3.webp", { signal });
  if (!r.ok) throw Error("기준 장면을 불러올 수 없습니다.");
  const f = await decode(await r.blob());
  return { f, marks: nominal(f.width, f.height) as Anchor[] };
}
function Overlay({
  pair,
  frame,
  cut,
}: {
  pair: ReturnType<typeof center>;
  frame: ReturnType<typeof normalize>;
  cut: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const pixels = paint(pair, cut, frame);
    g.putImageData(new ImageData(pixels, W, H), 0, 0);
    g.setLineDash([6, 4]);
    g.lineWidth = 1;
    regions.forEach(([a, b, y, z], i) => {
      g.strokeStyle = ["#f8b587", "#8ed5e3", "#efd390"][i];
      g.strokeRect((a + 16) * R + 0.5, (6 - z) * R + 0.5, (b - a) * R - 1, (z - y) * R - 1);
    });
  }, [pair, frame, cut]);
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className={c.diagram}
      aria-label="정렬한 사진의 변화 영역. 주황은 출발점, 파랑은 이동 경로, 노랑은 경로 밖, 빨강은 빈 사진끼리도 달라진 곳입니다."
    />
  );
}

export function Optical() {
  const [mode, select] = useState<keyof typeof modes>("target");
  const [images, load] = useState<(Image | null)[]>([null, null, null]);
  const [plate, style] = useState<Plate>("inner");
  const [id, pick] = useState(2),
    [cutoff, set] = useState(24);
  const [error, fail] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const seq = useRef([0, 0, 0]);
  const chosen = images[id];
  const local = mode === "local";
  useEffect(() => {
    if (mode === "local") return;
    const a = new AbortController();
    Promise.all(["blank", "noise", mode].map((k) => sample(k, a.signal)))
      .then((data) => {
        if (!a.signal.aborted) load(data);
      })
      .catch((e) => {
        if (!a.signal.aborted) fail(label(e));
      });
    return () => a.abort();
  }, [mode]);
  useEffect(() => {
    const t = canvas.current;
    if (!t || !chosen) return;
    const { f, marks } = chosen;
    t.width = f.width;
    t.height = f.height;
    const g = t.getContext("2d")!;
    g.putImageData(f, 0, 0);
    const radius = Math.max(7, Math.min(t.width, t.height) * 0.021);
    g.lineWidth = Math.max(1, radius * 0.14);
    g.font = "bold " + radius + "px sans-serif";
    g.fillStyle = g.strokeStyle = "#ff9950";
    marks.forEach(([x, y], i) => {
      g.beginPath();
      g.arc(x, y, radius, 0, 2 * Math.PI);
      g.stroke();
      g.fillText(String(i + 1), x + 1.2 * radius, y + 1.2 * radius);
    });
  }, [chosen]);
  function replace(i: number, image: Image) {
    load((old) => old.map((p, n) => (n === i ? image : p)));
  }
  const result = useMemo(() => {
    if (images.some((a) => !a || a.marks.length !== 4)) return null;
    try {
      const [a, b, d] = images.map((item) => normalize(item!.f, item!.marks as Quad, plate));
      return { pair: center(a, b, d), d };
    } catch (e) {
      return { error: label(e) };
    }
  }, [images, plate]);
  const pair = result?.pair;
  const report = pair && analysis(pair, cutoff);
  const data = report?.output;
  const demo = mode === "target";
  const updateMode = (v: string) => {
    if (v === mode) return;
    seq.current = seq.current.map((n) => n + 1);
    fail("");
    load([null, null, null]);
    pick(v === "local" ? 0 : 2);
    style("inner");
    select(v as keyof typeof modes);
  };
  const save = () => {
    if (!report || !pair) return;
    const all = [
      [
        "scene",
        "region",
        "region_mm2",
        "change_mm2",
        "control_mm2",
        "fraction",
        "strict_mm2",
        "loose_mm2",
        "threshold",
        "margin",
        "noise_q999",
        "background_median",
        "min_pixel_mm",
        "clipped",
        "warnings",
        "registration",
        "marks_A_B_C",
      ],
      ...report.output.map((r) => [
        mode,
        r.name,
        r.area,
        r.hit,
        r.control,
        r.fraction,
        r.low,
        r.high,
        report.cutoff,
        report.margin,
        pair.reference,
        pair.offset,
        pair.minimum,
        pair.clipped,
        report.warnings.map((v) => v.replaceAll(",", " ")).join(" | "),
        plate,
        images.map((p) => p?.marks.flat().join(" ")).join(" | "),
      ]),
    ];
    saveText("optical-area.csv", all.map((x) => x.join(",")).join("\r\n") + "\r\n");
  };
  return (
    <div className={s.plot}>
      <h3>촬영한 세 장에서 자국의 겉보기 넓이 재기</h3>
      <Choice name="비교할 자료" value={mode} options={modes} onChange={updateMode} />
      {local && (
        <>
          <p>
            사진은 이 탭의 메모리에서 처리합니다. 같은 조명에서 빈 장면 두 장을 따로 찍고, 방울이 오른쪽 끝에
            도착했을 때 세 번째 사진을 찍습니다. 정면에서 경로가 가로가 되도록 맞춥니다.
          </p>
          <Choice
            name="네 십자의 가로와 세로 간격"
            value={plate}
            options={{ inner: "30 × 20 mm · 예시와 같은 기준", outer: "40 × 30 mm · 인쇄 도안 A" }}
            onChange={(v) => {
              style(v as Plate);
              load((old) => old.map((p) => p && { ...p, marks: [] }));
            }}
          />
          <div className={c.upload}>
            {names.map((n, i) => (
              <label key={n}>
                {n} · {images[i] ? images[i]!.marks.length + "/4" : "열기"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const file = e.currentTarget.files?.[0];
                    if (!file) return;
                    const ticket = ++seq.current[i];
                    fail("");
                    pick(i);
                    load((old) => old.map((x, n) => (n === i ? null : x)));
                    try {
                      const f = await decode(file);
                      if (ticket === seq.current[i]) replace(i, { f, marks: [] });
                    } catch (err) {
                      if (ticket === seq.current[i]) fail(label(err));
                    }
                  }}
                />
              </label>
            ))}
          </div>
          <p>
            아래에서 사진을 한 장씩 선택하고 십자 중심을 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 순으로
            누릅니다. 네 점을 모두 찍으면 그 사진의 정렬을 고정합니다. 긴 변이 3,200픽셀을 넘으면 축소합니다.
          </p>
        </>
      )}
      <div className={c.switches}>
        {names.map((n, i) => (
          <button
            type="button"
            key={n}
            disabled={!images[i]}
            className={s.chip}
            aria-pressed={id === i}
            onClick={() => pick(i)}
          >
            {n}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className={s.warn}>
          {error}
        </p>
      )}
      {!chosen ? (
        <p>{local ? "이 칸에 쓸 사진을 선택하세요." : "광학 장면을 읽고 있습니다."}</p>
      ) : (
        <>
          <canvas
            ref={canvas}
            aria-label={names[id] + "의 기준점"}
            className={local ? c.input : c.diagram}
            onClick={(e) => {
              if (!local || chosen.marks.length === 4) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const a = ((e.clientX - rect.left) / rect.width) * chosen.f.width,
                b = ((e.clientY - rect.top) / rect.height) * chosen.f.height;
              replace(id, { ...chosen, marks: [...chosen.marks, [a, b]] });
            }}
          />
          {local && (
            <div className={c.switches}>
              <button
                className={s.chip}
                disabled={!chosen.marks.length}
                onClick={() => replace(id, { ...chosen, marks: chosen.marks.slice(0, -1) })}
              >
                마지막 점 취소
              </button>
              <button className={s.chip} onClick={() => replace(id, { ...chosen, marks: [] })}>
                이 사진 다시 맞추기
              </button>
              {id !== 0 &&
                images[0]?.marks.length === 4 &&
                images[0].f.width === chosen.f.width &&
                images[0].f.height === chosen.f.height && (
                  <button
                    className={s.chip}
                    onClick={() => replace(id, { ...chosen, marks: images[0]!.marks })}
                  >
                    고정 카메라 · A와 같은 점 사용
                  </button>
                )}
            </div>
          )}
          {local && (
            <details>
              <summary>숫자로 점 입력 · 왼쪽 위가 0, 0</summary>
              <p>
                {chosen.f.width} × {chosen.f.height} 픽셀
              </p>
              {[0, 1, 2, 3].map((i) => (
                <form
                  className={c.xy}
                  key={id + "-" + i + "-" + chosen.marks[i]?.join("/")}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const values = new FormData(e.currentTarget);
                    const next = [...chosen.marks];
                    next[i] = [Number(values.get("x")), Number(values.get("y"))];
                    replace(id, { ...chosen, marks: next });
                  }}
                >
                  <span>{i + 1}</span>
                  {["x", "y"].map((k, j) => (
                    <input
                      key={k}
                      type="number"
                      step="any"
                      name={k}
                      required
                      min={0}
                      max={j ? chosen.f.height : chosen.f.width}
                      aria-label={String(i + 1) + "번 " + k}
                      placeholder={k}
                      defaultValue={chosen.marks[i]?.[j]}
                    />
                  ))}
                  <button type="submit" disabled={i > chosen.marks.length} className={s.chip}>
                    적용
                  </button>
                </form>
              ))}
            </details>
          )}
        </>
      )}
      {result?.error && <p role="alert">{result.error}</p>}
      {report && data && pair && result?.d && (
        <>
          <Range name="최소로 구분할 색 차이" min={1} max={100} value={cutoff} onChange={set} unit="/ 255" />
          <Overlay pair={pair} frame={result.d} cut={report.cutoff} />
          <p className={s.quiet}>
            주황은 첫 자리, 하늘색은 경로, 노랑은 위쪽 비교 띠에서 변한 부분입니다. 빨강은 빈 A와 B 사이에서도
            변한 부분입니다. 오른쪽 끝 방울은 계산에서 빠집니다.
          </p>
          <Grid
            heads={["측정 구역", "변화 mm²", "빈 장면끼리 mm²", "기준을 바꾼 범위 mm²"]}
            rows={data.map((m) => [
              m.name,
              format(m.hit),
              format(m.control),
              format(m.low) + " ~ " + format(m.high),
            ])}
          />
          {report.warnings.map((w) => (
            <p className={s.warn} key={w}>
              {w}
            </p>
          ))}
          {demo && (
            <p>
              교정용 금속의 실제 도형 넓이는 처음 {format(calibration.start)} mm²와 경로{" "}
              {format(calibration.path)} mm²입니다. 지금의 겉보기 넓이는 각각{" "}
              {format(data[0].hit - calibration.start)}, {format(data[1].hit - calibration.path)} mm² 더 크게
              집계됩니다. 음수는 작게 읽었다는 뜻입니다.
            </p>
          )}
          {mode === "resting" && (
            <p className={s.warn}>
              이 장면은 방울이 아직 떠나지 않았습니다. 프로그램은 방울 자체도 흔적으로 셉니다. 도착점을
              영상으로 확인해야 하는 이유입니다.
            </p>
          )}
          {mode === "faint" && (
            <p className={s.warn}>반사판은 그대로 두고 넓은 조명만 껐습니다. 배경까지 변하므로 이 수치는 폐기합니다.</p>
          )}
          <p className={s.quiet}>
            빈 장면 차이의 99.9백분위가 {format(pair.reference)}입니다. 실제 기준은 {report.cutoff}, 기준 변화
            폭은 ±{report.margin}입니다. 기준점으로 잰 가장 낮은 해상도는 {format(pair.minimum)} px/mm입니다.
          </p>
          <button className="btn" onClick={save}>
            세 구역 결과와 기준점 CSV
          </button>
        </>
      )}
    </div>
  );
}
