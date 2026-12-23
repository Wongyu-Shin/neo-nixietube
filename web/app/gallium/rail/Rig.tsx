"use client";
import { useEffect, useRef, useState } from "react";
import { base, Download } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import pack from "./pack.json";
import { initial, views, text, type State } from "./view";
import ui from "./rail.module.css";
import type { Engine } from "./render";
import { Switch } from "../tilt/Chart";
const directions = ["정면", "대각선", "위에서", "옆에서", "아래에서", "뒤에서"];
export function Rig() {
  const box = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | undefined>(undefined);
  const [state, save] = useState<State>(initial);
  const [status, mode] = useState<"opening" | "failed" | "ready">("opening");
  const latest = useRef(state);

  const update = (v: Partial<State>) => save((x) => ({ ...x, ...v }));
  const path = base + "/optics/rail-cell.glb";
  useEffect(() => {
    latest.current = state;
    engine.current?.change(state);
  }, [state]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const controller = new AbortController();
    const { signal } = controller;
    const failed = () => {
      if (!signal.aborted) mode("failed");
    };
    const show = async () => {
      const [module, res] = await Promise.all([import("./render"), fetch(path, { signal })]);
      if (signal.aborted) return;
      if (!res.ok) throw Error();
      const v = await module.start(el, await res.arrayBuffer(), signal, failed);
      if (!v) return;
      if (signal.aborted) {
        v.dispose();
        return;
      }
      engine.current = v;
      v.change(latest.current);
      mode("ready");
    };
    show().catch(failed);
    return () => {
      controller.abort();
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, [path]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>지지선부터 가림판까지</b>
        <span>{Object.keys(pack.parts).length - 1}개 부품 · 방울 1개</span>
      </div>
      <Switch
        name="조립도 범위"
        options={views}
        value={state.stage}
        change={(stage) => update({ stage, angle: stage === "single" ? 4 : 1, reset: state.reset + 1 })}
      />
      <div ref={box} className={ui.object} />
      {status !== "ready" && (
        <p className={s.note} role="status">
          {status === "failed"
            ? "3D를 표시할 수 없습니다. 아래 GLB 파일과 분해 그림으로 확인하세요."
            : "모형을 여는 중입니다."}
        </p>
      )}
      <p className={s.note}>{text[state.stage]}</p>
      <div className="picks" role="group" aria-label="관찰 각도">
        {directions.map((a, angle) => (
          <button key={a} onClick={() => update({ angle, reset: state.reset + 1 })}>
            {a}
          </button>
        ))}
        <button onClick={() => engine.current?.zoom(1.45)}>확대</button>
        <button onClick={() => engine.current?.zoom(1 / 1.45)}>축소</button>
      </div>
      {state.stage !== "single" && state.stage !== "beam" && (
        <Range
          name="3D 모형 속 방울 위치"
          value={state.pos}
          min={-30}
          max={30}
          step={0.5}
          unit="mm"
          onChange={(pos) => update({ pos })}
        />
      )}
      {state.stage === "tube" && (
        <Range
          name="방울 분리 높이"
          value={state.lift}
          min={0}
          max={4}
          step={0.1}
          unit="mm"
          onChange={(lift) => update({ lift })}
        />
      )}
      {["single", "tube"].includes(state.stage) && (
        <>
          <Switch
            name="접촉한 면 표시"
            options={{ on: "닿은 곳에 구릿빛", off: "금속 표면만" }}
            value={state.wet ? "on" : "off"}
            change={(v) => update({ wet: v === "on" })}
          />
          <p className={s.note}>구릿빛은 관 표면과 맞닿은 삼각형을 표시합니다. 선택한 모양은 그대로 유지합니다.</p>
        </>
      )}
      {state.stage === "open" && (
        <Range name="분해 거리" min={0} max={34} value={state.gap} unit="mm" onChange={(gap) => update({ gap })} />
      )}
      {["beam", "open", "whole"].includes(state.stage) && (
        <Switch
          name="빛을 둘로 나누는 판"
          value={state.blade ? "on" : "off"}
          change={(a) => update({ blade: a === "on" })}
          options={{ on: "경사판과 아래 가림판", off: "두 판 빼기" }}
        />
      )}
      <Metrics
        items={
          state.stage === "beam"
            ? [
                ["세로 칸 사이", pack.gaps.clear.toFixed(2), "mm"],
                ["경사판 앞쪽 높이", 7.5, "mm"],
                ["경사판 뒤쪽 높이", 12.5, "mm"],
              ]
            : [
                ["두 관 사이 빈틈", 1, "mm"],
                ["관과 심의 간격", 0.1, "mm"],
                ["방울 질량", 0.22, "g"],
              ]
        }
      />
      <p className={s.note}>
        끌어서 회전하고 휠이나 두 손가락으로 확대합니다. 실시간 모형은 수평에서 구한 방울을 통째로 옮깁니다. 표면 반사를
        비교하려면 위의 광선 추적 영상을 사용하세요.
      </p>
      <div className="actions">
        <Download file="metal-rail-cell.step">고체 부품 STEP</Download>
        <a className="btn" href={path} download>
          방울 포함 GLB
        </a>
        <Download file="metal-rail-parts.csv">부품 치수 CSV</Download>
      </div>
    </div>
  );
}
