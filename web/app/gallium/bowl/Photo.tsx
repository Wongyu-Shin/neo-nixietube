"use client";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import { base } from "../../lab/ui";
import { Range, Metrics } from "../../study/Controls";
import { f, Switch } from "../tilt/Chart";
import { invert, detect, centersCsv, type Point } from "./centres";
import { align, findControls } from "./rectify";
import tags from "./anchor.json";
import charts from "./charts.json";
function localSolve(pts: Point[], theta: number, groups: Point[][], reason: string) {
  if (pts.length !== 6) return {};
  if (!groups.length) return { issue: reason };
  try {
    return { data: align(pts, groups, theta) };
  } catch (e) {
    return { issue: warn(e) };
  }
}
import b from "./bowl.module.css";
import c from "../peel/peel.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
const samples = {
  cross: "T7 · 17.4°",
  free: "T5 · 바로 움직임",
  stay: "T8 · 붙음",
  apex: "가운데에서 촬영",
  wide: "벌어진 판",
  bent: "휜 판",
  offset: "잘못 놓인 표적",
};
type Name = keyof typeof samples;
const tips: Record<Name, string> = {
  cross: "조립과 표적을 모두 맞췄습니다. 아래 십자 표적까지 검은 이음매에서 떨어져 있습니다.",
  free: "실제 크기의 금속이면 이웃한 상이 겹칠 위치입니다. 작은 선 두 개는 아직 떨어져 있습니다.",
  stay: "손잡이만 돌고 방울의 중심이 처음 위치에 남은 경우입니다. 짧은 간격과 긴 간격이 같습니다.",
  apex: "카메라를 가운데로 옮겨 아래쪽 십자를 가렸습니다. 색 차이 기준을 40으로 바꾸면 가운데가 끊길 수 있습니다.",
  wide: "판 사이 각도가 62°입니다. 여섯 점이 모두 보여도 하나의 각도로 설명되지 않을 수 있습니다.",
  bent: "오른쪽 판의 가운데가 0.12 mm 안쪽으로 휘었습니다. 1픽셀 범위 검사에 들어와도 각 점 자체는 크게 움직일 수 있습니다.",
  offset:
    "T7 표적 전체를 오른쪽으로 0.20 mm 옮겼습니다. 여섯 점은 서로 일관적이지만 읽은 각도가 표기값과 다릅니다.",
};
const warn = (e: unknown) => (e instanceof Error ? e.message : "파일과 배치를 확인하세요.");
type Plane = { pixels: ImageData; illustration?: Name };
const choose = (a: string) => charts.cases.find((x) => x.case === a);
function result(pts: Point[], theta: number, e: number) {
  if (pts.length !== 6) return {};
  try {
    return { value: invert(pts, theta, e) };
  } catch (err) {
    return { failure: warn(err) };
  }
}
export function Read() {
  const [generation, refresh] = useState(0);
  const [sample, pick] = useState<Name>("cross"),
    [plane, set] = useState<Plane>();
  const [points, put] = useState<Point[]>([]),
    [why, reason] = useState(""),
    [cut, setCut] = useState(24),
    [error, bound] = useState(1),
    [theta, turn] = useState(30);
  const [mode, show] = useState(true),
    [overlay, mark] = useState(false),
    [busy, loading] = useState(true);
  const [groups, keep] = useState<Point[][]>([]),
    [markerError, flag] = useState("");
  const [manual, byHand] = useState(false);
  const [input, file] = useState<File | null>(null);
  const [focus, cursor] = useState<Point>({ x: 320, y: 280 });
  const ref = useRef<HTMLCanvasElement>(null);
  const source = plane?.illustration && choose(plane.illustration);
  const { value: v, failure } = result(points, theta, error);
  const { data: cal, issue } = localSolve(points, theta, groups, markerError);
  const delta =
    source && points.length === 6
      ? Math.max(
          ...points.map(({ x, y }) => Math.min(...source.ideal.map(([u, v]) => Math.hypot(x - u, y - v)))),
        )
      : null;
  const scan = (pixels: ImageData, n: number) => {
    byHand(false);
    try {
      keep(findControls(pixels, n));
      flag("");
    } catch (e) {
      keep([]);
      flag(warn(e));
    }
    try {
      put(detect(pixels, n));
      reason("");
    } catch (e) {
      put([]);
      reason(warn(e));
    }
  };
  useEffect(() => {
    let alive = true;
    const url = input ? URL.createObjectURL(input) : base + "/optics/bowl-chart-" + sample + ".webp";
    loading(true);
    put([]);
    keep([]);
    reason("");
    mark(false);
    show(true);
    set(undefined);
    setCut(24);
    const img = new Image();
    img.src = url;
    img
      .decode()
      .then(() => {
        if (!alive) return;
        const ratio = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
        const sheet = document.createElement("canvas");
        sheet.width = Math.round(img.naturalWidth * ratio);
        sheet.height = Math.round(img.naturalHeight * ratio);
        if (Math.min(sheet.width, sheet.height) < 48) throw Error();
        const ctx = sheet.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw Error();
        ctx.drawImage(img, 0, 0, sheet.width, sheet.height);
        const pixels = ctx.getImageData(0, 0, sheet.width, sheet.height);
        set({ pixels, illustration: input ? undefined : sample });
        cursor({ x: sheet.width / 2, y: sheet.height / 2 });
        scan(pixels, 24);
        loading(false);
      })
      .catch(() => {
        if (alive) {
          reason("사진을 열 수 없습니다. 일반 PNG, JPEG 또는 WebP 사진을 선택하세요.");
          loading(false);
        }
      });
    return () => {
      alive = false;
      if (input) URL.revokeObjectURL(url);
    };
  }, [input, sample, generation]);
  useEffect(() => {
    const el = ref.current,
      ctx = el?.getContext("2d");
    if (!ctx || !el || !plane) return;
    const { pixels: p } = plane;
    el.width = p.width;
    el.height = p.height;
    ctx.putImageData(p, 0, 0);
    const w = Math.max(1, p.width / 590);
    function circle(x: number, y: number, c: string, r = 10) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.arc(x, y, w * r, 0, 2 * Math.PI);
      ctx.lineWidth = 2.7 * w;
      ctx.strokeStyle = "#0f1b2a";
      ctx.stroke();
      ctx.lineWidth = 1.65 * w;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
    if (overlay && source) for (const [x, y] of source.ideal) circle(x, y, "#ffc938", 19);
    if (mode && cal)
      for (const section of cal.estimates) {
        for (const [i, { x, y }] of section.group.entries()) circle(x, y, tags.colors[i], 11);
      }
    if (mode || manual) {
      const list = v?.ordered ?? points;
      if (v)
        for (let i = 0; i < 6; i++) {
          const a = list[i],
            b = list[(i + 1) % 6];
          ctx.lineWidth = 1.6 * w;
          ctx.strokeStyle = i % 2 ? "#d85925" : "#147a71";
          ctx.setLineDash([6 * w, 6 * w]);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      ctx.setLineDash([]);
      for (const q of list) circle(q.x, q.y, "#8affe7", 9);
    }
    if (manual) {
      circle(focus.x, focus.y, "#ef5d2d", 15);
      circle(focus.x, focus.y, "#ef5d2d", 1);
    }
  }, [mode, plane, points, v, source, overlay, focus, manual, cal]);
  function add(point: Point) {
    if (!manual || !plane) return;
    cursor(point);
    reason("");
    if (points.length < 6) put((a) => a.concat(point));
    else {
      const d = points.map((p) => Math.hypot(point.x - p.x, point.y - p.y));
      put(points.map((p, j) => (j === d.indexOf(Math.min(...d)) ? point : p)));
    }
  }
  function push(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    add({
      x: ((e.clientX - box.left) / box.width) * e.currentTarget.width,
      y: ((e.clientY - box.top) / box.height) * e.currentTarget.height,
    });
  }
  function download() {
    const link = document.createElement("a");
    const data = centersCsv(points, theta, error).trimEnd().split("\n");
    if (cal) {
      data[0] +=
        ",red_x,red_y,green_x,green_y,cyan_x,cyan_y,pink_x,pink_y,x_mm,z_mm,phase_deg,radial_mm,rectified_consistent";
      cal.estimates.forEach((row, i) => {
        data[i + 1] +=
          "," +
          [
            ...row.group.flatMap((p) => [p.x, p.y]),
            row.x,
            row.z,
            row.angle,
            row.radial,
            Number(cal.close),
          ].join(",");
      });
    }
    link.href = URL.createObjectURL(new Blob([data.join("\n") + "\n"], { type: "text/csv;charset=utf-8" }));
    link.download = "six-points.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  return (
    <div className={s.lab} data-bowl="photo">
      <div className={s.head}>
        <b>여섯 교점 판독기</b>
        <span>{input ? "내 사진 · 기기 안에서 처리" : "광선 추적 · 인쇄 표적"}</span>
      </div>
      <Switch<string>
        name="표적 예시"
        value={input ? "local" : sample}
        options={samples}
        change={(k) => {
          file(null);
          pick(k as Name);
          turn(30);
          bound(1);
          refresh((i) => i + 1);
        }}
      />
      <div className={b.flex}>
        <label className={u.soft}>
          내가 촬영한 표적
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="내 표적 사진"
            onChange={(e) => {
              const a = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (!a) return;
              if (!["image/png", "image/webp", "image/jpeg"].includes(a.type) || a.size > 24 * 1024 ** 2) {
                reason("PNG, JPEG, WebP 중 24 MB 이하를 선택하세요. 새 사진을 불러오지 못했습니다.");
                put([]);
                keep([]);
                set(undefined);
                return;
              }
              file(a);
            }}
          />
        </label>
      </div>
      {busy && (
        <p role="status" className={u.soft}>
          표적을 읽고 있습니다.
        </p>
      )}
      {plane && (
        <>
          <canvas
            ref={ref}
            className={b.photo}
            aria-label="파란 십자와 선택한 교점"
            role="img"
            tabIndex={manual ? 0 : -1}
            onPointerDown={push}
            onKeyDown={(e) => {
              if (!manual) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                add(focus);
                return;
              }
              const step = e.shiftKey ? 10 : 1;
              const x = +(e.key === "ArrowRight") - +(e.key === "ArrowLeft"),
                y = +(e.key === "ArrowDown") - +(e.key === "ArrowUp");
              if (x || y) {
                e.preventDefault();
                cursor({
                  x: Math.min(plane.pixels.width - 0.5, Math.max(0.5, focus.x + x * step)),
                  y: Math.min(plane.pixels.height - 0.5, Math.max(0.5, focus.y + y * step)),
                });
              }
            }}
          />
          <div className={c.actions}>
            <button onClick={() => scan(plane.pixels, cut)}>자동 판독</button>
            <button
              aria-pressed={manual}
              onClick={() => {
                byHand(true);
                reason("");
                put([]);
                show(true);
              }}
            >
              직접 여섯 점 찍기
            </button>
            {manual && (
              <button onClick={() => put((a) => a.slice(0, -1))} disabled={!points.length}>
                한 점 취소
              </button>
            )}
            <button aria-pressed={mode} onClick={() => show(!mode)} disabled={manual}>
              선택 표시
            </button>
            {source && (
              <button aria-pressed={overlay} onClick={() => mark(!overlay)}>
                이상적인 위치와 비교
              </button>
            )}
            {v && <button onClick={download}>좌표 저장 CSV</button>}
          </div>
          <p className={s.note}>
            {plane.pixels.width} × {plane.pixels.height} px · 교점 {points.length}개.{" "}
            {manual
              ? "사진에서 교점을 하나씩 선택하세요. 여섯 점을 다 고르면 가장 가까운 점을 고칩니다. 방향키로 주황색 커서를 옮기고 Enter로 입력할 수도 있습니다."
              : input
                ? "가장 긴 변이 1,800픽셀을 넘으면 줄여서 읽습니다. 측정 단위는 화면에 표시된 파일의 픽셀입니다."
                : tips[sample]}
          </p>
          {source && overlay && (
            <p className={s.note}>
              노란 원은 결함이나 표적 밀림이 없을 때의 교점입니다.
              {delta !== null
                ? " 선택한 점마다 가장 가까운 기준점까지 재면 가장 큰 차이가 " + f(delta, 2) + " px입니다."
                : ""}
            </p>
          )}
          <Range
            name="색점 검출 기준"
            value={cut}
            min={6}
            max={95}
            onChange={(n) => {
              setCut(n);
              scan(plane.pixels, n);
            }}
          />
          <div className={s.two}>
            <Range
              name="표적의 손잡이 각도"
              value={theta}
              min={0}
              max={30}
              step={0.5}
              unit="°"
              onChange={turn}
            />
            <Range
              name="한 점의 위치 오차 한도"
              value={error}
              min={0}
              max={10}
              step={0.1}
              unit="px"
              onChange={bound}
            />
          </div>
        </>
      )}
      {(why || failure) && (
        <div role="alert" className={u.warn}>
          {failure ?? why}
        </div>
      )}
      {v && (
        <div data-reading="six">
          <div className={b.badge}>
            <span>01 / FOUR REFERENCES</span>
            <strong>네 색으로 위치 보정</strong>
          </div>
          {cal ? (
            <div data-reading="calibrated">
              <Metrics
                items={[
                  ["벽을 따라간 각도", f(cal.medianAngle, 2), "°"],
                  ["여섯 각도의 폭", f(cal.span, 2), "°"],
                  ["가장 큰 반지름 오차", f(cal.offset, 3), "mm"],
                ]}
              />
              <p className={cal.close ? u.read : u.warn}>
                {cal.close
                  ? "정해 둔 세 가지 일관성 기준을 만족합니다."
                  : "여섯 방향의 차이, 중심 반지름 또는 이동 범위가 기준을 벗어납니다. 색점 위치를 확인하세요."}
                {source && theta === source.theta ? " 인쇄용 원래 각도는 " + source.phase + "°입니다." : ""}{" "}
                여섯 방향에서 따로 구한 각도의 중앙값입니다. 교점 오차 슬라이더는 아래 파란색만 쓴 방식에
                적용됩니다.
              </p>
              <details className={c.expand}>
                <summary>방향별 위치와 반지름 검산</summary>
                <div className="gridwrap">
                  <table>
                    <thead>
                      <tr>
                        <th>순서</th>
                        <th>가로 mm</th>
                        <th>높이 mm</th>
                        <th>각도</th>
                        <th>반지름 차 mm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cal.estimates.map((r, i) => (
                        <tr key={i}>
                          <td>{i + 1}</td>
                          <td>{f(r.x, 4)}</td>
                          <td>{f(r.z, 4)}</td>
                          <td>{f(r.angle, 3)}°</td>
                          <td>{f(r.radial, 4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          ) : (
            <p className={u.warn}>{issue} 아래 수치는 파란 교점만 사용합니다.</p>
          )}
          <div className={b.badge}>
            <span>02 / SIX POINTS</span>
            <strong>파란 교점만 사용</strong>
          </div>
          <Metrics
            items={[
              ["따라간 각도 추정", f(v.estimate, 2), "°"],
              ["길이로만 계산", f(v.direct, 2), "°"],
              ["12개 결과의 폭", f(v.spread, 2), "°"],
            ]}
          />
          <div className={v.compatible ? u.read : u.warn} role="status">
            {v.compatible ? (
              <>
                <b>
                  모형에서 가능한 범위의 바깥 경계는 {f(v.low, 2)}~{f(v.high, 2)}°입니다.
                </b>{" "}
                오차 한도 안에 참값이 있을 때 적용하는 조건부 범위입니다. 그 안의 모든 값이 가능한지는 따로
                확인해야 합니다.
              </>
            ) : !v.order ? (
              "입력한 오차에서 점의 순서가 유지된다고 확신할 수 없습니다. 점을 확인하세요."
            ) : (
              "판독을 보류합니다. 각도와 교점 여섯 개가 지정한 오차 안에서 서로 맞지 않습니다."
            )}
          </div>
          <p className={s.note}>
            거리 평균 {f(v.short, 1)} px와 {f(v.long, 1)} px. 위 각도 추정은 범위를 강제로 0~{theta}°로 자르기
            전의 값입니다. 12개 결과의 폭은 서로 다른 삼각형 조합에서 구한 표적 방향의 차이입니다.
          </p>
          <details className={c.expand}>
            <summary>12개 삼각형 조합 검산</summary>
            <div className="gridwrap">
              <table>
                <thead>
                  <tr>
                    <th>시작점</th>
                    <th>다섯째 점</th>
                    <th>면적비</th>
                    <th>부호를 맞춘 방향</th>
                  </tr>
                </thead>
                <tbody>
                  {v.ratios.map((a, i) => (
                    <tr key={i}>
                      <td>{Math.floor(i / 2) + 1}</td>
                      <td>{((Math.floor(i / 2) + 4 + (i % 2)) % 6) + 1}</td>
                      <td>{f(a, 6)}</td>
                      <td>{f(v.samples[i], 4)}°</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
