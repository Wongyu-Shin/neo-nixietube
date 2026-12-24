"use client";
import { useEffect, useState, useRef } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { setup, dark, plane, image, targets, type Bench } from "./paperRay";
import { ball, D } from "./geometry";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";

export function PaperView() {
  const [m, put] = useState(setup),
    [ix, card] = useState("2"),
    [surface, set] = useState<"black" | "silver">("silver");
  const [shift, move] = useState(0),
    [full, more] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cache = useRef<{ m: Bench; field: ReturnType<typeof plane> } | null>(null);
  const [name, theta, lag] = targets[+ix];
  const { x, z } = ball(theta, lag);
  const gap = m.distance - m.gap - m.length;
  function update(changes: Partial<Bench>) {
    put((v) => {
      const next = { ...v, ...changes };
      return { ...next, distance: Math.max(next.length + next.gap + 25, next.distance) };
    });
  }
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const c = el.getContext("2d");
    if (!c) return;
    function paint(ctx: CanvasRenderingContext2D, hi: boolean) {
      const width = hi ? 540 : 248,
        height = hi ? 456 : 210;
      const field = cache.current?.m === m ? cache.current.field : plane(m, width, height, hi ? 4 : 1);
      if (hi) cache.current = { m, field };
      const frame = image(field, surface, x + shift, z, D);
      const target = ctx.canvas;
      target.width = field.width;
      target.height = field.height;
      ctx.putImageData(new ImageData(frame, field.width, field.height), 0, 0);
    }
    if (cache.current?.m === m) {
      paint(c, true);
      return;
    }
    paint(c, false);
    const handle = window.setTimeout(() => paint(c, true), 125);
    return () => clearTimeout(handle);
  }, [m, x, z, shift, surface]);
  return (
    <div className={s.lab} data-bowl="paper">
      <div className={s.head}>
        <b>거울을 건너 종이까지</b>
        <span>앞면에서만 반사 · 점 하나에서 관찰</span>
      </div>
      <Switch<string>
        name="검은 원 표적"
        value={ix}
        options={Object.fromEntries(targets.map(([a], i) => [i, a]))}
        change={card}
      />
      <div className={b.aim}>
        <div>
          <canvas
            className={b.sheet}
            ref={canvas}
            aria-label="각 반사면을 따라가 표적에 닿은 광선의 색과 밝기"
            role="img"
            width="540"
            height="456"
          />
          <p className={s.note}>
            {name} · 손잡이 {theta}° · 벽과 함께 {Math.min(theta, lag)}° · 화면 가로 15.2 mm
          </p>
          <Switch
            name="앞면 재료"
            value={surface}
            change={set}
            options={{ silver: "거울 · 90%", black: "검은 유광판" }}
          />
        </div>
        <div>
          <Range
            name="표적을 밀어 본 거리"
            min={-0.8}
            max={0.8}
            step={0.01}
            value={shift}
            unit="mm"
            format={(a) => f(a)}
            onChange={move}
          />
          <Range
            name="눈의 좌우 위치"
            min={-8}
            max={8}
            step={0.1}
            value={m.x}
            unit="mm"
            onChange={(x) => update({ x })}
          />
          <Range
            name="눈의 높이"
            min={3}
            max={25}
            step={0.1}
            value={m.z}
            unit="mm"
            onChange={(z) => update({ z })}
          />
          <Range
            name="종이에서 눈까지"
            min={m.length + m.gap + 25}
            max={430}
            step={1}
            value={m.distance}
            unit="mm"
            onChange={(distance) => update({ distance })}
          />
          <div className={b.band}>
            <button
              onClick={() => {
                put(setup);
                move(0);
                set("silver");
              }}
            >
              거울 기본 배치
            </button>
            <button
              onClick={() => {
                put(dark);
                move(0);
                set("black");
              }}
            >
              유광판 기본 배치
            </button>
            <button aria-expanded={full} onClick={() => more(!full)}>
              실제 판 치수와 휨
            </button>
          </div>
        </div>
      </div>
      <Metrics
        items={[
          ["눈에서 판 앞끝까지", f(gap, 1), "mm"],
          ["거울 사이 각도", f(m.open, 2), "°"],
          ["오른판 중앙 휨", f(m.right, 3), "mm"],
        ]}
      />
      {full && (
        <div className={s.two}>
          <Range
            name="한 장의 폭"
            min={12}
            max={55}
            step={0.5}
            value={m.width}
            unit="mm"
            onChange={(width) => update({ width })}
          />
          <Range
            name="한 장의 길이"
            min={60}
            max={310}
            value={m.length}
            unit="mm"
            onChange={(length) => update({ length })}
          />
          <Range
            name="거울 뒤끝과 종이"
            min={1}
            max={20}
            value={m.gap}
            unit="mm"
            onChange={(gap) => update({ gap })}
          />
          <Range
            name="가장자리 비반사 폭"
            min={0}
            max={1.5}
            step={0.005}
            value={m.trim}
            unit="mm"
            format={(n) => f(n, 3)}
            onChange={(trim) => update({ trim })}
          />
          <Range
            name="두 장 사이 각도"
            min={54}
            max={66}
            step={0.1}
            value={m.open}
            unit="°"
            onChange={(open) => update({ open })}
          />
          <Range
            name="오른판 가운데 휨"
            min={-0.5}
            max={0.5}
            step={0.025}
            value={m.right}
            unit="mm"
            format={(n) => f(n, 3)}
            onChange={(right) => update({ right })}
          />
          <Range
            name="왼판 가운데 휨"
            min={-0.5}
            max={0.5}
            step={0.025}
            value={m.left}
            unit="mm"
            format={(n) => f(n, 3)}
            onChange={(left) => update({ left })}
          />
        </div>
      )}
      <p className={u.rule}>
        밝은 곳은 종이, 어두운 곳은 잉크 또는 판에 막힌 곳입니다. 각 픽셀에 광선 네 개를 보내고 반사마다 빛이
        줄어드는 양을 계산합니다. 판의 휨은 양 끝이 고정된 포물선으로 두며 안쪽이 양수입니다. 매우 어두우면
        먼저 기본 배치로 돌아가세요.
      </p>
      <p className={s.note}>
        원 지름 2.152 mm. 종이와 잉크의 상대 밝기를 0.85와 0.018로 두고 화면용 색으로 변환했습니다. 인쇄물의
        글자와 위치 표시는 생략했습니다. 실제 조명 분포, 초점과 동공 크기, 뒷면의 두 번째 상은 별도로 확인해야
        합니다.
      </p>
    </div>
  );
}
