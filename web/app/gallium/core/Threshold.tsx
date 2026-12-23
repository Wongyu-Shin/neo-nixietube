"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Plot, f, cool, warm } from "../tilt/Chart";
import css from "./slate.module.css";
import s from "../loupe/loupe.module.css";
import { certify } from "./budget";
import proof from "./certificate.json";

export function Threshold() {
  const [angle, rotate] = useState(90),
    [sigma, set] = useState(133.24),
    [v, speed] = useState(0);
  const [w, lane] = useState(3.02),
    [er, glass] = useState(9);
  const a = certify(sigma, angle, v, w, er);
  const micro = (p: number) => f(p / 1e6, 3);
  const peak = Math.max(0.001, a.available, a.field);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>조건을 아무리 유리하게 잡아도</b>
        <span>에너지 하한과 공급량 · µJ</span>
      </div>
      <svg
        viewBox="0 0 600 155"
        aria-label="공급 가능한 일과 반드시 필요한 전기장 에너지를 비교한 막대"
        role="img"
      >
        <rect rx="9" width="600" height="155" fill="#0d1218" />
        {(
          [
            ["중력과 첫 속도", a.available, cool],
            ["전기장 하한", a.field, warm],
          ] as const
        ).map(([title, n, c], i) => (
          <g key={title} transform={"translate(16 " + (i * 72 + 11) + ")"}>
            <text y={20} fill={c} fontSize="18">
              {title}
            </text>
            <text x={566} y={20} fontSize="19" fontWeight="600" textAnchor="end" fill={c}>
              {micro(n)} µJ
            </text>
            <rect y={32} rx={4} width={566} height={18} fill="#1f2834" />
            <rect y={32} rx={4} width={(566 * n) / peak} height={18} fill={c} />
          </g>
        ))}
      </svg>
      <div className="picks">
        <button
          onClick={() => {
            rotate(90);
            set(133.24);
            speed(0);
            lane(3.02);
            glass(9);
          }}
        >
          수직으로 놓기
        </button>
        <button
          onClick={() => {
            rotate(11.71);
            speed(0);
            lane(3.02);
          }}
        >
          기울기 11.71°
        </button>
        <button
          onClick={() => {
            rotate(3.71);
            speed(0);
            lane(2.29);
          }}
        >
          좁은 자국 2.29 mm
        </button>
      </div>
      <Range
        name="남겨야 할 전하 밀도"
        min={0}
        max={160}
        step={0.01}
        value={sigma}
        onChange={set}
        unit="µC/m²"
      />
      <div className={s.two}>
        <Range name="경로의 기울기" min={0} max={90} step={0.01} value={angle} onChange={rotate} unit="°" />
        <Range name="처음 속도" min={0} max={1500} value={v} onChange={speed} unit="mm/s" />
        <Range
          name="두 관을 합한 자국 너비"
          min={0.1}
          max={5}
          step={0.01}
          value={w}
          onChange={lane}
          unit="mm"
        />
        <Range name="유리와 막의 비유전율 상한" min={3} max={12} step={0.1} value={er} onChange={glass} />
      </div>
      <Metrics
        items={[
          ["밀도 상한", f(a.maxDensity), "µC/m²"],
          ["필요한 첫 속도 하한", f(a.atRest, 1), "mm/s"],
          ["가중 전하 상한", f(a.maxCharge / 1000, 3), "nC"],
        ]}
      />
      <output aria-live="polite" className={css.result} data-alert={a.deficit > 0}>
        <strong>
          {a.deficit > 0
            ? "적어도 " + micro(a.deficit) + " µJ가 더 필요합니다"
            : "이 하한만으로는 배제할 수 없습니다"}
        </strong>
        {a.deficit > 0
          ? "가정한 크기의 자국이 한 부호로 끝까지 남고 방울에 반대 전하가 모두 유지되려면 별도의 에너지원이 필요합니다."
          : "실제로 필요한 에너지는 하한보다 클 수 있습니다. 위쪽의 3차원 계산과 비교하세요."}
      </output>
      <p className={s.note}>
        실제 전기장에 대해 알아야 할 정보를 한 개의 부등식으로 줄인 결과입니다. 여기서 ‘가중 전하’는 방울
        전하와 벽의 전하에 각각 아래의 검사 함수 값을 곱하고 더한 값의 크기입니다. 현재 가정에서 검사 함수의
        에너지 계수는 최대 {f(a.cap, 5)} pF입니다.
      </p>
      <Plot
        x={proof.planes.map((x) => x / 1000)}
        lines={[["벽에서의 최댓값 상한", cool, proof.peaks.map((x) => x / proof.denominator)]]}
        unit="0~1"
        digits={2}
        markers
        title="가로축은 도착한 방울 중심에서 뒤로 간 거리(mm)"
      />
      <p className={s.note}>
        곡선 아래 면적은 {f(proof.distance, 7)} mm입니다. 각 단면에 걸리는 모든 삼각형의 꼭짓점 중 가장 큰
        값을 이은 선입니다. 방울 바로 근처에 남은 벽 전하가 이만큼까지 영향을 상쇄할 수 있다고 허용합니다.
      </p>
    </div>
  );
}
