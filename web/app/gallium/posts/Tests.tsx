"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks } from "../charts";
import { useEffect, useRef } from "react";
import { pct } from "../charts";
import { plates, type Tag } from "../split/model";
import { coupledRows, data, grid, groups, models, envelope, texture, effort } from "./model";
import css from "./maps.module.css";

type Frame = ReturnType<typeof data>["frames"][number];
const playNames = { 0: "맞닿음", 5: "5 µm", 20: "20 µm" };
const pane = (tag: Tag, select: (t: Tag) => void) => (
  <Choice name="질량 · 유리 두께" options={models} value={tag} onChange={(v) => select(v as Tag)} />
);
const slack = (play: number, move: (w: number) => void) => (
  <Choice name="받침과 한쪽 유리 사이" options={playNames} value={String(play)} onChange={(v) => move(+v)} />
);
function Heat({ tag, frame }: { tag: Tag; frame: Frame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current!.getContext("2d");
    if (!g) return;
    const a = texture(frame.profile);
    const w = 600,
      h = 800,
      im = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (40 * x) / w,
          v = (40 * y) / h,
          ix = Math.floor(u),
          iy = Math.floor(v);
        const lerp = (q: number, r: number, t: number) => q + t * (r - q);
        const z = lerp(
          lerp(a(ix, iy), a(ix + 1, iy), u - ix),
          lerp(a(ix, iy + 1), a(ix + 1, iy + 1), u - ix),
          v - iy,
        );
        const index = (y * w + x) * 4;
        im.data[index] = 34 + (z > 0 ? 215 : 26) * Math.abs(z);
        im.data[index + 1] = 42 + (z > 0 ? 91 : 132) * Math.abs(z);
        im.data[index + 2] = 56 + (z > 0 ? 4 : 166) * Math.abs(z);
        im.data[index + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    g.save();
    g.scale(20, 20);
    g.strokeStyle = "#e4b278";
    g.setLineDash([0.31, 0.21]);
    g.lineWidth = 0.086;
    const q = plates[tag];
    for (const t of [-1, 1]) {
      g.strokeRect(15 + (t === 1 ? q.inner : -q.outer), 13 - q.half, q.outer - q.inner, 2 * q.half);
    }
    g.setLineDash([]);
    for (const t of [-1, 1]) {
      g.beginPath();
      g.arc(
        15 + t * (q.r + 0.6 * Math.min(1, frame.y / 6)),
        13 + frame.y,
        q.mechanics.width / 2,
        0,
        2 * Math.PI,
      );
      g.strokeStyle = "#fafafa";
      g.lineWidth = 0.155;
      g.stroke();
    }
    for (const [x, y, k] of frame.buttons) {
      g.beginPath();
      g.arc(x, y, 0.35, 0, 2 * Math.PI);
      g.fillStyle = k > 1e-7 ? "#f4fbcb" : "#132132";
      g.fill();
      g.strokeStyle = "#fff";
      g.lineWidth = 0.08;
      g.stroke();
      if (k > 1e-7) {
        g.beginPath();
        g.arc(x, y, 0.48 + 0.95 * Math.sqrt(k / 65), 0, 2 * Math.PI);
        g.strokeStyle = "#f2ed94";
        g.lineWidth = 0.075;
        g.stroke();
      }
    }
    g.restore();
  }, [frame, tag]);
  return (
    <canvas
      ref={canvas}
      width={600}
      height={800}
      role="img"
      aria-label={groups[frame.key] + " · 유리의 휨, 흰 원 두 개는 방울의 접촉면"}
      className={css.heat}
    />
  );
}

export function Deflection() {
  const [tag, select] = useState<Tag>("large"),
    [key, choose] = useState("aligned"),
    [gap, move] = useState(5),
    [fi, pick] = useState(0);
  const play = key === "edge" ? 0 : gap;
  const { frames, rows, peak } = data(tag, key, play),
    frame = frames[fi],
    r = rows[frame.y];
  const shape = plates[tag];
  return (
    <div className={s.plot}>
      <h3>한 장의 유리 위를 따라가기</h3>
      <div className={p.two}>
        {pane(tag, select)}
        <Choice name="한쪽 판의 받침" options={groups} value={key} onChange={choose} />
        {key !== "edge" && slack(play, move)}
        <Choice
          name="지도를 볼 위치"
          value={String(fi)}
          options={{ 0: "출발 · 0 mm", 1: "가운데 · 7 mm", 2: "도착 · 14 mm" }}
          onChange={(v) => pick(+v)}
        />
      </div>
      <div className={css.stage}>
        <Heat frame={frame} tag={tag} />
        <div>
          <div className={css.legend} />
          <div className={css.pair}>
            <small>안쪽</small>
            <small>0</small>
            <small>바깥쪽</small>
          </div>
          <p className="hint">
            색의 양 끝은 ±{f(Math.max(r.high, -r.low), 1)} µm입니다. 조건을 바꾸면 범례도 바뀝니다.
          </p>
          <p>
            흰 원 두 개는 금속이 닿은 부분, 점선 사각형은 전극입니다. 작은 받침 중 밝은 {r.contact}개가 실제로
            하중을 받습니다. 노란 테두리는 받치는 힘이 클수록 커집니다.
          </p>
          <Grid
            heads={["선택 위치", "계산값"]}
            rows={[
              ["가장 바깥", f(r.high) + " µm"],
              ["가장 안쪽", f(Math.abs(r.low) < 0.005 ? 0 : r.low) + " µm"],
              ["한 기둥의 최대 힘", short(r.force) + " mN"],
              ["평균 간격 증가", short(r.growth) + " µm"],
            ]}
          />
        </div>
      </div>
      <Trace
        x={rows.map((r) => r.y)}
        series={[
          { name: "바깥으로", values: rows.map((r) => r.high) },
          { name: "안으로", values: rows.map((r) => Math.max(0, -r.low)) },
        ]}
        marker={frame.y}
        label="한 장의 휨 µm · 위치"
        unit="mm"
        dots
      />
      <p>
        15개 위치에서 절댓값이 가장 큰 곳은 {peak.y} mm입니다. 한 장의 휨{" "}
        {f(peak.ratio * shape.thickness * 1000)} µm는 두께의 <b>{pct(peak.ratio)}</b>입니다.{" "}
        {peak.ratio >= 1
          ? "두께를 넘었습니다. 숫자 자체가 큰 처짐 이론으로 다시 풀어야 한다는 신호입니다."
          : peak.ratio > 0.2
            ? "여기서 정한 작은 처짐 점검선 20%를 넘습니다. 면 안의 인장력을 포함해 다시 확인할 후보입니다."
            : "두께의 20% 안으로 들어옵니다. 이 기준은 작은 처짐을 살피기 위한 작업 가정입니다."}
      </p>
    </div>
  );
}
export function Force() {
  const [tag, select] = useState<Tag>("large"),
    [deg, angle] = useState(45),
    [distance, travel] = useState(10),
    [k, set] = useState(1);
  const a = plates[tag],
    m = a.mechanics,
    z = effort(tag, deg, distance, k);
  const values = [z.f * distance, z.barrier * distance, m.extra];
  return (
    <div className={s.plot}>
      <h3>중력으로 둘로 나눌 수 있는가</h3>
      <div className={p.two}>
        {pane(tag, select)}
        <Range name="수평에서 기울인 각" min={0} max={90} value={deg} onChange={angle} unit="°" />
        <Range name="분열에 쓸 수 있는 거리" min={1} max={14} value={distance} onChange={travel} unit="mm" />
        <Range
          name="접촉선 저항 배수"
          min={0}
          max={4}
          step={0.05}
          value={k}
          onChange={set}
          format={(v) => f(v)}
          unit="배"
        />
      </div>
      <div className={css.bars}>
        {values.map((a, i) => (
          <div key={i}>
            <span>{["중력이 해 주는 일", "접촉선 이동", "표면 증가"][i]}</span>
            <i>
              <b style={{ width: (100 * a) / Math.max(...values) + "%", background: inks[i] }} />
            </i>
            <output>{short(a)} µJ</output>
          </div>
        ))}
      </div>
      <Metrics
        items={[
          ["이동 방향 힘", short(z.f), "mN"],
          ["남은 일", short(z.margin), "µJ"],
          ["최소 각 · 이 예산만", z.critical === null ? "범위 초과" : f(z.critical, 1) + "°"],
        ]}
      />
      <p>
        표면에 붙잡힌 경계가 이동하기 전까지의 저항은 두 방울 합계 {short(z.barrier)} mN입니다.{" "}
        {z.margin > 0
          ? "나누고 이동하는 비용을 뺀 값이 양수입니다. 실제로 둘로 가르는 데 필요한 순간 최대 힘과 손실은 따로 봐야 합니다."
          : "이동 거리 안에서 두 비용을 함께 감당하기 어렵습니다. 움직일 수 있다는 가정부터 다시 봅니다."}
      </p>
    </div>
  );
}

export function Gap() {
  const [tag, select] = useState<Tag>("large"),
    [key, choose] = useState("aligned"),
    [gap, move] = useState(5),
    [tilt, set] = useState(45),
    [i, pick] = useState(0);
  const play = key === "edge" ? 0 : gap;
  const rows = coupledRows(tag, key, play, tilt),
    r = rows[i],
    a = rows[0];
  return (
    <div className={s.plot}>
      <h3>휘어진 뒤의 방울</h3>
      <div className={p.two}>
        {pane(tag, select)}
        <Choice name="받침과 간격" options={grid} value={key} onChange={choose} />
        {key !== "edge" && slack(play, move)}
        <Choice
          name="수평 기준"
          options={{ 90: "90° · 판에 수직인 중력 0", 45: "45° · 아래쪽으로 더 누름" }}
          value={String(tilt)}
          onChange={(v) => set(+v)}
        />
      </div>
      <Trace
        x={rows.map((r) => r.y)}
        series={[
          { name: "위아래 평균 간격 증가", values: rows.map((r) => r.avg) },
          { name: "같은 원 안 최대와 최소 차", values: rows.map((r) => r.variation) },
        ]}
        marker={i}
        cursor={pick}
        label="간격 변화 µm · 이동 거리"
        unit="mm"
        dots
      />
      <Range
        name="위치 선택"
        value={i}
        min={0}
        max={6}
        onChange={pick}
        unit="mm"
        format={(j) => String(rows[j].y)}
      />
      <Metrics
        items={[
          ["평균 간격", f(r.gap, 4), "mm"],
          ["아래쪽 면적", f(r.area_b), "mm²"],
          ["위쪽 면적", f(r.area_t), "mm²"],
        ]}
      />
      <p>
        두 면의 접촉 면적 합은 휘지 않을 때의 {pct(r.ratio)}입니다. 중심 간격을 원래대로 두면 이 위치에서
        가장자리 사이는 {f(r.open, 3)} mm입니다.{" "}
        {r.relative > 0.2 && (
          <strong>한쪽 휨이 판 두께의 20%를 넘었습니다. 정밀 예측에 쓰지 않습니다.</strong>
        )}
      </p>
      <div className={p.result}>
        <strong>출발점의 빈틈</strong>
        <output>{f(a.open * 1000, 1)} µm</output>
        <span>
          연결부가 없다면 각 방울을 약 {f(a.open * 500, 1)} µm씩 안쪽으로 옮겨야 맞닿습니다. 닿아도 산화막이
          전류를 막을 수 있습니다.
        </span>
      </div>
    </div>
  );
}
export function Electric() {
  const [tag, select] = useState<Tag>("large"),
    [spt, choose] = useState("aligned"),
    [eps, change] = useState(6.7),
    [pad, set] = useState(true);
  const q = envelope(tag, spt, eps, 0.1, pad);
  return (
    <div className={s.plot}>
      <h3>공기 대신 절연체를 놓은 부분</h3>
      <div className={p.two}>
        {pane(tag, select)}
        <Choice
          name="뒷공간 채움"
          options={{ ...groups, all: "공기층 전부 채우기" }}
          value={spt}
          onChange={choose}
        />
        <Choice
          name="받침 상대유전율"
          value={String(eps)}
          options={{ "6.7": "6.7 · 유리 가정", "2.1": "2.1 · 낮은 유전율 비교" }}
          onChange={(v) => change(+v)}
        />
        {spt !== "edge" && spt !== "all" && (
          <Choice
            name="원기둥 바깥 여유"
            value={pad ? "yes" : "no"}
            options={{ yes: "격자 한 칸 더 포함", no: "지름 0.7 mm" }}
            onChange={(v) => set(v === "yes")}
          />
        )}
      </div>
      <Grid
        heads={["5 V · 손실 없음", "하한", "상한"]}
        rows={[
          ["출발 한쪽 전하 pC", f(q.qlo, 4), f(q.qhi, 4)],
          ["끝점 한쪽 용량 pF", f(q.cmin, 5), f(q.cmax, 5)],
          ["끝점 전위차 V", f(q.lo, 1), f(q.hi, 1)],
        ]}
      />
      <p>
        비어 있을 때 {f(q.v0, 1)} V입니다. 기둥에 의한 끝점 용량 변화는 {pct(q.last.dm0 / q.last.mm, 2)} ~{" "}
        {pct(q.last.dm1 / q.last.mm, 2)}입니다.{" "}
        {spt === "all"
          ? "채우는 공간이 넓으면 한계 사이도 넓어집니다. 큰 변화의 가능성을 거르는 용도입니다."
          : "유리와 금속의 모양을 움직이지 않고 전기장의 변화만 따졌습니다."}
      </p>
      <Grid
        heads={["격자 mm", "계산에 넣은 지름", "전위차 하한", "전위차 상한"]}
        rows={(tag === "large" ? [0.1, 0.08, 0.05] : [0.1]).map((h) => {
          const r = envelope(tag, spt, eps, h, pad);
          return [
            h,
            spt === "edge" ? "없음" : spt === "all" ? "전부" : f(0.7 + (pad ? 2 * h : 0)) + " mm",
            f(r.lo, 2) + " V",
            f(r.hi, 2) + " V",
          ];
        })}
      />
    </div>
  );
}
