"use client";
import { useEffect, useRef, useState } from "react";
import { base, Download } from "../../../lab/ui";
import { Choice, Metrics, Range } from "../../../study/Controls";
import s from "../../loupe/loupe.module.css";
import packs from "../head-pack.json";
import { initial, details, fronts, side, stages, type Key, type View, type Stage } from "./geometry";
import type { Engine } from "./render";
const views = ["대각선", "시료 쪽", "바로 옆", "기판 뒤", "위쪽"];
export function Rig() {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | undefined>(undefined);
  const [key, set] = useState<Key>("cell"),
    [state, save] = useState<View>(initial);
  const [status, mode] = useState<"opening" | "failed" | "ready">("opening");
  const latest = useRef(state);
  const p = packs[key];
  const update = (v: Partial<View>) => save((x) => ({ ...x, ...v }));
  const path = base + "/optics/head-" + key + (side(state.stage) ? "-cut" : "") + ".glb";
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
      const v = await module.start(el, await res.arrayBuffer(), key, signal, failed);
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
  }, [key, path]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 틈을 따로 보는 검출기</b>
        <span>지름 40 mm · 부품 {p.parts}개</span>
      </div>
      <Choice
        name="시료 쪽 부품"
        value={key}
        options={fronts}
        onChange={(v) => {
          mode("opening");
          set(v as Key);
        }}
      />
      <div className="picks" role="group" aria-label="검출기 관찰 방법">
        {(Object.keys(stages) as Stage[]).map((stage) => (
          <button
            key={stage}
            aria-pressed={state.stage === stage}
            onClick={() => {
              if (side(stage) !== side(state.stage)) mode("opening");
              update({
                stage,
                angle: stage === "detail" ? 2 : stage === "electrodes" ? 1 : 0,
                split: stage === "whole" ? 10 : stage === "section" ? 5 : 0,
              });
            }}
          >
            {stages[stage]}
          </button>
        ))}
      </div>
      <div className={s.pack} ref={box} />
      {status !== "ready" && (
        <p className={s.note} role="status">
          {status === "opening"
            ? "입체 모형을 엽니다."
            : "입체 보기를 시작하지 못했습니다. 아래 확대 단면과 STEP 파일을 이용하세요."}
        </p>
      )}
      <p className={s.note}>{details[state.stage]}</p>
      <div className="picks" role="group" aria-label="검출기 시점">
        {views.map((a, angle) => (
          <button key={a} onClick={() => update({ angle, reset: state.reset + 1 })}>
            {a}
          </button>
        ))}
        <button onClick={() => engine.current?.zoom(1.32)}>확대</button>
        <button onClick={() => engine.current?.zoom(1 / 1.32)}>축소</button>
      </div>
      {(state.stage === "whole" || state.stage === "section") && (
        <Range
          name="분해 간격"
          min={0}
          max={15}
          step={0.5}
          unit="mm"
          value={state.split}
          onChange={(split) => update({ split })}
        />
      )}
      {state.stage !== "electrodes" && (
        <Range
          name="시료와 막 사이"
          min={50}
          max={400}
          step={5}
          value={state.gap}
          onChange={(gap) => update({ gap })}
          unit="µm"
        />
      )}
      <Metrics
        items={[
          [
            key === "cell" ? "시료 기체실" : "교정판 기체실",
            key === "cell" ? (p.gas / 1000).toFixed(3) : "없음",
            key === "cell" ? "mL" : "",
          ],
          ["막 뒤 공기", p.plenum.toFixed(1), "µL"],
          ["배기구 단면 합", p.area.toFixed(2), "mm²"],
        ]}
      />
      <p className={s.note}>
        드래그로 회전하고 두 손가락 또는 오른쪽 버튼으로 이동합니다. STEP과 GLB는 조립 기준인 65 µm입니다. 단면을 고르면
        절단된 GLB를 받습니다.
      </p>
      <div className="actions">
        <Download file={"metal-force-head-" + key + ".step"}>부품 STEP</Download>
        <Download file={"metal-force-head-" + key + "-air.step"}>빈 공간 STEP</Download>
        <a className="btn" href={path} download>
          {side(state.stage) ? "절단 모델 GLB" : "전체 모델 GLB"}
        </a>
      </div>
    </div>
  );
}
