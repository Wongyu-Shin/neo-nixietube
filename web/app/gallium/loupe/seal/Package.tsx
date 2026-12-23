"use client";
import { useEffect, useRef, useState } from "react";
import { base, Download } from "../../../lab/ui";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { F } from "../../memory/model";
import s from "../loupe.module.css";
import { packs, pathAt, defaultView, groupNames, type View, type Stage, type Key } from "./pack";
import type { Engine } from "./render";
const views = ["대각선", "앞면", "옆면", "뒷면", "위쪽"];
const switches: Record<Stage, string> = {
  core: "오일 연결",
  path: "통로만",
  solid: "외함 분해",
  pair: "반쪽 홈",
  wells: "기체와 오일",
};
export function Package() {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | undefined>(undefined);
  const [key, set] = useState<Key>("loop"),
    [state, save] = useState<View>(defaultView);
  const [status, mode] = useState<"opening" | "failed" | "ready">("opening");
  const latest = useRef(state);
  const p = packs[key];
  const d = p.length * state.cursor;
  const point = pathAt(d, p.turns);
  const update = (v: Partial<View>) => save((x) => ({ ...x, ...v }));
  const path = base + "/optics/loupe-pack-" + key + ".glb";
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
  const trail = state.stage === "path" || state.stage === "core";
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>손잡이 안의 빈 공간</b>
        <span>
          {p.turns}층 · {p.parts}개 부품
        </span>
      </div>
      <Choice
        name="후면 구조"
        options={groupNames}
        value={key}
        onChange={(v) => {
          if (v === key) return;
          mode("opening");
          set(v as Key);
          save(defaultView);
        }}
      />
      <div className="picks">
        {(Object.keys(switches) as Stage[])
          .filter((k) => p.turns || k !== "pair")
          .map((k) => (
            <button
              key={k}
              aria-pressed={k === state.stage}
              onClick={() =>
                update({ stage: k, angle: k === "pair" ? 1 : 0, split: k === "solid" ? 4 : k === "pair" ? 180 : 0 })
              }
            >
              {switches[k]}
            </button>
          ))}
      </div>
      <div className={s.pack} ref={box} />
      {status !== "ready" && (
        <p className={s.note} role="status">
          {status === "opening"
            ? "입체 모형을 엽니다."
            : "이 브라우저에서는 WebGL을 시작할 수 없습니다. 아래 단면도와 도면을 이용하세요."}
        </p>
      )}
      <div className="picks" role="group" aria-label="시점 이동">
        {views.map((t, i) => (
          <button key={i} onClick={() => update({ angle: i })}>
            {t}
          </button>
        ))}
        <button onClick={() => engine.current?.zoom(1.25)}>확대</button>
        <button onClick={() => engine.current?.zoom(0.8)}>축소</button>
      </div>
      {status === "ready" && (
        <p className={s.small}>한 손가락으로 돌리고 두 손가락으로 크기를 바꿉니다. 색으로 구조를 구분했습니다.</p>
      )}
      {trail ? (
        <>
          <Range
            name="통로를 따라가는 위치"
            min={0}
            max={1000}
            value={Math.round(state.cursor * 1000)}
            onChange={(v) => update({ cursor: v / 1000 })}
            format={(v) => F((v * p.length) / 1000)}
            unit="mm"
          />
          <p className={s.note}>
            <b className={s.key}>주황 표식 · {point.level < 0 ? "직선 구멍" : point.level + 1 + "층"}</b> · 중심선 위의
            위치입니다. 유리조 중심에서 오른쪽 {F(point.x, 1)} mm, 위쪽 {F(point.z, 1)} mm, 뒤쪽 {F(point.y, 1)}{" "}
            mm입니다. 파란색은 앞방, 초록색은 오일 통로와 뒤쪽 여유 공간입니다. 오일이 지나가는 체적을 확인하기 위해
            앞방은 금속을 뺀 빈 상태로 두었습니다.
          </p>
        </>
      ) : state.stage === "wells" ? (
        <p className={s.note}>
          주황 막은 오일과 뒤쪽 기체를 분리합니다. 얇은 막을 사이에 두고 기체와 액체가 직접 만나지 않는 구조입니다.
        </p>
      ) : (
        <>
          {state.stage === "pair" && (
            <Range
              name="나눠서 볼 원판"
              value={state.step}
              min={0}
              max={p.turns - 1}
              onChange={(v) => update({ step: v })}
              format={(v) => String(v + 1) + "층"}
            />
          )}
          <Range
            name={state.stage === "solid" ? "부품 사이 간격" : "홈을 펼치는 각도"}
            min={0}
            max={state.stage === "solid" ? 10 : 180}
            value={state.split}
            step={state.stage === "solid" ? 0.25 : 1}
            onChange={(v) => update({ split: v })}
            unit={state.stage === "solid" ? "mm" : "°"}
          />
          <p className={s.note}>
            {state.stage === "pair"
              ? "원형 통로의 위아래 반원 홈을 각각 한 판에 둡니다. 두 판의 안쪽을 책처럼 펼쳐 한눈에 볼 수 있습니다. 원판 가장자리를 기준으로 회전시켜 입구와 출구가 맞는지 확인하세요."
              : "유리 세 조각, 통로 판, 오일을 담는 테두리, 얇은 막과 이음부, 기체실, 덮개 순서입니다. 부품 간격은 관찰용입니다."}
          </p>
        </>
      )}
      <Metrics
        items={[
          ["전체 깊이", F(p.depth), "mm"],
          ["통로 부피", F(p.actual, 3), "µL"],
          ["단순 관과 차이", F(p.delta, 3), "µL"],
        ]}
      />
      <div className="actions">
        <Download file={"metal-loupe-" + key + ".step"}>부품 STEP</Download>
        <Download file={"metal-loupe-" + key + "-void.step"}>빈 공간 STEP</Download>
        <a className="btn" href={path} download>
          3D 파일 GLB
        </a>
      </div>
    </div>
  );
}
