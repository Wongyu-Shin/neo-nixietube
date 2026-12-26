"use client"

import { useState } from "react"
import { Choices, Figures } from "../../ui"
import { view, url, number as n, signed } from "../../paths"
import optics from "../../data/sectorsLight.json"

export function Glint() {
  const [frame, choose] = useState(12),
    [mode, select] = useState(0)
  const img = optics.frames.find((a) => a.frame === frame)!
  const metric = optics.metrics[2]
  return (
    <>
      <div className="pair center">
        <video
          className="scFilm"
          controls
          loop
          muted
          playsInline
          preload="metadata"
          poster={view("sectors-film-0")}
          aria-label="벽 두 곳을 바꾼 원통과 원형 광원의 반사"
        >
          <source src={url("/views/sectors.mp4")} type="video/mp4" />
          <source src={url("/views/sectors.webm")} type="video/webm" />
        </video>
        <div className="stack">
          <h3>원형 조명을 비춘 두 주기</h3>
          <Figures
            items={[
              ["반사점의 좌우 폭", n(metric.span[0]) + " px"],
              ["상하 폭", n(metric.span[1]) + " px"],
              [
                "화면의 회전",
                metric.turns === 0
                  ? "판정 보류"
                  : (metric.turns > 0 ? "반시계 " : "시계 ") + Math.abs(metric.turns) + "회",
              ],
              ["두 주기 사이 최대 차이", n(metric.repeat, 2) + " px"],
            ]}
          />
          <p>
            빛나는 부분의 중심이 카메라 화면에서 움직인 길이입니다. 영상 속 금속 표면은 외부에서 받은 빛만
            반사합니다. 같은 시점에서 광원 하나만 꺼 보면 차이가 드러납니다.
          </p>
        </div>
      </div>
      <div className="pair center space">
        <div className="stack">
          <h3>같은 물결에서 원형 광원만 끄기</h3>
          <Choices
            label="반사광을 확인할 시점"
            items={optics.control}
            value={frame}
            onChange={choose}
            format={(j) => j + "번 장면"}
          />
          <Choices
            label="원형 광원과 궤적"
            items={[0, 1, 2]}
            value={mode}
            onChange={select}
            format={(i) => ["켜기", "끄기", "켜고 경로 표시"][i]}
          />
          <p className="small">
            영상의 첫 장은 0번입니다. 표시선은 96장의 좌표를 이은 선이고, 작은 원은 선택한 시점에서 흰
            부분의 중심입니다. ‘끄기’에서는 다른 조명과 배경은 남겨 두었습니다.
          </p>
        </div>
        <figure className="scPhoto" data-result="sectors-light">
          <div>
            <img
              loading="lazy"
              src={view((mode === 1 ? "sectors-dark0-" : "sectors-film-") + frame)}
              alt={mode === 1 ? "원형 광원만 끈 액면" : "켜진 원형 광원을 비추는 액면"}
            />
            {mode === 2 && (
              <svg viewBox="0 0 1424 800" aria-hidden="true">
                <polyline
                  points={optics.frames.map((r) => [r.x + 0.5, r.y + 0.5]).join(" ")}
                  fill="none"
                  stroke="#eb5d22"
                  strokeWidth="5"
                />
                <circle
                  cx={img.x + 0.5}
                  cy={img.y + 0.5}
                  r="12"
                  fill="#f9a254"
                  stroke="#101112"
                  strokeWidth={4}
                />
              </svg>
            )}
          </div>
          <figcaption aria-live="polite">
            {mode === 1
              ? "같은 기준으로 잡히는 밝은 점이 없습니다."
              : "흰 영역의 중심 (" + n(img.x) + ", " + n(img.y) + ") px입니다."}{" "}
            금속의 무게중심은 동쪽 {signed(img.east, 3)} mm, 북쪽 {signed(img.north, 3)} mm입니다.
          </figcaption>
        </figure>
      </div>
    </>
  )
}
