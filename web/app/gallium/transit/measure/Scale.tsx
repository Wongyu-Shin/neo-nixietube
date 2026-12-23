"use client";
import { useState } from "react";
import { Range, Metrics } from "../../../study/Controls";
import { F } from "../../memory/model";
import { camera, project, pixel } from "./pixels";
import s from "../transit.module.css";

export function Optics() {
  const [d, set] = useState(155),
    [z, Z] = useState(7);
  const cfg = { ...camera(940, 752), depth: d };
  const px = pixel(z, cfg),
    front = project(px, cfg, "front"),
    bare = project(px, cfg, "bare");
  const t = (front - 4.5) / (d - 9);
  const oil = z - 4.5;
  const glass = front - 4.5 + (2 * t) / Math.sqrt(1.515 ** 2 + (1.515 ** 2 - 1) * t * t);
  // Compressed air path. Only the two insets on the right are proportional horizontally.
  const Y = (n: number) => 196 + 32 * n;
  const ray = (a: number, b: number, c: number) => "M50 196L302 " + Y(a) + "L362 " + Y(b) + "L572 " + Y(c);
  return (
    <div className={s.bench}>
      <svg
        viewBox="0 0 640 416"
        className={s.plot}
        role="img"
        aria-label="카메라와 유리 앞면, 내부 금속축까지의 광선 통과 모식도. 공기 구간은 짧게 표시"
      >
        <path fill="#2a4658" d="M302 51h60v290h-60Z" />
        <path fill="#13343a" d="M362 51h210v290H362Z" />
        {[302, 362, 572].map((x) => (
          <path key={x} stroke="#6e8b99" d={"M" + x + " 51V341"} />
        ))}
        {[0, 3, 4.5, 6, 7, 9].map((y) => (
          <g key={y}>
            <path d={"M285 " + Y(y - 4.5) + "H592"} stroke={y === 4.5 ? "#8c9ba5" : "#40626b"} strokeDasharray="3 6" />
            <text x="602" y={Y(y - 4.5) + 6} fontSize={16} fill="#c3cfde">
              {y}
            </text>
          </g>
        ))}
        <path d="M51 196H280" stroke="#66788c" strokeDasharray="5 6" />
        <path d={"M302 " + Y(front - 4.5) + "H572"} stroke="#bbb4aa" strokeWidth="2" strokeDasharray="8 4" />
        <path
          d={ray(front - 4.5, front - 4.5 + 2 * t, bare - 4.5)}
          fill="none"
          stroke="#ffa66f"
          strokeWidth={2.7}
          strokeDasharray="7 4"
        />
        <path d={ray(front - 4.5, glass, oil)} fill="none" stroke="#78e9d7" strokeWidth={3} />
        <path d="M29 177h20l19 11v16l-19 11H29Z" fill="#435465" stroke="#aec7d8" />
        <circle cx={50} cy={196} r={6} fill="#dae5ed" />
        {[
          [302, front - 4.5],
          [362, glass],
          [572, oil],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={Y(y)} r={6} fill="#98ffe8" />
        ))}
        <g fill="#ced7e3" fontSize={17}>
          <text x={20} y={30}>
            카메라
          </text>
          <text x={300} y={30}>
            유리
          </text>
          <text x={422} y={30}>
            오일
          </text>
          <text x={558} y={30}>
            축
          </text>
          <text x={34} y={372}>
            공기 {d - 9} mm
          </text>
          <text x={300} y={372}>
            2 mm
          </text>
          <text x={429} y={372}>
            7 mm
          </text>
          <text x={33} y={402} fill="#9daebd">
            앞 유리에서 {F(front)} mm
          </text>
          <text x={360} y={402} fill="#8de5dc">
            중앙에서 {F(z)} mm
          </text>
        </g>
      </svg>
      <div className={s.caption}>
        청록 실선은 굴절을 따른 광선, 주황 점선은 전부 공기인 경로입니다. 공기 구간을 가로로 압축해 그렸습니다. 유리와
        오일 구간은 안쪽 면에 가까워지면서 경로가 갈라집니다.
      </div>
      <div className={s.duo}>
        <Range name="축까지 촬영 거리" min={65} max={500} value={d} onChange={set} unit="mm" />
        <Range name="축 위의 점" min={0.25} max={8.75} value={z} step={0.05} onChange={Z} unit="mm" />
      </div>
      <Metrics
        items={[
          ["앞면 자 오차", F((front - z) * 1e3, 1), "µm"],
          ["모두 공기일 때", F((bare - z) * 1e3, 1), "µm"],
          ["축상의 점을 복원", F(project(px, cfg), 3), "mm"],
        ]}
      />
      <div className="picks">
        <button
          onClick={() => {
            set(155);
            Z(7);
          }}
        >
          예제 조건
        </button>
        <button onClick={() => Z(4.5)}>광축 위의 점</button>
      </div>
    </div>
  );
}
