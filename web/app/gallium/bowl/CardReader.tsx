"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { Range, Metrics } from "../../study/Controls";
import { f, cool } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import c from "../peel/peel.module.css";
import { base, Grid } from "../../lab/ui";
import { measure, label, slots, compare, plane, expected, type Measure } from "./sheet";
import info from "./sheet.json";

type Pic = { url: string; image: ImageData };
type Shot = Measure & { i: number; pic: Pic };
async function decode(url: string): Promise<Pic> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const surface = document.createElement("canvas");
  const scale = Math.min(1, 1850 / Math.max(image.naturalWidth, image.naturalHeight));
  surface.width = Math.round(scale * image.naturalWidth);
  surface.height = Math.round(scale * image.naturalHeight);
  const context = surface.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, surface.width, surface.height);
  return { url, image: context.getImageData(0, 0, surface.width, surface.height) };
}
function Canvas({ pic, row, guide }: { pic: Pic; row?: Shot; guide: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const ctx = node.getContext("2d")!;
    node.width = pic.image.width;
    node.height = pic.image.height;
    ctx.putImageData(pic.image, 0, 0);
    if (!guide || !row) return;
    const project = plane(row.control);
    ctx.lineWidth = Math.max(1, node.width / 540);
    ctx.strokeStyle = cool;
    ctx.beginPath();
    for (const q of row.control) ctx.lineTo(q.x, q.y);
    ctx.closePath();
    ctx.stroke();
    for (const v of [...row.control, row.key]) {
      ctx.beginPath();
      ctx.arc(v.x, v.y, node.width * 0.016, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(1, node.width / 700);
    for (const obj of info.marks) {
      const r = (obj.angle * Math.PI) / 180;
      ctx.beginPath();
      for (let k = 0; k < 96; k++) {
        const a = (2 * Math.PI * k) / 96,
          x = obj.rx * Math.cos(a),
          y = obj.ry * Math.sin(a);
        const q = project(
          obj.x + x * Math.cos(r) + y * Math.sin(r),
          obj.y - x * Math.sin(r) + y * Math.cos(r),
        );
        ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.strokeStyle = "#f4b931";
      ctx.stroke();
    }
    if (row.center) {
      const l = project(...(info.origin as [number, number])),
        r = project(row.center.x, row.center.y);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.strokeStyle = "#fff2a0";
      ctx.stroke();
    }
  }, [pic, row, guide]);
  return (
    <canvas
      className={b.sheet}
      style={{ aspectRatio: "auto" }}
      role="img"
      aria-label="파란 점 다섯 개와 세 타원을 읽은 사진"
      ref={canvas}
    />
  );
}
const percent = (v: number) => f(100 * v, 1) + "%";
const preset = slots.map((n) => base + "/optics/bowl-sheet-" + n + ".webp");
function summarize(pics: Pic[], level: number) {
  const shots: Shot[] = [],
    errors = new Map<number, string>();
  pics.forEach((pic, i) => {
    try {
      const data = measure(pic.image, level);
      if (shots.some((q) => q.slot === data.slot))
        throw Error(label(data.slot) + " 사진이 겹칩니다. 같은 위치는 한 장만 쓰세요.");
      shots.push({ ...data, i, pic });
    } catch (e) {
      errors.set(i, e instanceof Error ? e.message : "표적을 읽지 못했습니다.");
    }
  });
  const ref = shots.find((t) => t.slot === 0);
  const pairs = ([30, 15] as const).map((n) => {
    const right = shots.find((t) => t.slot === n),
      left = shots.find((t) => t.slot === -n);
    if (!right || !left || !ref) return null;
    const a = compare(right, ref),
      b = compare(left, ref),
      mean = (a.test + b.test) / 2;
    const valid = a.valid && b.valid && Math.sign(a.test) === Math.sign(b.test);
    return { n, a, b, mean, valid };
  });
  return { ref, pairs, shots, errors };
}
export default function Sheet() {
  const [files, send] = useState<File[] | null>(null),
    [pictures, populate] = useState<Pic[]>([]),
    [selected, see] = useState(1);
  const [guide, mark] = useState(false),
    [level, change] = useState(40),
    [busy, set] = useState(true),
    [error, alert] = useState("");
  const [open, show] = useState(false),
    [attempt, more] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true;
    const urls = files ? files.map((f) => URL.createObjectURL(f)) : preset;
    populate([]);
    set(true);
    alert("");
    void (async () => {
      const results: Pic[] = [];
      for (const url of urls) {
        const item = await decode(url);
        if (!active) return;
        results.push(item);
      }
      if (active) {
        populate(results);
        set(false);
      }
    })().catch(() => {
      if (active) {
        set(false);
        alert("사진을 읽지 못했습니다. JPEG, PNG 또는 WebP 파일을 확인하세요.");
      }
    });
    return () => {
      active = false;
      if (files) urls.forEach((s) => URL.revokeObjectURL(s));
    };
  }, [files, open, attempt]);
  const { ref, pairs, errors, shots } = useMemo(() => summarize(pictures, level), [pictures, level]);
  const pic = pictures[selected],
    row = shots.find((t) => t.i === selected);
  function start(input: File[] | null) {
    if (
      input &&
      (!input.length ||
        input.length > 5 ||
        input.some((p) => p.size > 32000000 || !["image/webp", "image/jpeg", "image/png"].includes(p.type)))
    ) {
      alert("각각 32 MB 이하인 사진을 한 번에 1~5장 선택하세요.");
      return;
    }
    see(input ? 0 : 1);
    send(input);
    show(true);
    more((n) => n + 1);
    change(40);
    mark(false);
  }
  function download() {
    const rows = [
      "source,sheet,threshold,angle_deg,radius_delta_mm,blue_key_mm,green_visible,right_visible,left_visible,difference,eligible",
    ];
    for (const p of shots) {
      const result = ref && p.slot ? compare(p, ref) : null;
      rows.push(
        [
          files ? "own" : "simulation",
          label(p.slot),
          level,
          p.angles ?? "",
          p.delta ?? "",
          p.corner,
          ...p.fractions,
          result?.test ?? "",
          result ? Number(result.valid) : "",
        ].join(","),
      );
    }
    const link = document.createElement("a");
    link.download = "mirror-paper.csv";
    link.href = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], { type: "text/csv;charset=utf-8" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  }
  return (
    <div className={s.lab} data-bowl="mask">
      <div className={s.head}>
        <b>종이 표적에서 보이는 색의 비율</b>
        <span>{!open ? "24배 표적" : files ? "내 사진" : "광선 추적 예제"}</span>
      </div>
      <div className={c.actions}>
        <button onClick={() => start(null)}>예제 다섯 장 읽기</button>
        {open && (
          <button
            onClick={() => {
              show(false);
              send(null);
              populate([]);
              alert("");
              see(1);
            }}
          >
            사진 비우기
          </button>
        )}
      </div>
      <label className={b.check} style={{ display: "block" }}>
        내 사진 1~5장 선택 · 기기 안에서 계산
        <input
          style={{ display: "block", width: "100%", marginTop: 7 }}
          aria-label="종이 원판 사진 선택"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) start(files);
          }}
        />
      </label>
      {!open && (
        <img
          loading="lazy"
          alt="가림판의 흰 선을 R30에 맞춰 초록 타원이 드러난 종이 시험"
          src={preset[1]}
          style={{ width: "100%", height: "auto", borderRadius: 9 }}
        />
      )}
      {open && busy && <p role="status">표적의 다섯 점을 찾고 있습니다.</p>}
      {error && (
        <p role="alert" className={u.warn}>
          {error}
        </p>
      )}
      {pic && (
        <>
          <div className={c.actions}>
            {pictures.map((p, i) => {
              const tag = shots.find((t) => t.i === i);
              return (
                <button key={p.url} aria-pressed={selected === i} onClick={() => see(i)}>
                  {tag ? label(tag.slot) : i + 1 + "번 확인"}
                </button>
              );
            })}
          </div>
          <Canvas pic={pic} row={row} guide={guide} />
          <label className={b.check}>
            <input type="checkbox" checked={guide} onChange={(e) => mark(e.target.checked)} />
            읽은 영역과 원판 중심 표시
          </label>
          <Range name="종이와 잉크의 색 차이" min={16} max={92} step={2} value={level} onChange={change} />
          {errors.get(selected) && (
            <p role="alert" className={u.warn}>
              {errors.get(selected)}
            </p>
          )}
          {row && (
            <>
              <Metrics
                items={[
                  ["찍힌 위치", label(row.slot)],
                  ["흰 선의 방향", row.angles === null ? "—" : f(row.angles) + "°"],
                  ["반지름 차이", row.delta === null ? "—" : f(row.delta) + " mm"],
                ]}
              />
              <Metrics
                items={[
                  ["초록", percent(row.fractions[0])],
                  ["오른쪽 분홍", percent(row.fractions[1])],
                  ["왼쪽 분홍", percent(row.fractions[2])],
                ]}
              />
              <p className={s.note}>
                기하학적으로 예상한 비율은{" "}
                {row.slot ? expected(row.slot).map(percent).join(" · ") : "세 타원 모두 100%"}입니다. 표적
                왼쪽 위에서 짧게 떨어진 다섯 번째 점이 예상과 {f(row.corner, 2)} mm 정도 차이 납니다.
              </p>
            </>
          )}
          {errors.size > 0 && (
            <p className={u.warn}>
              목록에서 ‘확인’이 붙은 사진 {errors.size}장을 눌러 원인을 확인하세요. 아래 비교에는 읽힌 사진만
              씁니다.
            </p>
          )}
          {ref ? (
            <Grid
              heads={["위치", "오른쪽 점수", "왼쪽 점수", "평균과 판정"]}
              rows={pairs.map((p, i) =>
                p
                  ? [
                      p.n + "°",
                      f(p.a.test, 3),
                      f(p.b.test, 3),
                      f(p.mean, 3) +
                        " · " +
                        (!p.valid ? "다시 촬영" : p.mean > 0 ? "초록 우세" : "분홍 우세"),
                    ]
                  : [(i === 0 ? "30" : "15") + "°", "—", "—", "R·L 모두 필요"],
              )}
            />
          ) : (
            <p className={u.warn}>빈 표적을 먼저 찍은 기준 사진을 포함해 함께 선택하세요.</p>
          )}
          <p className={s.note}>
            양쪽의 부호가 같고 점수 크기가 각각 0.20 이상이며, 원판 반지름 차이 2 mm 이내, 각도 차이 3° 이내,
            반대쪽 분홍의 기준 대비 변화 15% 이내일 때만 판정을 표시합니다.
          </p>
          <div className={c.actions}>
            <button onClick={download} disabled={!shots.length}>
              원판 판독 CSV
            </button>
          </div>
        </>
      )}
    </div>
  );
}
