"use client";
import { useState } from "react";
import s from "../../study/study.module.css";
import { base } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import { beam } from "./beam";
import data from "../single.json";
import { liquids } from "../model";

export function Lens() {
  const [angle, set] = useState(6),
    [card, print] = useState("macro"),
    [at, pick] = useState(-0.66);
  const selected = data.angles.find((x) => x.angle === angle)!;
  const r = beam(at, angle);
  const P = (x: number, h: number) => 350 + 150 * x + "," + (221 - 150 * h);
  const path = "M" + data.section.map((p) => P(p[0], p[1])).join("L");
  const vector = (beta: number, length: number) =>
    P(r.u + length * Math.sin(beta), r.h + length * Math.cos(beta));
  return (
    <div className={s.viewer}>
      <div className={s.deck}>
        <div className={s.toolbar}>
          {[
            ["macro", "줄무늬"],
            ["plain", "흰 종이"],
            ["dry", "물 없이"],
          ].map(([a, b]) => (
            <button key={a} aria-pressed={a === card} onClick={() => print(a)}>
              {b}
            </button>
          ))}
        </div>
        <div className={s.heroPic}>
          <img
            alt={
              "물방울 렌즈의 " +
              (card === "dry"
                ? "마른 면 대조"
                : (card === "macro" ? "줄무늬" : "흰 종이") + " " + angle + "° 확대")
            }
            src={base + "/optics/single-" + (card === "dry" ? "dry" : card + "-" + angle) + ".webp"}
            width="1200"
            height="759"
          />
        </div>
        {card === "dry" ? (
          <p className={s.status}>
            물 없는 정면 부근 6°의 기준 화면입니다. 아래 단면은 물이 있을 때만 적용됩니다.
          </p>
        ) : (
          <>
            <Range
              name="눈높이 · 수평선 위"
              value={angle}
              onChange={set}
              min={0}
              max={18}
              step={3}
              unit="°"
            />
            <Metrics
              items={[
                ["종이에 닿은 광선", (selected.hit * 100).toFixed(1), "%"],
                ["첫 굴절 경로의 비율", (selected.power * 100).toFixed(1), "%"],
              ]}
            />
            <p className={s.quiet}>
              같은 방울을 두고 눈높이를 바꿉니다. 위의 비율은 물과 닿는 면에 고르게 둔 광선 가운데 종이에 닿은
              비중과, 경계에서 반사로 잃은 몫까지 반영한 값입니다. 인쇄의 밝기와 무관하게 기하 조건은
              같습니다.
            </p>
            <div className={s.plot}>
              <h3>한 줄의 빛을 따라가 보기</h3>
              <div className={s.plate}>
                <svg
                  viewBox="0 0 700 377"
                  role="img"
                  aria-label={"경사지게 놓인 물방울의 가운데 단면. " + (r.tir ? "전반사" : "공기로 나감")}
                >
                  <path d="M0 221H700V377H0Z" fill="#192d39" />
                  <path d={path + "Z"} fill="#144a62" stroke="#9cdae9" strokeWidth="2" />
                  <path d="M0 221H700" stroke="#a0d4df" strokeWidth="1" />
                  <path
                    d={
                      "M" +
                      P(at - 0.85 * Math.tan(r.tilt), -0.85) +
                      "L" +
                      P(at, 0) +
                      "L" +
                      P(r.u, r.h) +
                      "L" +
                      vector(r.theta, r.tir ? 0.22 : 1.6)
                    }
                    fill="none"
                    stroke="#ff9e5a"
                    strokeWidth="3.3"
                  />
                  <circle cx={350 + 150 * at} cy={221} r="5" fill="#ffd7a6" />
                  <path
                    d={"M" + vector(r.normal, -0.32) + "L" + vector(r.normal, 0.32)}
                    stroke="#f1f7fa"
                    strokeWidth={1.5}
                    strokeDasharray="3 4"
                  />
                  <text x="32" y="50" fontSize="20">
                    공기
                  </text>
                  <text x="346" y="189" textAnchor="middle" fontSize="20">
                    물
                  </text>
                  <text x="635" y="329" textAnchor="end" fontSize="20">
                    아크릴
                  </text>
                  <text x="31" y="262" fontSize="17">
                    오르막
                  </text>
                  <text x="670" textAnchor="end" y="262" fontSize="17">
                    내리막
                  </text>
                </svg>
              </div>
              <Range
                name="광선이 물에 들어가는 위치"
                value={at}
                min={-1.36}
                max={1.36}
                step={0.02}
                onChange={pick}
                unit="mm"
              />
              <p className={s.status}>
                물 윗면 입사각 {r.hit.toFixed(1)}° · 임계각 {criticalWater.toFixed(1)}°.{" "}
                {r.tir ? "이 지점에서는 물 안으로 반사됩니다." : "이 지점에서는 공기로 빠져나갑니다."}
              </p>
              <p className={s.quiet}>
                보기 편하게 빗면을 수평으로 돌렸습니다. 흰 점선은 국소 표면에 수직인 선입니다. 여기서는 중심
                단면을 따라 눈에서 거꾸로 본 첫 만남까지만 판정합니다.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const criticalWater = (Math.asin(1 / liquids.water) * 180) / Math.PI;
const widths = [2, 2.4, 2.8, 3.2, 3.6, 4, 4.4, 4.8];
export function Footprint() {
  const [index, update] = useState(2),
    [mass, choose] = useState(76);
  const diameter = widths[index];
  const record = data.table.find((r) => r.diameter === diameter && r.start === mass);
  const prior = data.omitted.find((r) => r.diameter === diameter && r.start === mass);
  const volume = (record ?? prior)!.volume;
  const ok = record && record.low >= 66 && record.high <= 87;
  return (
    <div className={s.plot}>
      <h3>방울이 머물 만한 크기 찾기</h3>
      <Range
        name="바닥 접촉 지름"
        value={index}
        min={0}
        max={7}
        format={() => diameter.toFixed(1) + " mm"}
        onChange={update}
      />
      <Range
        name="같은 지름에서의 물 양"
        value={mass}
        min={64}
        max={80}
        step={4}
        format={() => volume.toFixed(2) + " µL"}
        onChange={choose}
      />
      {record ? (
        <>
          <Metrics
            items={[
              ["위쪽 접촉각", record.uphill.toFixed(1), "°"],
              ["아래쪽 접촉각", record.downhill.toFixed(1), "°"],
              ["높이", record.height.toFixed(2), "mm"],
            ]}
          />
          <p className={s.status}>
            {ok
              ? "참고 아크릴 시편의 두 접촉각 사이에 들어옵니다."
              : "참고 시편 기준으로 같은 원형 경계가 유지되기 어렵습니다."}{" "}
            {record.low < 66 ? "위쪽 경계가 물러날 수 있습니다." : ""}{" "}
            {record.high > 87 ? "아래쪽 경계가 넓어질 수 있습니다." : ""}
          </p>
          <p className={s.quiet}>
            경사면을 따라 당기는 힘 {record.slope_mN.toFixed(4)} mN · 가장자리에서 복원한 힘{" "}
            {record.rim_mN.toFixed(4)} mN. 민감도 표에는 30개 동심 띠를 썼습니다. 위 광학 장면은 별도로 푼
            기준 방울입니다.
          </p>
        </>
      ) : (
        <p className={s.warn}>
          높이가 한 점에 한 값만 있는 모형의 계산 한계를 넘었습니다. 이 결과를 물리적 이탈로 판정하지
          않습니다.
        </p>
      )}
    </div>
  );
}
