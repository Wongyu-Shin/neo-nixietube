"use client";
import { useEffect, useRef, useState } from "react";
import { base, Download } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import s from "../loupe/loupe.module.css";
import pack from "./pack.json";
import { initial, details, stages, type Stage, type View } from "./geometry";
import type { Engine } from "./render";
import { Switch } from "./Chart";
const views = ["정면", "대각선", "위에서", "옆에서", "고정판 뒤"];
export function Rig() {
  const box = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | undefined>(undefined);
  const [state, save] = useState<View>(initial);
  const [status, mode] = useState<"opening" | "failed" | "ready">("opening");
  const latest = useRef(state);

  const update = (v: Partial<View>) => save((x) => ({ ...x, ...v }));
  const path = base + "/optics/tilt-bench.glb";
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
        <b>교정용 광학 측정대</b>
        <span>452 mm · 부품 {Object.keys(pack.parts).length}개</span>
      </div>
      <Switch
        name="측정대 관찰 부위"
        options={stages}
        value={state.stage}
        change={(v) => update({ stage: v as Stage, angle: v === "whole" ? 0 : v === "stack" || v === "cell" ? 1 : 2 })}
      />
      <div ref={box} className={s.pack} />
      {status !== "ready" && (
        <p role="status" className={s.note}>
          {status === "opening"
            ? "3D 모형을 여는 중입니다."
            : "3D를 시작할 수 없습니다. 아래 입체 도면 파일과 그림을 이용하세요."}
        </p>
      )}
      <p className={s.note}>{details[state.stage]}</p>
      <div className="picks" role="group" aria-label="측정대 시점">
        {views.map((a, angle) => (
          <button key={a} onClick={() => update({ angle, reset: state.reset + 1 })}>
            {a}
          </button>
        ))}
        <button onClick={() => engine.current?.zoom(1.35)}>확대</button>
        <button onClick={() => engine.current?.zoom(1 / 1.35)}>축소</button>
      </div>
      {state.stage === "whole" && (
        <Switch
          name="추적할 광로"
          value={state.beam}
          options={{ A: "A 경로", B: "B 경로", AB: "두 경로", none: "광선 감추기" }}
          change={(beam) => update({ beam })}
        />
      )}
      {state.stage === "cal" && (
        <Range name="선택한 전압 번호" min={0} max={17} value={state.bank} onChange={(bank) => update({ bank })} />
      )}
      {state.stage === "stack" && (
        <Range
          name="분해 간격"
          min={0}
          max={3}
          step={0.1}
          unit="mm"
          value={state.split}
          onChange={(split) => update({ split })}
        />
      )}
      {["stack", "cell"].includes(state.stage) && (
        <Range
          name="교정판과 유리 틈"
          min={0}
          max={140}
          unit="µm"
          value={state.gap}
          onChange={(gap) => update({ gap })}
        />
      )}
      <Metrics
        items={
          state.stage === "whole"
            ? [
                ["렌즈 외함 간격", pack.gaps.lens.toFixed(2), "mm"],
                ["센서 후면 간격", pack.gaps.sensor.toFixed(2), "mm"],
                ["서로 검사한 부품", pack.pairs.toLocaleString("ko-KR"), "쌍"],
              ]
            : [
                ["아래 전극 폭", 50, "µm"],
                ["액정 층", 10, "µm"],
                ["시료 유리", 155, "µm"],
              ]
        }
      />
      <p className={s.note}>
        드래그로 회전하고 두 손가락이나 오른쪽 버튼으로 이동합니다. 면을 구분하기 위해 얇은 막과 투명 전극에 색을
        주었습니다. 파일은 유리 틈 100 µm, 분해 간격 0입니다.
      </p>
      <div className="actions">
        <Download file="metal-tilt-bench.step">조립도 STEP</Download>
        <a href={path} className="btn" download>
          모형 GLB
        </a>
        <Download file="metal-tilt-guide.svg">실제 크기 광축 도면</Download>
      </div>
    </div>
  );
}
