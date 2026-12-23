"use client";
import { useRef, useState, useEffect } from "react";
import { Download, base } from "../../lab/ui";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { type Pose, modes, time, travel } from "./geometry";
import type { Rig } from "./viewer";
import pack from "./pack.json";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";
const initial: Pose = { pos: 0, mode: "joint", cut: false, angle: 0, indicate: true, reset: 0 };
const descriptions = {
  joint:
    "가운데 10 mm가 열려 있습니다. 금속을 위에, 유리판을 아래에 붙입니다. 두 관 입구가 동시에 보이게 처음 몇 mm를 옮겨 보세요.",
  follow: "방울을 가운데 둔 채 위쪽 관을 통과합니다. 주황색 측정 전극과 옆으로 이어진 선을 확인하세요.",
  glass: "유리판이 아래로 움직입니다. 최종 위치에서 푸른 전극과 유리판 가장자리 사이에는 1.10 mm가 남습니다.",
  pair: "위쪽 주황은 방울 쪽, 아래쪽 파랑은 유리 쪽 감지관입니다. 은회색 관은 양쪽 입구의 전기장을 막습니다.",
  open: "상부 한 조를 가로로 분리했습니다. 왼쪽부터 금속 외피와 선, 흰 지지링과 양끝 관, 전극, 실리카 막대입니다.",
  rig: "왼쪽 벨트가 올라가면 위쪽 팔이 따라갑니다. 오른쪽 벨트는 같은 만큼 내려가 아래쪽 팔을 당깁니다.",
  drive:
    "상단 팔은 벨트의 왼쪽에 물립니다. 밝은 눈금은 움직임을 보여 주는 표시입니다. 풀리와 벨트의 이빨은 접선으로 단순화했습니다.",
};
export default function Gallery() {
  const [p, set] = useState(initial),
    [play, run] = useState(0),
    [status, show] = useState("loading");
  const ref = useRef<HTMLDivElement>(null),
    world = useRef<Rig | null>(null),
    last = useRef(initial);
  useEffect(() => {
    last.current = p;
    world.current?.update(p);
  }, [p]);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const ctl = new AbortController(),
      signal = ctl.signal;
    const fail = () => {
      if (!signal.aborted) show("error");
    };
    async function open(el: HTMLDivElement) {
      const [rig, files] = await Promise.all([
        import("./viewer"),
        Promise.all(
          ["cell", "cuts"].map(async (k) => {
            const r = await fetch(base + "/optics/cups-" + k + ".glb", { signal });
            if (!r.ok) throw Error();
            return r.arrayBuffer();
          }),
        ),
      ]);
      if (signal.aborted) return;
      const view = await rig.init(el, files, signal, fail);
      if (!view || signal.aborted) {
        view?.dispose();
        return;
      }
      world.current = view;
      view.update(last.current);
      show("ready");
    }
    open(host).catch(fail);
    return () => {
      ctl.abort();
      world.current?.dispose();
      world.current = null;
    };
  }, []);
  useEffect(() => {
    if (play === 0) return;
    const at = time(last.current.pos);
    let id = 0,
      start = -1;
    const frame = (ms: number) => {
      if (start < 0) start = ms;
      const q = at + (play * (ms - start)) / 4000;
      if ((q >= 1 && play > 0) || (q <= 0 && play < 0)) {
        run(0);
        set((v) => ({ ...v, pos: q >= 1 ? 49 : 0 }));
        return;
      }
      set((v) => ({ ...v, pos: travel(q) }));
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [play]);
  const change = (patch: Partial<Pose>) => set((v) => ({ ...v, ...patch }));
  const place = (pos: number) => {
    run(0);
    change({ pos });
  };
  const jump = (direction: number) => {
    if (play) {
      run(0);
      return;
    }
    if (direction === 1 && p.pos === 49) change({ pos: 0 });
    if (direction === -1 && p.pos === 0) change({ pos: 49 });
    run(direction);
  };
  const angle = (a: number) => change({ angle: a, reset: p.reset + 1 });
  const t = time(p.pos);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 시편을 옮기는 장치</b>
        <span>끌어서 회전 · 66개 부품</span>
      </div>
      <Switch
        name="볼 부분"
        value={p.mode}
        options={modes}
        change={(mode) => {
          run(0);
          change({
            mode,
            cut: ["follow", "glass", "pair", "open"].includes(mode),
            pos:
              mode === "joint"
                ? 0
                : mode === "follow" || mode === "glass"
                  ? 25.5
                  : mode === "open"
                    ? 49
                    : p.pos,
            angle: ["rig", "drive", "open"].includes(mode) ? 1 : 0,
            reset: p.reset + 1,
          });
        }}
      />
      <div className={c.stage} ref={ref} />
      {status !== "ready" && (
        <p className={s.note} role="status">
          {status === "error"
            ? "3D를 표시할 수 없습니다. 아래 GLB 또는 STEP 파일을 이용하세요."
            : "유리와 방울을 불러오고 있습니다."}
        </p>
      )}
      <div className={c.actions}>
        {["정면", "대각선", "옆", "위", "뒤"].map((label, i) => (
          <button key={label} onClick={() => angle(i)}>
            {label}
          </button>
        ))}
        <button onClick={() => world.current?.zoom(1.55)}>확대</button>
        <button onClick={() => world.current?.zoom(1 / 1.55)}>축소</button>
        <button aria-pressed={p.cut} onClick={() => change({ cut: !p.cut })}>
          앞쪽 절단
        </button>
        {(p.mode === "rig" || p.mode === "drive") && (
          <button aria-pressed={p.indicate} onClick={() => change({ indicate: !p.indicate })}>
            벨트 표시
          </button>
        )}
      </div>
      <p className={s.note}>
        {descriptions[p.mode]}{" "}
        {p.cut ? "관 벽의 앞 절반을 잘라 안을 보여 줍니다." : "관 속에서 가려지면 ‘앞쪽 절단’을 누르세요."}
      </p>
      <Range
        name="한쪽 이동 거리"
        min={0}
        max={49}
        step={0.05}
        value={p.pos}
        unit="mm"
        onChange={place}
        format={(x) => f(x, 2)}
      />
      <div className={c.actions}>
        <button onClick={() => jump(-1)} disabled={play === 1}>
          {play === -1 ? "정지" : "접촉 전 · 안으로"}
        </button>
        <button onClick={() => jump(1)} disabled={play === -1}>
          {play === 1 ? "정지" : "분리 후 · 밖으로"}
        </button>
        {["중앙", "입구", "전극 시작", "도착"].map((label, i) => (
          <button key={i} onClick={() => place([0, 4, 25.5, 49][i])}>
            {label}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["두 시편 사이", f(pack.gaps.separation + 2 * p.pos, 2), "mm"],
          ["이동 속력", f((49 * 30 * t * t * (1 - t) ** 2) / 0.4, 1), "mm/s"],
          ["풀리 회전량", f(p.pos / 40, 3), "회"],
        ]}
      />
      <p className={u.soft}>
        화면에서 4초가 실제 이송 계획의 0.40초입니다. 맨 안쪽은 방울이 이미 떨어진 뒤의 모양입니다. 접촉과
        박리는 별도 미세 조정 장치가 맡습니다.
      </p>
      <div className="actions">
        <a className="btn" href={base + "/optics/cups-cell.glb"} download>
          조립도 GLB
        </a>
        <a className="btn" href={base + "/optics/cups-cuts.glb"} download>
          절단 부품 GLB
        </a>
        <Download file="metal-cups-cell.step">조립도 STEP</Download>
        <Download file="metal-cups-parts.csv">치수 CSV</Download>
      </div>
    </div>
  );
}
