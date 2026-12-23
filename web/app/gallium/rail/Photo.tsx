"use client";
import { useState, useRef, useEffect, useMemo, type KeyboardEvent } from "react";
import { base, Grid } from "../../lab/ui";
import { Metrics, Range, saveText } from "../../study/Controls";
import { Switch, cool, warm, f } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import ui from "./rail.module.css";
import { between, perspective, pitchBand, measure, invert, type Pt, type Box } from "./caliper";
import data from "./water.json";
const names = ["관 상단 왼쪽", "관 상단 오른쪽", "관 하단", "방울 꼭대기", "방울 왼끝", "방울 오른끝"];
const src = base + "/optics/rail-water-0.webp",
  initial = { width: 1600, height: 1000 };
const sample = data.data.find((p) => p.v === 28 && p.a === 108 && p.p === 2.7)!;
const demo = [
  { x: 206, y: 500 },
  { x: 1394, y: 500 },
  { x: 206, y: 500 + 2000 / 7 },
  { x: 800, y: 500 - (sample.h * 1000) / 7 },
  { x: 800 - (sample.w * 500) / 7, y: 482.5 },
  { x: 800 + (sample.w * 500) / 7, y: 482.5 },
];
const arrows: Record<string, number[]> = {
  ArrowLeft: [-1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowRight: [1, 0],
};
const statuses = { ok: "두 관에 걸침", side: "한쪽만 젖음", fall: "사이로 빠짐", split: "갈라지거나 흐름" };
const csvNames = [
  "source",
  "state",
  "time_s",
  "px_width",
  "px_height",
  "outer_px",
  "gap_px",
  "pitch_mm_low",
  "pitch_mm_high",
  "pitch_clipped",
  "od_px",
  "slope_deg",
  "width_mm",
  "height_mm",
  "reading_error_mm",
  "distance_mm",
  "sum_error_mm",
  "volume_low_uL",
  "volume_high_uL",
  "angle_low_deg",
  "angle_high_deg",
  "edge",
  "valid_points",
  ...names.flatMap((_, i) => ["x" + (i + 1), "y" + (i + 1)]),
];
type Saved = { source: string; state: keyof typeof statuses; result: string; csv: string };
export function Photo() {
  const photo = useRef<HTMLImageElement>(null),
    zoom = useRef<HTMLCanvasElement>(null);
  const [link, set] = useState(src),
    [box, resize] = useState<Box>(initial);
  const [pts, marks] = useState<(Pt | null)[]>(demo),
    [selection, pick] = useState(0);
  const [ready, loaded] = useState(false),
    [err, failed] = useState(false);
  const [distance, change] = useState(200),
    [lens, focus] = useState("ortho"),
    [error, tune] = useState(0.08);
  const [mode, method] = useState("known"),
    [outer, setOuter] = useState("470"),
    [gap, setGap] = useState("70"),
    [pad, spread] = useState(0.02);
  const [records, collect] = useState<Saved[]>([]),
    [status, observe] = useState<keyof typeof statuses>("ok");
  const [seconds, time] = useState("5");
  const active = pts[selection],
    local = link !== src;
  // During static hydration the image may already have fired its load event.
  useEffect(() => {
    const el = photo.current;
    if (el?.complete && el.naturalWidth) {
      resize({ width: el.naturalWidth, height: el.naturalHeight });
      loaded(true);
    } else if (el?.complete && el.currentSrc) failed(true);
  }, [link]);
  useEffect(
    () => () => {
      if (link !== src) URL.revokeObjectURL(link);
    },
    [link],
  );
  useEffect(() => {
    const target = zoom.current,
      im = photo.current,
      ctx = target?.getContext("2d");
    if (!target || !ctx || !im) return;
    ctx.clearRect(0, 0, 210, 210);
    if (ready && active) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, active.x - 17.5, active.y - 17.5, 35, 35, 0, 0, 210, 210);
      ctx.strokeStyle = warm;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [x, y] of Object.values(arrows)) {
        ctx.moveTo(105 + x * 10, 105 + y * 10);
        ctx.lineTo(105 + x * 96, 105 + y * 96);
      }
      ctx.stroke();
    }
  }, [ready, active]);
  const reset = (url: string) => {
    const given = url !== src;
    if (url !== link) {
      loaded(false);
      resize(initial);
      failed(false);
      set(url);
    }
    pick(0);
    marks(given ? Array(6).fill(null) : demo);
    observe("ok");
    focus(given ? "pin" : "ortho");
    method(given ? "unknown" : "known");
    time(given ? "" : "5");
    setOuter(given ? "" : "470");
    setGap(given ? "" : "70");
    spread(0.02);
    tune(0.08);
  };
  function apply(p: Pt, next = false) {
    if (!ready) return;
    const point = { x: between(p.x, 0, box.width), y: between(p.y, 0, box.height) };
    const n = pts.map((v, j) => (j === selection ? point : v));
    marks(n);
    if (next && n.includes(null)) pick(n.findIndex((v) => v === null));
  }
  const shift = (dx: number, dy: number) =>
    apply({ x: (active?.x ?? box.width / 2) + dx, y: (active?.y ?? box.height / 2) + dy });
  function keys(e: KeyboardEvent) {
    if (Object.hasOwn(arrows, e.key)) {
      e.preventDefault();
      const [dx, dy] = arrows[e.key];
      shift(dx * (e.shiftKey ? 10 : 1), dy * (e.shiftKey ? 10 : 1));
    } else if (/^[1-6]$/.test(e.key)) {
      pick(+e.key - 1);
    }
  }
  const points = pts.filter((p): p is Pt => p !== null);
  const d = measure(points);
  const band = mode === "known" && (!outer || !gap) ? undefined : pitchBand(mode, +outer, +gap, pad);
  const dist = lens === "pin" ? distance : Infinity;
  const extra = d ? Math.max(d.w, d.h) * perspective(dist) : 0;
  const delta = error + 0.012 + extra;
  const fit = useMemo(
    () => (!d || !band || status !== "ok" || !ready ? undefined : invert(d.w, d.h, band.low, band.high, delta)),
    [d, band, status, ready, delta],
  );
  const result = fit ? f(fit.low[0]) + "–" + f(fit.high[0]) + " µL" : status !== "ok" ? "모양 기록" : "범위 밖";
  const record = () => {
    const source = local ? "local" : "demo";
    const fields = [
      source,
      status,
      seconds,
      box.width,
      box.height,
      mode === "known" ? outer : "",
      mode === "known" ? gap : "",
      band?.low,
      band?.high,
      band?.edge,
      d?.base,
      d?.slope,
      d?.w,
      d?.h,
      error,
      lens === "pin" ? distance : "ortho",
      delta,
      fit?.low[0],
      fit?.high[0],
      fit?.low[1],
      fit?.high[1],
      fit?.edge,
      points.length,
      ...pts.flatMap((p) => [p?.x, p?.y]),
    ];
    collect((r) => [...r, { source, state: status, result, csv: fields.join(",") }]);
  };
  const valid =
    ready &&
    !err &&
    !!band &&
    (seconds === "" || (+seconds >= 0 && Number.isFinite(+seconds))) &&
    (status !== "ok" || !!d);
  const radius = box.width * 0.012;
  return (
    <>
      <div className={s.lab}>
        <div className={s.head}>
          <b>{local ? "이 기기의 사진" : "연습용 물방울"}</b>
          <span>{ready ? box.width + " × " + box.height : ""}</span>
        </div>
        <label className={s.note}>
          옆에서 찍은 사진 선택 · JPG, PNG, WebP
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                reset(URL.createObjectURL(file));
                e.target.value = "";
              }
            }}
          />
        </label>
        <p className={s.note}>
          사진을 서버로 보내지 않습니다. 사진을 바꾸면 점은 지워지고, 행으로 저장한 수치는 페이지를 떠날 때까지
          남습니다.
        </p>
        <div className="picks">
          <button onClick={() => reset(src)}>연습으로 되돌리기</button>
          <button
            onClick={() => {
              marks(Array(6).fill(null));
              pick(0);
            }}
          >
            여섯 점 지우기
          </button>
        </div>
        <Switch name="물방울 관찰 결과" value={status} change={observe} options={statuses} />
        <p className={s.note}>
          선택한 곳은{" "}
          <b>
            {selection + 1} · {names[selection]}
          </b>
          입니다. 빈 점이 있으면 다음으로 넘어갑니다. 수정할 때는 아래 번호를 고릅니다.
        </p>
        <div
          className={ui.picture}
          role="group"
          tabIndex={0}
          aria-label="사진 위치 입력 · 숫자 1에서 6으로 선택하고 방향키로 이동"
          onKeyDown={keys}
          onClick={(e) => {
            const b = photo.current?.getBoundingClientRect();
            if (b && b.width && b.height)
              apply(
                { x: ((e.clientX - b.left) / b.width) * box.width, y: ((e.clientY - b.top) / b.height) * box.height },
                true,
              );
          }}
        >
          <img
            key={link}
            ref={photo}
            src={link}
            alt={local ? "선택한 관찰 사진" : "외경 2 mm인 튜브 상단에 걸친 물방울의 옆모습"}
            draggable={false}
            onLoad={(e) => {
              loaded(true);
              failed(false);
              resize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight });
            }}
            onError={() => {
              failed(true);
              loaded(false);
            }}
          />
          {ready && (
            <svg viewBox={"0 0 " + box.width + " " + box.height} aria-hidden>
              {[
                [0, 1],
                [4, 5],
              ].map(([i, j]) => {
                const a = pts[i],
                  b = pts[j];
                return a && b ? (
                  <line
                    key={i}
                    x1={a.x}
                    x2={b.x}
                    y1={a.y}
                    y2={b.y}
                    stroke={cool}
                    strokeDasharray="5 5"
                    strokeWidth={box.width * 0.0018}
                  />
                ) : null;
              })}
              {pts.map((pt, i) =>
                pt ? (
                  <g
                    key={i}
                    transform={"translate(" + pt.x + " " + pt.y + ")"}
                    stroke={i === selection ? warm : cool}
                    strokeWidth={radius * 0.15}
                  >
                    <circle r={radius} fill="none" />
                    <circle r={radius * 0.16} fill="white" />
                    <text
                      y={i === 2 ? 3.6 * radius : -radius * 1.7}
                      fill="white"
                      stroke="#11212a"
                      paintOrder="stroke"
                      fontSize={radius * 2.4}
                      fontWeight={650}
                      textAnchor="middle"
                    >
                      {i + 1}
                    </text>
                  </g>
                ) : null,
              )}
            </svg>
          )}
        </div>
        {err && <p role="alert">이 파일을 열 수 없습니다. JPG나 PNG로 저장한 사진을 골라 주세요.</p>}
        <div className="picks" role="group" aria-label="표시할 위치">
          {names.map((n, i) => (
            <button key={n} type="button" aria-pressed={i === selection} onClick={() => pick(i)}>
              {i + 1} {n}
              {pts[i] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <div className={ui.zoom}>
          <canvas width={210} height={210} ref={zoom} role="img" aria-label="선택한 점 주변 35픽셀 확대" />
          <div>
            <div className={s.note}>
              {active ? "X " + f(active.x, 1) + " · Y " + f(active.y, 1) : "사진에 점을 놓으세요."}
            </div>
            <div className="picks">
              {Object.values(arrows).map(([x, y], i) => (
                <button
                  key={i}
                  disabled={!ready || !active}
                  aria-label={["왼쪽", "위쪽", "아래쪽", "오른쪽"][i] + " 한 픽셀"}
                  onClick={() => shift(x, y)}
                >
                  {["←", "↑", "↓", "→"][i]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={s.note}>
          사진에 초점을 둔 뒤 방향키로 한 픽셀, Shift와 함께 열 픽셀씩 옮길 수 있습니다. 숫자 1~6으로 점을 선택합니다.
        </p>
        {d && ready ? (
          <Metrics
            items={[
              ["관의 지름", f(d.base, 1), "px"],
              ["물 가로", f(d.w, 3), "mm"],
              ["관 위 물 높이", f(d.h, 3), "mm"],
            ]}
          />
        ) : (
          ready &&
          status === "ok" && (
            <p className={s.key}>
              {points.length < 6
                ? points.length + " / 6곳 입력"
                : "관이 왼쪽부터 거의 수평으로 보이는지 확인하고 점의 순서를 다시 보세요."}
            </p>
          )
        )}
        {d && ready && (
          <p className={s.note}>
            화면 기울기 {f(d.slope)}°를 보정했습니다. 한 픽셀이 {f(1000 * d.mm, 1)} µm입니다.{" "}
            {d.base < 70
              ? "지름이 70픽셀보다 작아 작은 위치 차이도 크게 반영됩니다. 가까이에서 초점을 맞춘 사진을 권합니다."
              : ""}
          </p>
        )}
      </div>
      <div className={s.lab}>
        <div className={s.head}>
          <b>가능한 부피와 접촉각</b>
          <span>외경 2 mm 기준</span>
        </div>
        <Switch
          name="위에서 본 간격"
          value={mode}
          change={method}
          options={{ unknown: "2.6~2.8 mm 안에서 모름", known: "위에서 길이를 측정함" }}
        />
        {mode === "known" && (
          <>
            <div className={ui.units}>
              <label>
                바깥 폭 합계 px
                <input type="number" min="1" step="any" value={outer} onChange={(e) => setOuter(e.target.value)} />
              </label>
              <label>
                가운데 틈 px
                <input type="number" min="0" step="any" value={gap} onChange={(e) => setGap(e.target.value)} />
              </label>
            </div>
            <Range
              name="중심 간격 오차"
              value={pad}
              onChange={spread}
              min={0}
              max={0.1}
              step={0.005}
              format={(v) => "±" + f(v, 3)}
              unit="mm"
            />
          </>
        )}
        {band ? (
          <p className={s.note}>
            {band.p !== undefined ? "중심 간격 " + f(band.p, 3) + " mm. " : ""}계산에 넣은 구간은 {f(band.low, 3)}~
            {f(band.high, 3)} mm입니다. {band.edge ? "일부가 계산표 밖에 있어 범위를 잘랐습니다." : ""}
          </p>
        ) : (
          <p className={s.key}>
            길이를 확인하세요. 틈이 전체보다 작고, 계산한 중심 간격이 2.6~2.8 mm 구간과 겹쳐야 합니다.
          </p>
        )}
        <Switch
          name="촬영 방식"
          value={lens}
          change={focus}
          options={{ pin: "원근을 고려", ortho: "평행 투영 가정" }}
        />
        {lens === "pin" && (
          <Range
            name="렌즈와 방울 중심 거리"
            value={distance}
            onChange={change}
            min={60}
            max={500}
            step={5}
            unit="mm"
          />
        )}
        <Range
          name="사진에서 읽은 길이의 오차"
          value={error}
          onChange={tune}
          min={0}
          max={0.3}
          step={0.005}
          format={(v) => "±" + f(v, 3)}
          unit="mm"
        />
        <p className={s.note}>
          길이 오차에 계산표 보간 여유 0.012 mm와 원근 여유 {f(extra, 3)} mm를 더했습니다.{" "}
          {d ? "가로와 높이에 각각 ±" + f(delta, 3) + " mm를 허용합니다." : ""}
        </p>
        {fit ? (
          <>
            <Metrics
              items={[
                ["물의 부피", result],
                ["모형의 접촉각", f(fit.low[1], 1) + "–" + f(fit.high[1], 1) + "°"],
              ]}
            />
            <p className={s.note}>
              양 끝은 각 항목별 최솟값과 최댓값입니다. 둘 다 동시에 가능한 조합이라고 보장하지 않습니다.{" "}
              {fit.edge || band?.edge ? (
                <b className={s.key}>계산표 경계까지 닿아 실제 범위는 더 넓을 수 있습니다.</b>
              ) : (
                "입력한 허용 범위와 만나는 작은 사면체 " + fit.parts + "개를 검사했습니다."
              )}
            </p>
          </>
        ) : (
          <p role="status" className={s.note}>
            {status !== "ok"
              ? "이 모양에는 한 방울 모형을 적용하지 않습니다. 관찰 결과만 남길 수 있습니다."
              : !band || !d || !ready
                ? "사진과 간격을 입력한 뒤 계산 결과가 나타납니다."
                : "현재 오차 안에 맞는 모양이 없습니다. 사진의 기울기와 관의 외경을 먼저 확인하세요."}
          </p>
        )}
        <div className={ui.units}>
          <label>
            물을 놓은 뒤 경과 시간 s
            <input type="number" min={0} step="any" value={seconds} onChange={(e) => time(e.target.value)} />
          </label>
        </div>
        <div className="picks">
          <button type="button" disabled={!valid} onClick={record}>
            한 행 기록
          </button>
          <button type="button" disabled={!records.length} onClick={() => collect((v) => v.slice(0, -1))}>
            마지막 행 취소
          </button>
          <button
            type="button"
            disabled={!records.length}
            onClick={() =>
              saveText("rail-water.csv", [csvNames.join(","), ...records.map((r) => r.csv)].join("\n") + "\n")
            }
          >
            측정 기록 CSV
          </button>
        </div>
        {records.length > 0 && (
          <Grid
            heads={["행", "사진", "관찰", "부피"]}
            rows={records.map((r, i) => [i + 1, r.source === "local" ? "기기" : "연습", statuses[r.state], r.result])}
          />
        )}
        <p className={s.note}>
          파일에는 순서와 입력값, 점 좌표가 들어갑니다. 사진과 원래 파일명은 포함되지 않습니다. 새로고침 전에
          저장하세요.
        </p>
      </div>
    </>
  );
}
