"use client";
import { useState, useEffect, useRef } from "react";
import { base, Download } from "../../lab/ui";
import { Range, Metrics } from "../../study/Controls";
import { Switch } from "../tilt/Chart";
import ui from "../rail/rail.module.css";
import s from "../loupe/loupe.module.css";
import { initial, design, views, details, type Pose } from "./object";
import type { Engine } from "../rail/render";

export function Rig() {
  const [state, set] = useState<Pose>(initial);
  const [kind, choose] = useState<"soda" | "af">("soda");
  const [status, report] = useState<"ready" | "failed" | "pending">("pending");
  const path = base + "/optics/core-" + kind + ".glb";
  const box = useRef<HTMLDivElement>(null),
    engine = useRef<Engine<Pose> | undefined>(undefined),
    last = useRef(state);
  const change = (v: Partial<Pose>) => set((t) => ({ ...t, ...v }));
  useEffect(() => {
    last.current = state;
    engine.current?.change(state);
  }, [state]);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const controller = new AbortController(),
      { signal } = controller;
    const fail = () => {
      if (!signal.aborted) report("failed");
    };
    const open = async () => {
      const [mod, res] = await Promise.all([import("../rail/render"), fetch(path, { signal })]);
      if (!res.ok) throw Error();
      if (signal.aborted) return;
      const view = await mod.mount(root, await res.arrayBuffer(), signal, fail, design);
      if (!view || signal.aborted) {
        view?.dispose();
        return;
      }
      view.change(last.current);
      engine.current = view;
      report("ready");
    };
    open().catch(fail);
    return () => {
      controller.abort();
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, [path]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>유리 안팎을 따로 보기</b>
        <span>18개 부품 · 방울 1개</span>
      </div>
      <Switch
        name="계측 셀의 범위"
        value={state.stage}
        options={views}
        change={(stage) => change({ stage, reset: state.reset + 1, angle: stage === "single" ? 4 : 1 })}
      />
      <div className={ui.object} ref={box} />
      {status !== "ready" && (
        <p role="status" className={s.note}>
          {status === "failed"
            ? "3D 화면을 열 수 없습니다. 아래 분해도와 GLB 파일로 구조를 볼 수 있습니다."
            : "조립도를 여는 중입니다."}
        </p>
      )}
      <p className={s.note}>{details[state.stage]}</p>
      <div className="picks" role="group" aria-label="카메라 위치">
        {["정면", "대각선", "위", "옆", "아래", "뒤"].map((s, angle) => (
          <button key={s} onClick={() => change({ angle, reset: state.reset + 1 })}>
            {s}
          </button>
        ))}
        <button onClick={() => engine.current?.zoom(1.5)}>확대</button>
        <button onClick={() => engine.current?.zoom(1 / 1.5)}>축소</button>
      </div>
      <Switch
        name="방울이 닿는 면"
        value={kind}
        options={{ soda: "맨유리", af: "불소수지 막" }}
        change={(k) => {
          if (k !== kind) {
            report("pending");
            choose(k);
          }
        }}
      />
      {!["exit", "single"].includes(state.stage) && (
        <>
          <Range
            name="방울 중심"
            min={-30}
            max={30}
            step={0.5}
            unit="mm"
            value={state.pos}
            onChange={(pos) => change({ pos })}
          />
          <div role="group" aria-label="읽는 위치" className="picks">
            {([-30, 7, 30] as const).map((pos, i) => (
              <button key={pos} aria-pressed={pos === state.pos} onClick={() => change({ pos })}>
                {["출발 −30", "중간 +7", "도착 +30"][i]}
              </button>
            ))}
          </div>
        </>
      )}
      {state.stage === "tube" && (
        <Range
          name="들어 올린 거리"
          min={0}
          max={4}
          step={0.1}
          value={state.lift}
          unit="mm"
          onChange={(lift) => change({ lift })}
        />
      )}
      {state.stage === "open" && (
        <Range
          name="분해 거리"
          min={0}
          max={38}
          value={state.gap}
          unit="mm"
          onChange={(gap) => change({ gap })}
        />
      )}
      <Metrics
        items={[
          ["금색 선 지름", 0.3, "mm"],
          ["황동관 사이", 20, "mm"],
          ["유리 외경", 2, "mm"],
        ]}
      />
      <p className={s.note}>
        좌우 전극을 파랑과 주황으로 구분했습니다. 끌어서 돌리고 두 손가락이나 휠로 확대합니다. 위치를 바꾸면
        선택한 표면에서 일정하게 미끄러질 때를 가정한 모양이 그대로 이동합니다.
      </p>
      <div className="actions">
        <Download file="metal-core-cell.step">고체 18개 STEP</Download>
        <a className="btn" href={path} download>
          {kind === "soda" ? "맨유리" : "불소수지"} 방울 포함 GLB
        </a>
        <Download file="metal-core-parts.csv">부품표</Download>
      </div>
    </div>
  );
}
