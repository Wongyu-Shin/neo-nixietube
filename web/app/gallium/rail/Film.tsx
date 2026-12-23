"use client";
import { useEffect, useState, useRef } from "react";
import { base } from "../../lab/ui";
import { Range } from "../../study/Controls";
import ui from "./rail.module.css";
import s from "../loupe/loupe.module.css";

export function Film({ box, tick }: { box?: number[]; tick?: (i: number) => void }) {
  const player = useRef<HTMLVideoElement>(null);
  const [frame, set] = useState(0),
    [error, fail] = useState(false),
    [ready, loaded] = useState(false);
  const src = base + "/optics/rail";
  const move = (i: number) => {
    const video = player.current;
    if (!video || !ready) return;
    video.pause();
    video.currentTime = (i + 0.15) / 25;
    set(i);
  };
  useEffect(() => {
    const el = player.current;
    if (el?.readyState) loaded(true);
    if (el?.error) fail(true);
    if (!el?.requestVideoFrameCallback) return;
    let request = 0;
    const update: VideoFrameRequestCallback = (_, info) => {
      set(Math.min(120, Math.max(0, Math.round(25 * info.mediaTime))));
      request = el.requestVideoFrameCallback(update);
    };
    request = el.requestVideoFrameCallback(update);
    return () => el.cancelVideoFrameCallback(request);
  }, []);
  useEffect(() => {
    tick?.(frame);
  }, [tick, frame]);
  const pos = (frame - 60) / 2;
  return (
    <div className={ui.film}>
      <div style={{ position: "relative" }}>
        <video
          src={src + "-flow.mp4"}
          ref={player}
          muted
          playsInline
          controls
          preload="metadata"
          width={1346}
          height={756}
          poster={src + "-start.webp"}
          aria-label="두 줄 위를 60 mm 이동하며 반사색이 바뀌는 은빛 방울"
          onLoadedMetadata={() => loaded(true)}
          onCanPlay={() => loaded(true)}
          onError={() => fail(true)}
          onTimeUpdate={(e) => {
            if (!("requestVideoFrameCallback" in HTMLVideoElement.prototype))
              set(Math.min(120, Math.floor(e.currentTarget.currentTime * 25)));
          }}
        />
        {box && (
          <svg
            viewBox="0 0 1346 756"
            aria-hidden
            style={{ position: "absolute", inset: 0, pointerEvents: "none", height: "100%", width: "100%" }}
          >
            <rect
              x={box[0]}
              y={box[1]}
              width={box[2] - box[0]}
              height={box[3] - box[1]}
              fill="none"
              stroke="#fff"
              strokeWidth={2.5}
              strokeDasharray="13 9"
            />
          </svg>
        )}
      </div>
      <div className={ui.desk}>
        <div className={s.head}>
          <b>
            방울 위치 {pos > 0 ? "+" : ""}
            {pos.toFixed(1)} mm
          </b>
          <span>장면 {frame + 1} / 121</span>
        </div>
        <div className={ui.bar}>
          <div className={ui.marker} style={{ left: frame / 1.2 + "%" }} />
        </div>
        <div className={ui.labels}>
          <span>−30</span>
          <span>−15</span>
          <span>0</span>
          <span>+15</span>
          <span>+30</span>
        </div>
        <Range
          name="영상 속 방울 위치"
          min={-30}
          max={30}
          step={0.5}
          value={pos}
          unit="mm"
          onChange={(x) => move(x * 2 + 60)}
        />
        <div className="picks" role="group" aria-label="주요 위치">
          {["왼쪽 끝", "파랑과 주황", "한가운데", "주황과 청록", "오른쪽 끝"].map((label, i) => (
            <button key={label} disabled={!ready} aria-pressed={frame === i * 30} onClick={() => move(i * 30)}>
              {label}
            </button>
          ))}
        </div>
        {error && (
          <p role="status" className={s.key}>
            영상 재생에 실패했습니다. 파일을 내려받아 확인하세요.
          </p>
        )}
        <p className={s.note}>
          카메라도 방울을 따라갑니다. 위 색띠는 광원의 위치이고, 은빛 방울 꼭대기의 가느다란 선이 반사된 빛입니다.
          프레임 하나는 0.5 mm입니다. 재생 속도는 임의로 정했습니다.{" "}
          <a href={src + "-flow.mp4"} download>
            MP4 받기
          </a>
        </p>
      </div>
    </div>
  );
}
