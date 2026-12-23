"use client";
import { useState, useEffect, useRef } from "react";
import type { Engine } from "../rail/render";
import { base, Download } from "../../lab/ui";
import { Plot, Switch, f } from "../tilt/Chart";
import { Range, Metrics } from "../../study/Controls";
import { surfaces } from "../core/charge";
import { cases, stages, start, design, example, type State } from "./scene";
import traces from "./traces.json";
import s from "../loupe/loupe.module.css";
import ui from "../rail/rail.module.css";
const x = Array.from({ length: 61 }, (_, i) => i - 30);
const views = {
  map: "두 황동관이 끝나는 중앙 26 mm를 위에서 봅니다. 방울 중심이 화면 밖으로 나가도 자국을 계속 볼 수 있습니다.",
  pair: "외함과 유리를 숨겼습니다. 회색 황동관 안의 선이 A는 왼쪽에서, B는 오른쪽에서 드러납니다.",
  all: "노출 구간보다 먼 곳의 전하도 센서에 조금씩 영향을 줍니다. 양 끝의 방울 위치도 확인하세요.",
  tube: "방울을 들어 올리면 유리에 닿았던 두 면이 구릿빛으로 보입니다. 실제 이동 계산에서는 두 면이 유리에 걸려 있습니다.",
  whole: "선 두 가닥은 서로 독립된 채널입니다. 회색 관 네 개는 모두 공통 기준에 붙습니다.",
  open: "아래부터 받침, 고정구와 전극, 유리 외함과 방울입니다. 분해도에서 선택한 위치의 방울은 유리와 함께 이동합니다.",
};
export default function Twin() {
  const [p, set] = useState(start),
    [play, run] = useState(false),
    [status, show] = useState("loading");
  const target = useRef<HTMLDivElement>(null),
    api = useRef<Engine<State> | undefined>(undefined),
    last = useRef(p);
  const path = base + "/optics/stagger-" + p.kind + ".glb";
  const patch = (v: Partial<State>) => set((o) => ({ ...o, ...v }));
  useEffect(() => {
    api.current?.change(p);
    last.current = p;
  }, [p]);
  useEffect(() => {
    const root = target.current;
    if (!root) return;
    const ctl = new AbortController(),
      signal = ctl.signal;
    const lost = () => {
      if (!signal.aborted) show("error");
    };
    async function open(el: HTMLDivElement) {
      const [{ mount }, { overlay }, res] = await Promise.all([
        import("../rail/render"),
        import("./paint"),
        fetch(path, { signal }),
      ]);
      if (!res.ok) throw Error();
      const buffer = await res.arrayBuffer();
      if (signal.aborted) return;
      const view = await mount<State>(el, buffer, signal, lost, { ...design, overlay });
      if (!view || signal.aborted) {
        view?.dispose();
        return;
      }
      api.current = view;
      view.change(last.current);
      show("ready");
    }
    open(root).catch(lost);
    return () => {
      ctl.abort();
      api.current?.dispose();
      api.current = undefined;
    };
  }, [path]);
  useEffect(() => {
    if (!play) return;
    if (p.pos >= 30) return;
    const timer = setTimeout(() => set((s) => ({ ...s, pos: s.pos + 1 })), 90);
    return () => clearTimeout(timer);
  }, [play, p.pos]);
  const stop = (pos: number) => {
    run(false);
    patch({ pos });
  };
  const t = traces[p.kind],
    q = t.signals[p.mode],
    i = p.pos + 30;
  const a = example(p.kind, p.mode);
  const left = a.flatMap((row) => row.slice(0, i));
  const amount = 0.5 * t.width * left.reduce((sum, n) => sum + Math.abs(n), 0);
  const net = 0.5 * t.width * left.reduce((sum, n) => sum + n, 0);
  const moving = play && p.pos < 30;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>유리 위의 전하와 두 채널</b>
        <span>그림을 끌어 회전</span>
      </div>
      <Switch
        name="전하가 남는 방식"
        value={p.mode}
        options={cases}
        change={(mode) => {
          stop(30);
          patch({ mode, stage: "map", reset: p.reset + 1, angle: 2 });
        }}
      />
      <Switch
        name="3D에서 볼 부품"
        value={p.stage}
        options={stages}
        change={(stage) =>
          patch({
            stage,
            angle: stage === "map" || stage === "pair" || stage === "all" ? 2 : stage === "tube" ? 4 : 1,
            reset: p.reset + 1,
          })
        }
      />
      <div ref={target} className={ui.object} />
      {status !== "ready" && (
        <p className={s.note} role="status">
          {status === "error"
            ? "3D를 표시하지 못했습니다. 아래 조립 파일을 내려받아 살펴보세요."
            : "3D를 여는 중입니다."}
        </p>
      )}
      <div className="picks" role="group" aria-label="시점 선택">
        {["앞", "대각선", "위", "옆", "아래", "뒤"].map((t, angle) => (
          <button key={t} onClick={() => patch({ angle, reset: p.reset + 1 })}>
            {t}
          </button>
        ))}
        <button onClick={() => api.current?.zoom(1.5)}>확대</button>
        <button onClick={() => api.current?.zoom(2 / 3)}>축소</button>
      </div>
      <p className={s.note}>
        {views[p.stage]}{" "}
        {(p.stage === "map" || p.stage === "all") && (
          <>
            주황은 양전하, 청록은 음전하입니다. 녹색을 띤 푸른 유리관이 보이도록 전하 띠는 표면에서 4 µm
            띄웠습니다.
          </>
        )}
      </p>
      {p.stage === "tube" && (
        <Range
          name="방울 들어 올리기"
          value={p.lift}
          min={0}
          max={4}
          step={0.1}
          unit="mm"
          onChange={(lift) => patch({ lift })}
        />
      )}
      <Switch
        name="표면 조건"
        value={p.kind}
        options={surfaces}
        change={(kind) => {
          if (kind !== p.kind) {
            show("loading");
            patch({ kind });
          }
        }}
      />
      <Range name="방울 위치" min={-30} max={30} value={p.pos} onChange={stop} unit="mm" />
      <div className="picks">
        <button
          onClick={() => {
            if (moving) {
              run(false);
              return;
            }
            if (p.pos >= 30) patch({ pos: -30 });
            run(true);
          }}
        >
          {moving ? "멈추기" : "천천히 이동"}
        </button>
        {[-30, -6, 0, 7, 30].map((x, j) => (
          <button key={x} onClick={() => stop(x)}>
            {["출발", "첫 전극", "가운데", "둘째 전극", "도착"][j]}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["A · 뒤쪽 관", f(q[i][0], 3), "pC"],
          ["B · 앞쪽 관", f(q[i][1], 3), "pC"],
          ["벽 전하의 합", f(net, 2), "pC"],
        ]}
      />
      <Plot
        lines={[
          ["A", "#65bdfa", q.map((a) => a[0])],
          ["B", "#ff9265", q.map((a) => a[1])],
        ]}
        title="전하 증폭기 두 대가 읽을 신호"
        unit="pC"
        x={x}
        domain={["−30 mm", "+30 mm"]}
        index={i}
        digits={2}
      />
      <p>
        현재까지 유리에 남은 전하의 절댓값을 더하면 <b>{f(amount, 2)} pC</b>입니다. 이 예시에서 방울은 반대쪽
        전하 {f(-net, 2)} pC를 받습니다. 신호는 1 mm마다 계산했습니다. 화면은 한 칸을 90 ms 간격으로 넘깁니다.
      </p>
      <div className="actions">
        <a className="btn" href={path} download>
          선택한 3D 모형 · GLB
        </a>
        <Download file="metal-stagger-cell.step">18개 부품 · STEP</Download>
        <Download file="metal-stagger-parts.csv">치수 · CSV</Download>
      </div>
    </div>
  );
}
