"use client";
import { useEffect, useState, useRef } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import data from "./corners.json";
const styles = {
  nominal: "1 mm · 유리 뒷면에 전극",
  opposite: "위아래 배선이 반대 방향",
  air: "아래에 25 µm 공기층 추가",
  match: "공기층 유지 · 위판 1.10 mm",
  shift: "1.10 mm · 옆으로 50 µm 이동",
  epsilon: "1.10 mm · 유리 유전율 7",
  legacy: "위판을 9 mm로 올림",
  top: "기준에서 위판만 읽음",
};
type Case = keyof typeof data.maps;
function Map({ channel, source }: { channel: 0 | 1; source: Case }) {
  const grid = data.maps[source][channel];
  const ref = useRef<HTMLCanvasElement>(null);
  const [cell, select] = useState([48, 48]);
  const peak = Math.max(...grid.flat().map(Math.abs));
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 96; x++) {
        const raw = grid[y][x];
        const w = Math.sqrt(Math.abs(raw) / (peak || 1));
        const bright = raw < 0 ? [85, 201, 235] : [254, 151, 73];
        ctx.fillStyle =
          "rgb(" + bright.map((v, i) => Math.round((14 + i * 3) * (1 - w) + w * v)).join(",") + ")";
        ctx.fillRect(4 * x, 380 - 4 * y, 4, 4);
      }
    ctx.strokeStyle = "#faf7ec";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(128, 160, 128, 64);
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(4 * cell[0] + 2, 382 - 4 * cell[1], 6, 0, 2 * Math.PI);
    ctx.strokeStyle = "black";
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 1.9;
    ctx.stroke();
  }, [grid, peak, cell]);
  const value = grid[cell[1]][cell[0]] / 1e4;
  return (
    <div>
      <h3>{channel ? "전위차 1 V의 영향" : "실제 전하가 보이는 비율"}</h3>
      <canvas
        ref={ref}
        width={384}
        height={384}
        style={{ width: "100%", display: "block", cursor: "crosshair" }}
        tabIndex={0}
        role="img"
        aria-label={
          (channel ? "전위차" : "전하") +
          "에 대한 오른쪽 전극의 위치별 감도. 화살표 키로 위치를 옮길 수 있습니다."
        }
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const pos = (v: number) => Math.min(95, Math.max(0, Math.floor(96 * v)));
          select([pos((e.clientX - r.left) / r.width), 95 - pos((e.clientY - r.top) / r.height)]);
        }}
        onKeyDown={(e) => {
          const dir = (
            { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<
              string,
              [number, number]
            >
          )[e.key];
          if (dir) {
            e.preventDefault();
            select((c) => c.map((v, i) => Math.max(0, Math.min(95, v + dir[i]))));
          }
        }}
      />
      <p className={s.quiet} aria-live="polite">
        {cell.map((i) => ((i - 47.5) / 4).toFixed(3)).join(", ")} mm
        <br />
        <b>{channel ? value.toFixed(4) + " fC/mm²" : (100 * value).toFixed(2) + "%"}</b>
        <br />
        {channel ? "양수는 주황색, 음수는 하늘색입니다. " : "주황색일수록 강합니다. "}색 기준의 최댓값{" "}
        {((peak / 10000) * (channel ? 1 : 100)).toFixed(channel ? 4 : 2)}
        {channel ? " fC/mm²" : "%"}
      </p>
    </div>
  );
}
export default function Edges() {
  const [source, pick] = useState<Case>("air"),
    [voltage, change] = useState(1);
  const r = data.rows.filter((v) => v.key === source).at(-1)!;
  return (
    <div className={s.plot}>
      <Choice name="전극 배치" options={styles} value={source} onChange={(v) => pick(v as Case)} />
      <Metrics
        items={[
          ["±1 pC의 판독", r.ratio.toFixed(4), "pC"],
          ["1 V당 최대 혼입", r.max_fc.toFixed(4), "fC"],
          ["위판 높이", r.a.toFixed(2), "mm"],
        ]}
      />
      <p>
        오른쪽 전극을 읽습니다. 점선은 시험할 자국의 범위입니다. 각 지도를 누르면 그 위치의 값을 볼 수
        있습니다. 각 그림의 최대 색 농도는 서로 다릅니다.
      </p>
      <div className={s.panes}>
        <Map channel={0} source={source} />
        <Map channel={1} source={source} />
      </div>
      <Range
        name="가정한 전위차 크기의 상한"
        min={0}
        max={10}
        step={0.1}
        unit="V"
        value={voltage}
        onChange={change}
      />
      <p className={s.status}>
        시험 구역 안에서만 전위차가 바뀌고 그 크기가 {voltage.toFixed(1)} V 이하면, 이 효과로 오른쪽에서 최대{" "}
        {(voltage * r.max_fc).toFixed(4)} fC가 섞입니다. 같은 크기로 양쪽에 놓인 ±
        {((voltage * r.max_fc) / r.ratio).toFixed(3)} fC의 신호에 해당합니다.
      </p>
      <p className={s.quiet}>
        윗변이 배선 쪽입니다. 한 변 24 mm, 화면의 한 칸은 0.25 mm 정사각형입니다. 12.5 µm 간격의 계산에서 20 ×
        20칸의 평균을 표시했습니다. 오차에는 평균 전의 절댓값을 씁니다. 기기 오차와 배경 잡음은 별도로 더해야
        합니다.
      </p>
    </div>
  );
}
