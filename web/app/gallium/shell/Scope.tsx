"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { base, Download } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { reel } from "../bowl/frames";
import { cells, current, states, reference, type CellName, type Lens, type Pose } from "./surface";
import type { Rig, ProbeReading } from "./viewer";
import s from "./shell.module.css";
type Show = "arc" | Lens;
type Slide = Awaited<ReturnType<typeof reel>>;
const views = {
  arc: "광선 추적",
  under: "자유 회전",
  parts: "분해",
  side: "틈 확대",
  field: "압력 지도",
  shape: "변형 ×8",
};
const face: Record<Show, number> = { arc: 0, under: 0, parts: 0, side: 1, field: 2, shape: 1 };
const info: Record<Lens, string> = {
  under: "돌려서 아래쪽을 보세요. 유리 밖의 금빛 원판 두 장은 안쪽 금속과 이어지지 않습니다.",
  parts: "은빛 방울, 유리, 금빛 전극을 벌려 놓았습니다. 분해량을 0으로 줄이면 실제 치수 비율로 겹쳐집니다.",
  side: "방울 아래의 얇은 틈을 보세요. 전하가 늘어날수록 금속이 아래로 더 내려옵니다. 중심은 제자리에 붙잡은 조건입니다.",
  field:
    "방울의 아랫면을 보고 있습니다. 금속 표면을 누르면 그 지점의 압력과 원래 구에서 얼마나 튀어나왔는지를 읽습니다.",
  shape:
    "구의 반지름에서 달라진 부분만 8배 키웠습니다. 표면을 짚어 보세요. 읽은 길이는 실제 배율로 환산합니다.",
};
const elev = (i: number) => f(1.75 * (i - 40), 2) + "°";
const clamp = (i: number) => Math.min(80, Math.max(0, Math.round(i)));
function Orbit({ sheet }: { sheet: boolean }) {
  const [i, step] = useState(52),
    [j, seen] = useState(-1),
    [ready, status] = useState("poster"),
    [load, ask] = useState(0),
    [play, go] = useState(false);
  const can = useRef<HTMLCanvasElement>(null),
    fn = useRef<Slide | null>(null),
    dir = useRef(-1),
    start = useRef({ x: 0, i: 52 });
  const kind = sheet ? "shell-sheet" : "shell-bowl";
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController(),
      signal = controller.signal;
    status("loading");
    reel(kind, base, signal)
      .then((next) => {
        if (!signal.aborted) {
          fn.current = next;
          status("ready");
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          status("error");
          go(false);
        }
      });
    return () => {
      controller.abort();
      fn.current = null;
    };
  }, [kind, load]);
  useEffect(() => {
    if (ready !== "ready" || !fn.current) return;
    let current = true;
    fn.current(i)
      .then((img) => {
        const el = can.current;
        if (!current || !el) return;
        const ctx = el.getContext("2d");
        if (!ctx) throw Error();
        if (el.width !== img.width || el.height !== img.height) {
          el.width = img.width;
          el.height = img.height;
        }
        ctx.drawImage(img, 0, 0);
        seen(i);
      })
      .catch(() => {
        if (current) {
          status("error");
          go(false);
        }
      });
    return () => {
      current = false;
    };
  }, [ready, i]);
  useEffect(() => {
    if (!play || i !== j || ready !== "ready") return;
    const timer = setTimeout(() => {
      if (i === 0) dir.current = 1;
      if (i === 80 && dir.current === 1) {
        go(false);
        dir.current = -1;
        return;
      }
      step(i + dir.current);
    }, 50);
    return () => clearTimeout(timer);
  }, [i, j, play, ready]);
  function move(to: number) {
    go(false);
    ask((a) => (!a || ready === "error" ? a + 1 : a));
    step(clamp(to));
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    move(start.current.i + (100 * (e.clientX - start.current.x)) / e.currentTarget.clientWidth);
  }
  return (
    <>
      <div
        className={s.stage + " " + s.arc}
        onPointerDown={(e) => {
          go(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, i };
        }}
        onPointerMove={drag}
      >
        <img
          src={base + "/optics/" + kind + "-12.webp"}
          alt={sheet ? "금속 방울과 유리판 밑의 원형 전극 두 장" : "오목한 유리와 그 안의 은빛 금속 방울"}
          draggable={false}
          style={{ visibility: j < 0 ? "visible" : "hidden" }}
        />
        <canvas
          ref={can}
          style={{ visibility: j >= 0 ? "visible" : "hidden" }}
          role="img"
          aria-label={"시점 높이 " + elev(j < 0 ? 52 : j)}
        />
        <span className={s.tag}>
          {ready === "loading"
            ? "81개 시점을 읽는 중"
            : ready === "error"
              ? "장면을 읽지 못했습니다"
              : j === -1
                ? "좌우로 끌어서 뒤집기"
                : elev(j) + " · " + (j + 1) + " / 81"}
        </span>
      </div>
      <div className={s.panel}>
        <div className={s.row}>
          <button
            onClick={() => {
              if (!load || ready === "error") ask((a) => a + 1);
              go(!play);
            }}
          >
            {ready === "error" ? "다시 읽기" : play ? "정지" : "시점 순회"}
          </button>
          {["아래에서", "옆에서", "위에서"].map((t, k) => (
            <button key={t} onClick={() => move(k * 40)} aria-pressed={i === 40 * k}>
              {t}
            </button>
          ))}
        </div>
        <Range name="유리를 바라보는 각도" value={i} min={0} max={80} format={elev} onChange={move} />
        <p className={s.tip}>
          실내 빛과 유리 굴절을 계산한 81개 시점입니다.{" "}
          {sheet ? "유리판이 전극과 방울 사이에 있습니다." : "안을 볼 수 있도록 구의 윗부분을 열었습니다."}{" "}
          방울에는 100 pC, 유리 안쪽에는 반대 전하를 놓았습니다. 시점만 움직입니다.
        </p>
      </div>
    </>
  );
}
async function file(path: string, signal: AbortSignal) {
  const r = await fetch(base + path, { signal });
  if (!r.ok) throw Error();
  return r.arrayBuffer();
}
function Detail({ p, step }: { p: Pose; step: (u: Partial<Pose>) => void }) {
  const [v, read] = useState<ProbeReading>(),
    [status, set] = useState("loading"),
    [retry, repeat] = useState(0);
  const rig = useRef<Rig | null>(null),
    host = useRef<HTMLDivElement>(null),
    latest = useRef(p);
  useEffect(() => {
    latest.current = p;
    rig.current?.update(p);
  }, [p]);
  useEffect(() => read(undefined), [p.step, p.cell, p.lens]);
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    function fail() {
      if (!signal.aborted) set("error");
    }
    async function open(el: HTMLDivElement) {
      set("loading");
      const [tool, solid, map] = await Promise.all([
        import("./viewer"),
        file("/optics/shell-" + p.cell + ".glb", signal),
        file("/lab/metal-shell-map.bin", signal),
      ]);
      if (signal.aborted) return;
      const r = await tool.init(el, solid, map, signal, fail, read);
      if (!r || signal.aborted) {
        r?.dispose();
        return;
      }
      rig.current = r;
      r.update(latest.current);
      set("ready");
    }
    if (host.current) open(host.current).catch(fail);
    return () => {
      controller.abort();
      rig.current?.dispose();
      rig.current = null;
    };
  }, [p.cell, retry]);
  const row = current(p),
    point = p.cell === "point",
    items = states(p.cell);
  const marker = v && (p.lens === "field" || p.lens === "shape") ? v : undefined;
  const at = (camera: number) => step({ turn: p.turn + 1, camera });
  const name =
    p.lens === "field" ? "표면을 눌러 측정" : p.lens === "shape" ? "반지름 변화만 8배" : "끌어서 회전";
  return (
    <>
      <div className={s.stage}>
        <div className={s.host} ref={host} />
        <span role="status" className={s.tag}>
          {status === "error"
            ? "3D를 열 수 없습니다. GLB 파일을 이용하세요."
            : status !== "ready"
              ? "표면을 읽는 중"
              : name + " · " + f(row.q, point ? 3 : 0) + " pC"}
        </span>
      </div>
      <div className={s.panel}>
        {p.lens === "field" && (
          <div className={s.legend}>
            <span>0 Pa</span>
            <i />
            <span>{f(row.maxPressure, 1)} Pa</span>
            <span>제곱근 눈금 · 장면별 최대값</span>
          </div>
        )}
        <div className={s.row}>
          {status === "error" && <button onClick={() => repeat((a) => a + 1)}>3D 다시 열기</button>}
          {[
            ["처음 시점", face[p.lens]],
            ["정면", 1],
            ["밑면", 2],
            ["뒤", 3],
          ].map(([t, n]) => (
            <button key={t} onClick={() => at(Number(n))}>
              {t}
            </button>
          ))}
          <button onClick={() => rig.current?.zoom(1.5)}>확대 ＋</button>
          <button onClick={() => rig.current?.zoom(1 / 1.5)}>축소 －</button>
        </div>
        <p className={s.tip}>{info[p.lens]}</p>
        {marker && (
          <div className={s.emph} role="status">
            짚은 곳　{f(marker.p)} Pa · 반지름 변화 {f(marker.h)} µm
            <br />
            방울 중심에서 바닥으로 내린 축까지 {f(marker.radius, 1)} µm · 좌우 {f(marker.x, 1)}, 앞뒤{" "}
            {f(marker.z, 1)} µm
          </div>
        )}
        {p.lens === "parts" && (
          <Range
            name="분해량"
            min={0}
            max={100}
            unit="%"
            value={p.separation}
            onChange={(separation) => step({ separation })}
          />
        )}
        <Range
          name={point ? "아래쪽이 늘어난 길이" : "가정한 방울 전하"}
          min={0}
          max={items.length - 1}
          format={(i) => (point ? f(items[i].stretch, 1) + " µm" : f(items[i].q, 0) + " pC")}
          value={p.step}
          onChange={(i) => step({ step: i })}
        />
        <Metrics
          items={[
            ["남은 틈", f(row.room), "µm"],
            ["아래쪽 변형", f(row.stretch), "µm"],
            ["끝 압력", f(row.polar, 1), "Pa"],
            ["최대 압력", f(row.maxPressure, 1), "Pa"],
          ]}
        />
        <p className={s.emph} data-issue={row.room < 20 ? "yes" : "no"}>
          {point && p.step === 11
            ? "같은 전하에서 약간 더 늘어나면 당기는 힘이 더 빨리 커집니다. 이 모양은 불안정합니다."
            : row.q === 0
              ? "전하가 없으면 이 가정에서 구형을 유지합니다."
              : row.at > 2
                ? "가장 강한 두 곳이 갈라집니다. 중심축에서 좌우로 각각 약 " +
                  f(row.at, 1) +
                  " µm 떨어져 있습니다."
                : "방울의 맨 아래쪽이 가장 강하게 당겨집니다."}{" "}
          {row.room < 20 ? "설계에서 정한 여유 20 µm를 밑돕니다." : ""}
        </p>
        <p className={s.tip}>
          전하가 퍼진 폭 σ는 {f(row.sd)} mm입니다. 3D는 {items.length}개 계산점을 하나씩 보여 줍니다.{" "}
          {point ? "끝에서 전하가 줄어드는 이유는 ‘당겨 붙는 한계’에서 다룹니다." : ""} 다운로드하는 GLB에는{" "}
          {point ? "40.6 µm 늘어난" : "100 pC의"} 형상이, STEP에는 전하가 없는 기준 구가 들어 있습니다.
        </p>
        <div className="actions">
          <a className="btn" href={base + "/optics/shell-" + p.cell + ".glb"} download>
            3D 내려받기 · GLB
          </a>
          <Download file={"metal-shell-" + p.cell + ".step"}>치수 · STEP</Download>
        </div>
      </div>
    </>
  );
}
export default function Scope({ cell = "wide", view = "arc" }: { cell?: CellName; view?: Show }) {
  const [mode, set] = useState<Show>(view),
    [p, pose] = useState<Pose>({
      cell,
      step: reference(cell),
      lens: view === "arc" ? "under" : view,
      turn: 0,
      separation: 82,
      camera: face[view],
    });
  const step = (u: Partial<Pose>) => pose((a) => ({ ...a, ...u }));
  const pick = (c: CellName) => step({ cell: c, step: reference(c), turn: p.turn + 1 });
  return (
    <div className={s.card} data-shell="scope">
      <div className={s.top}>
        <span>01　/　{views[mode]}</span>
        <span>
          {cells[p.cell]} · {mode === "arc" ? "100" : f(current(p).q, 2)} pC
        </span>
      </div>
      <div className={s.panel} style={{ paddingBottom: 0 }}>
        <Switch
          name="보는 방법"
          options={views}
          value={mode}
          change={(v) => {
            set(v);
            if (v === "arc") {
              pick(p.cell === "point" ? "wide" : p.cell === "early" ? "sheet" : p.cell);
            } else step({ lens: v, camera: face[v], turn: p.turn + 1 });
          }}
        />
        {mode === "arc" ? (
          <Switch<"wide" | "sheet">
            name="유리 모양과 두께"
            options={{ wide: cells.wide, sheet: cells.sheet }}
            value={p.cell === "sheet" ? "sheet" : "wide"}
            change={pick}
          />
        ) : (
          <Switch name="유리 모양과 두께" options={cells} value={p.cell} change={pick} />
        )}
      </div>
      {mode === "arc" ? <Orbit key={p.cell} sheet={p.cell === "sheet"} /> : <Detail p={p} step={step} />}
    </div>
  );
}
