"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { base } from "../../lab/ui";
import { Motion, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import { n, byteSize, regular, predict, rise, sampleNames, type Setting } from "./lighting";

function Panel({ cells, label }: { cells: Uint8ClampedArray; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const im = ctx.createImageData(n, n);
    im.data.set(cells);
    ctx.putImageData(im, 0, 0);
  }, [cells]);
  return (
    <div style={{ minWidth: 0, textAlign: "center", fontSize: "clamp(11px,2.7vw,15px)" }}>
      <canvas
        aria-label={label}
        role="img"
        width={n}
        height={n}
        ref={ref}
        style={{ width: "100%", height: "auto", display: "block", borderRadius: 6, marginBottom: 8 }}
      />
      {label}
    </div>
  );
}

export function Light() {
  const [v, change] = useState(regular),
    [array, set] = useState<Int16Array | null>(null),
    [error, fail] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    const io = new IntersectionObserver(
      (rows) => {
        if (!rows.some((r) => r.isIntersecting)) return;
        io.disconnect();
        fetch(base + "/optics/bubble.bin", { signal: ctrl.signal })
          .then(async (r) => {
            if (!r.ok) throw Error("load");
            const bytes = await r.arrayBuffer();
            if (bytes.byteLength !== byteSize) throw Error("data");
            if (!ctrl.signal.aborted) set(new Int16Array(bytes));
          })
          .catch(() => {
            if (!ctrl.signal.aborted) fail(true);
          });
      },
      { rootMargin: "450px" },
    );
    if (el.current) io.observe(el.current);
    return () => {
      io.disconnect();
      ctrl.abort();
    };
  }, []);
  const m = useMemo(() => array && predict(array, v), [array, v]);
  const update = (patch: Partial<Setting>) => change((old) => ({ ...old, ...patch }));
  return (
    <div className={s.plot} ref={el}>
      <div className={s.deck}>
        <div className={s.toolbar}>
          {sampleNames.map((name, i) => (
            <button key={i} aria-pressed={v.pattern === i} onClick={() => update({ pattern: i })}>
              {name}
            </button>
          ))}
          <button onClick={() => update({ left: 0.18, right: 0.18, ambient: 0.42 })}>옆이 어두울 때</button>
          <button onClick={() => change(regular)}>기본 조명</button>
        </div>
        {m ? (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                gap: "1.3%",
                margin: "19px 0",
              }}
            >
              <Panel cells={m.aim} label="금속 기준" />
              <Panel cells={m.brightness} label="기포" />
              <Panel cells={m.error} label="차이 ×3" />
            </div>
            <Metrics
              items={[
                ["밝기 오차", m.rms.toFixed(4)],
                ["기준 대비 오차", (100 * m.fraction).toFixed(1), "%"],
                ["기포의 명암", m.signal.toFixed(4)],
              ]}
            />
            <p className={s.quiet}>
              주황은 기포가 더 밝은 곳, 파랑은 더 어두운 곳입니다. 차이의 절댓값을 세 배로 표시합니다. 오른쪽
              차이 지도만 색을 입혔습니다.
            </p>
          </>
        ) : (
          <p role="status">
            {error
              ? "광선 데이터를 불러오지 못했습니다. 이 페이지를 새로 여세요."
              : "광선 경로를 불러오는 중입니다."}
          </p>
        )}
        <div className={s.panes}>
          <Range
            name="기포 중심 높이"
            value={v.height}
            min={20}
            max={60}
            step={5}
            unit="mm"
            onChange={(height) => update({ height })}
          />
          <Range
            name="가로 시야각"
            value={v.yaw}
            min={-8}
            max={8}
            step={8}
            unit="°"
            onChange={(yaw) => update({ yaw })}
          />
          <Range
            name="왼쪽 띠의 대비"
            value={v.left}
            min={0}
            max={1.6}
            step={0.01}
            unit="배"
            onChange={(left) => update({ left })}
          />
          <Range
            name="오른쪽 띠의 대비"
            value={v.right}
            min={0}
            max={1.6}
            step={0.01}
            unit="배"
            onChange={(right) => update({ right })}
          />
          <Range
            name="주변 밝기"
            value={v.ambient}
            min={0}
            max={0.6}
            step={0.01}
            onChange={(ambient) => update({ ambient })}
          />
        </div>
        <p className={s.quiet}>
          미리 추적한 광선에 바꾼 광량을 곱합니다. 왼쪽의 금속 기준은 방향과 높이만 함께 움직입니다. 오른쪽 두
          지도에는 기포의 광량 조절까지 반영합니다. 1배는 검정 0.035, 흰색 0.92인 상대 밝기 차이입니다.
        </p>
      </div>
    </div>
  );
}

export function Moving() {
  return (
    <Motion kind="bubble" rate={12} count={91} title="기포가 글리세린 속을 40 mm 오를 때의 반사">
      {(i) => (
        <Metrics
          items={[
            ["기포 높이", (20 + (i * 40) / 90).toFixed(2), "mm"],
            ["계산상 경과", ((i / 90) * rise(1.65, 1.41, false).seconds).toFixed(2), "s"],
            ["가림판의 기준선 이동", ((-i * 12) / 90).toFixed(1), "mm"],
          ]}
        />
      )}
    </Motion>
  );
}

export function Timer() {
  const [r, radius] = useState(1.65),
    [mu, viscosity] = useState(1.41),
    [free, set] = useState(false);
  const v = rise(r, mu, free);
  return (
    <div className={s.plot}>
      <div className={s.deck}>
        <div className={s.toolbar}>
          <button onClick={() => set(false)} aria-pressed={!free}>
            표면이 움직이지 않는 한계
          </button>
          <button onClick={() => set(true)} aria-pressed={free}>
            깨끗하고 자유로운 경계
          </button>
        </div>
        <Metrics
          items={[
            ["40 mm 통과", v.seconds.toFixed(2), "s"],
            ["상승 속도", v.speed.toFixed(2), "mm/s"],
            ["부피", v.volume.toFixed(1), "µL"],
            ["레이놀즈수", v.re.toFixed(3)],
            ["본드수", v.bo.toFixed(2)],
          ]}
        />
        <div className={s.panes}>
          <Range name="기포 반지름" value={r} min={0.75} max={3} step={0.05} unit="mm" onChange={radius} />
          <Range
            name="가정한 점도"
            value={mu}
            min={0.35}
            max={2.5}
            step={0.01}
            unit="Pa·s"
            onChange={viscosity}
          />
        </div>
        <p className={s.quiet}>
          {v.re >= 0.1 ? "관성의 영향을 무시하기 까다로워집니다. " : "점성의 영향이 큰 조건입니다. "}
          {v.bo >= 1
            ? "부력 때문에 기포가 납작해질 수 있어 구형 가정을 사진으로 확인하세요."
            : "안팎의 압력 차이를 표면장력이 지탱하기 좋은 크기입니다."}{" "}
          점도만 바꾸며 밀도와 표면장력을 고정했습니다.
        </p>
      </div>
    </div>
  );
}
