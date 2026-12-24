"use client";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import { base, Download } from "../../lab/ui";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { modes, byClock, current, end, start, facing, opticalCenter, type Pose, type Mode } from "./geometry";
import { reel, type Reel } from "./frames";
import type { Rig } from "./viewer";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "../cups/cups.module.css";
import b from "./bowl.module.css";
type Take = Awaited<ReturnType<typeof reel>>;
const captions: Record<Mode, string> = {
  well: "관을 치우고 둥근 안벽을 정면에서 봅니다. 가운데 손잡이의 축은 아래쪽 은빛 방울을 통과합니다.",
  bead: "카메라가 방울의 무게중심을 따라갑니다. 뒤집어서 관측으로 보이지 않던 깊이도 보세요. 화면 밖 두께는 계산 가정입니다.",
  parts:
    "왼쪽 보호창, 그 뒤쪽 얇은 창, 안벽, 뒤창, 검은 고정 고리, 축과 손잡이 순입니다. 분해량을 줄여서 조립하세요.",
  light:
    "앞을 가리는 검은 판 안쪽에 주황색과 청록색 빛을 넣습니다. 거울은 잠시 치웠습니다. 위에서 보면 0.86 mm의 빈틈이 보입니다.",
  bench:
    "삼각형 구멍이 보는 쪽입니다. 오른쪽 끝의 손잡이만 돌립니다. 이 모형은 거울 위치를 보여 줍니다. 여섯 반사상은 ‘거울 속’에서 보세요.",
  rear: "손잡이 끝의 큰 점이 각도 표시입니다. 뒤에서는 보는 방향이 반대입니다. 한 눈금은 5°입니다.",
  mirrors:
    "겉통과 윗판을 걷어냈습니다. 두 거울의 안쪽이 60°를 이룹니다. 바닥의 긴 교선이 방울 아래를 향합니다.",
};
export function Hardware({ p, api }: { p: Pose; api: { current: Rig | null } }) {
  const [status, set] = useState("loading"),
    host = useRef<HTMLDivElement>(null),
    last = useRef(p);
  useEffect(() => {
    last.current = p;
    api.current?.update(p);
  }, [p, api]);
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    const fail = () => {
      if (!signal.aborted) set("error");
    };
    async function open(el: HTMLDivElement) {
      const [module, data] = await Promise.all([
        import("./viewer"),
        fetch(base + "/optics/bowl-view.glb", { signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.arrayBuffer();
        }),
      ]);
      if (signal.aborted) return;
      const rig = await module.init(el, data, signal, fail);
      if (!rig || signal.aborted) {
        rig?.dispose();
        return;
      }
      api.current = rig;
      rig.update(last.current);
      set("ready");
    }
    if (host.current) open(host.current).catch(fail);
    return () => {
      controller.abort();
      api.current?.dispose();
      api.current = null;
    };
  }, [api]);
  return (
    <div className={b.viewport}>
      <div ref={host} />
      <span role="status">
        {status === "ready"
          ? "3D · 끌어서 회전"
          : status === "error"
            ? "3D를 열 수 없습니다. 아래 GLB 파일을 이용하세요."
            : "형상을 불러오는 중"}
      </span>
    </div>
  );
}
const basePose: Pose = {
  mode: "well",
  camera: 0,
  rotate: 0,
  lag: 0,
  i: 42,
  film: false,
  spread: 82,
  windows: false,
  reset: 0,
};
const tabs = { spin: "손잡이 돌리기", roll: "방울이 흔들릴 때" };
const screen = { glass: "거울 속", pair: "거울과 3D", rig: "3D 구조" };
const first = current(start).ms,
  last = current(end).ms;
const fallback = (kind: Reel) => base + "/optics/bowl-" + (kind === "spin" ? "six-0" : "wave-42") + ".webp";

export default function Studio({
  section = "glass",
  initial = "spin",
}: {
  section?: keyof typeof screen;
  initial?: Reel;
}) {
  const [display, setDisplay] = useState(section),
    [kind, change] = useState<Reel>(initial);
  const [p, set] = useState<Pose>({ ...basePose, film: initial === "roll" });
  const [play, go] = useState(false),
    [startOver, again] = useState(0),
    [status, show] = useState("idle");
  const [speed, rate] = useState("20");
  const api = useRef<Rig | null>(null),
    pic = useRef<HTMLCanvasElement>(null),
    ref = useRef<Take | null>(null),
    selected = useRef(p);
  const [loaded, done] = useState(-1),
    [engage, ask] = useState(false);
  const rig = display !== "glass",
    glints = display !== "rig";
  const step = (v: Partial<Pose>) => set((a) => ({ ...a, ...v }));
  const i = p.film ? p.i : p.rotate;
  const min = p.film ? start : -30,
    max = p.film ? end : 30;
  const j = i - min;
  const need = glints && (engage || i !== (p.film ? 42 : 0));
  useEffect(() => {
    selected.current = p;
  }, [p]);
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    ref.current = null;
    done(-1);
    if (need) {
      show("loading");
      reel(kind, base, signal)
        .then((fn) => {
          if (!signal.aborted) {
            ref.current = fn;
            show("ready");
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            show("error");
            go(false);
          }
        });
    } else show("idle");
    return () => controller.abort();
  }, [kind, need, startOver]);
  useEffect(() => {
    if (!need || status !== "ready" || !ref.current) return;
    let ready = true;
    ref
      .current(j)
      .then((img) => {
        const el = pic.current;
        if (!el || !ready) return;
        if (el.width !== img.width || el.height !== img.height) {
          el.width = img.width;
          el.height = img.height;
        }
        const ctx = el.getContext("2d");
        if (!ctx) throw Error();
        ctx.drawImage(img, 0, 0);
        done(j);
      })
      .catch(() => {
        if (ready) {
          show("error");
          go(false);
        }
      });
    return () => {
      ready = false;
    };
  }, [kind, j, need, status]);
  useEffect(() => {
    if (!play || (need && status !== "ready")) return;
    let id = 0,
      t0 = -1;
    const at = kind === "roll" ? current(selected.current.i).ms : selected.current.rotate;
    function update(ms: number) {
      if (t0 < 0) t0 = ms;
      if (kind === "roll") {
        const t = at + (ms - t0) / Number(speed);
        const index = byClock(Math.min(t, last));
        set((a) => (a.i === index ? a : { ...a, i: index }));
        if (t >= last) {
          go(false);
          return;
        }
      } else {
        const pos = at + (ms - t0) / 55;
        const angle = Math.round(Math.min(30, pos));
        set((a) => (a.rotate === angle ? a : { ...a, rotate: angle }));
        if (pos >= 30) {
          go(false);
          return;
        }
      }
      id = requestAnimationFrame(update);
    }
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [kind, status, play, need, speed]);
  function manual(value: number) {
    go(false);
    ask(true);
    step(p.film ? { i: value } : { rotate: value });
  }
  function toggle() {
    if (play) {
      go(false);
      return;
    }
    if (status === "error") again((v) => v + 1);
    ask(true);
    if (i === max || (!p.film && i === 0) || (p.film && i === 42 && !engage))
      step(p.film ? { i: start } : { rotate: min });
    go(true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - box.left) / box.width;
    manual(Math.min(max, Math.max(min, Math.round(min + f * (max - min)))));
  }
  const ctl = (mode: Mode) =>
    step({
      mode,
      windows: !["well", "bead", "light"].includes(mode),
      camera: facing[mode],
      reset: p.reset + 1,
    });
  const location = opticalCenter(p),
    point = current(p.i);
  const out = p.film ? point.ms + " ms" : i + "°";
  const slots = p.film
    ? ([
        ["진입", 27],
        ["첫 고점", 42],
        ["되돌아옴", 58],
        ["정착", 99],
      ] as const)
    : ([
        ["왼쪽 끝", -30],
        ["가운데", 0],
        ["서로 접근", 20],
        ["오른쪽 끝", 30],
      ] as const);
  return (
    <div className={s.lab} data-bowl="studio">
      <div className={b.badge}>
        <span>{p.film ? "02 / ROLL · 97 FRAMES" : "01 / ROTATE · 61 VIEWS"}</span>
        <strong>{p.film ? "촬영 윤곽을 넣은 관" : "고정된 관과 회전하는 셀"}</strong>
      </div>
      <Switch
        name="장면"
        value={kind}
        options={tabs}
        change={(k) => {
          if (k === kind) return;
          go(false);
          change(k);
          ask(false);
          set({ ...basePose, film: k === "roll", reset: p.reset + 1 });
        }}
      />
      <div className={b.stage + (display === "pair" ? " " + b.pair : "")}>
        {glints && (
          <div
            className={b.picture + " " + b.click}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              move(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
            }}
          >
            <img
              alt={
                p.film
                  ? "곡면 위 방울이 오른쪽까지 간 순간의 반사"
                  : "원 안에 은빛 방울이 여섯 개 보이는 정면 모습"
              }
              src={fallback(kind)}
              hidden={loaded >= 0}
              draggable={false}
              style={{ display: loaded >= 0 ? "none" : "block" }}
            />
            <canvas
              ref={pic}
              role="img"
              aria-label={"거울 두 장을 지난 방울의 반사 · " + out}
              style={{ visibility: loaded >= 0 ? "visible" : "hidden" }}
            />
            <span>
              {status === "loading"
                ? "반사상을 불러오는 중"
                : status === "error"
                  ? "첫 장면"
                  : loaded < 0
                    ? "좌우로 드래그"
                    : p.film
                      ? "원본 " + (loaded + min) + "번"
                      : loaded + min + "°"}
            </span>
            <span>광선 추적</span>
          </div>
        )}
        {rig && <Hardware p={p} api={api} />}
      </div>
      <div className={b.band}>
        <button onClick={toggle}>{play ? "정지" : i === max ? "다시 재생" : "재생"}</button>
        <input
          type="range"
          min={min}
          max={max}
          step="1"
          value={i}
          aria-label={p.film ? "촬영 영상 번호" : "손잡이 각도"}
          aria-valuetext={out}
          onChange={(e) => manual(Number(e.target.value))}
        />
        <output>{out}</output>
      </div>
      {status === "error" && glints && (
        <div className={u.warn} role="alert">
          반사상을 불러오지 못했습니다. 초기 정지 화면을 보여 줍니다.{" "}
          <button onClick={() => again((n) => n + 1)}>다시 불러오기</button>
        </div>
      )}
      <div className={c.actions}>
        {slots.map(([label, n]) => (
          <button key={n} aria-pressed={i === n} onClick={() => manual(n)}>
            {label}
          </button>
        ))}
      </div>
      <Switch
        name="관찰 방식"
        options={screen}
        value={display}
        change={(v) => {
          go(false);
          setDisplay(v);
          if (v !== "rig") step({ lag: 0 });
        }}
      />
      {p.film ? (
        <>
          <Switch
            name="재생 속도"
            value={speed}
            options={{ "1": "실제 시간", "20": "20배 느리게", "80": "80배 느리게" }}
            change={(v) => {
              go(false);
              rate(v);
            }}
          />
          <p className={s.note}>
            촬영 시작 뒤 {first}~{last} ms입니다. 원본에 없는 시각에는 직전 형상을 유지합니다. 실제 속도에서는
            화면 주사율에 따라 중간 프레임을 건너뜁니다.
          </p>
        </>
      ) : (
        <p className={s.note}>
          거울은 움직이지 않습니다. 손잡이를 천천히 돌려도 금속은 중력 방향으로 바로 내려온다고 가정했습니다.
          {rig ? " 앞에서 보아 시계 방향이 양수입니다." : ""}
        </p>
      )}
      {rig && (
        <>
          <div className={b.badge}>
            <span>81 PARTS · 1 DROP</span>
            <strong>{modes[p.mode]}</strong>
          </div>
          <Switch name="볼 부품" options={modes} value={p.mode} change={ctl} />
          <div className={c.actions}>
            {["정면", "사선", "옆", "위", "뒤"].map((label, k) => (
              <button key={k} onClick={() => step({ camera: k, reset: p.reset + 1 })}>
                {label}
              </button>
            ))}
            <button onClick={() => api.current?.zoom(1.48)}>확대</button>
            <button onClick={() => api.current?.zoom(1 / 1.48)}>축소</button>
            {p.mode !== "bead" && (
              <button aria-pressed={p.windows} onClick={() => step({ windows: !p.windows })}>
                앞창
              </button>
            )}
          </div>
          {p.mode === "parts" && (
            <Range
              name="부품 벌리기"
              min={0}
              max={100}
              value={p.spread}
              unit="%"
              onChange={(v) => step({ spread: v })}
            />
          )}
          {!p.film && display === "rig" && (
            <Range
              name="방울이 벽을 따라가는 한도"
              min={0}
              max={30}
              step={0.1}
              unit="°"
              value={p.lag}
              onChange={(lag) => step({ lag })}
            />
          )}
          <p className={u.soft}>
            {captions[p.mode]}
            {p.lag > 0 && !p.film
              ? " 각도를 처음부터 한쪽으로만 바꿨다고 가정합니다. 설정값까지 벽과 같이 돕니다."
              : ""}
          </p>
        </>
      )}
      <Metrics
        items={[
          [p.film ? "촬영 번호" : "손잡이", String(i), p.film ? "번" : "°"],
          ["무게중심 가로", f(location.x, 3), "mm"],
          ["꼭짓점 위", f(location.z, 3), "mm"],
        ]}
      />
      {rig && (
        <div className="actions">
          <a className="btn" href={base + "/optics/bowl-view.glb"} download>
            81개 부품과 방울 GLB
          </a>
          <Download file="metal-bowl-view.step">구조 STEP</Download>
          <Download file="metal-bowl-parts.csv">부품표 CSV</Download>
        </div>
      )}
    </div>
  );
}
