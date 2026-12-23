"use client";
import type { ReactNode } from "react";
import { useState, useRef, useId, useEffect } from "react";
import s from "./study.module.css";
import { base } from "../lab/ui";

export function Metrics({ items }: { items: [string, ReactNode, string?][] }) {
  return (
    <dl className={s.metrics}>
      {items.map(([label, value, unit]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {unit && <small> {unit}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Range({
  name,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit = "",
  format,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  unit?: string;
  format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <label className={s.range} htmlFor={id}>
      {name}
      <output>
        {format ? format(value) : value}
        {unit && " " + unit}
      </output>
      <input
        aria-label={name}
        type="range"
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
export function Choice({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <label className={s.range} htmlFor={id}>
      {name}
      <select id={id} aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(options).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Motion({
  kind,
  title,
  rate,
  count,
  children,
}: {
  kind: "prism" | "gallium" | "bubble" | "orbit" | "oildrum" | "turn";
  title: string;
  rate: number;
  count: number;
  children: (idx: number) => ReactNode;
}) {
  const [frame, set] = useState(0),
    [error, fail] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const pending = useRef<number | null>(null);
  const seek = (el: HTMLVideoElement, i: number) => {
    if (el.readyState < 1) {
      pending.current = i;
      return;
    }
    pending.current = null;
    el.currentTime = Math.min(el.duration, (i + 0.3) / rate);
  };
  const metal = kind === "gallium";
  const path = base + "/optics/" + kind;
  const jump = (i: number) => {
    const el = video.current;
    if (el) {
      el.pause();
      seek(el, i);
    }
    set(i);
  };
  useEffect(() => {
    const el = video.current;
    if (!el?.requestVideoFrameCallback) return;
    let handle = 0;
    const update: VideoFrameRequestCallback = (_now, meta) => {
      set(Math.max(0, Math.min(count - 1, Math.round(meta.mediaTime * rate))));
      handle = el.requestVideoFrameCallback(update);
    };
    handle = el.requestVideoFrameCallback(update);
    return () => el.cancelVideoFrameCallback(handle);
  }, [rate, count]);
  return (
    <figure className={s.motion}>
      <video
        ref={video}
        playsInline
        muted
        controls
        preload="metadata"
        aria-label={title}
        poster={path + "-start.webp"}
        src={path + "-flow.mp4"}
        width={kind === "turn" ? 1030 : kind === "orbit" ? 992 : kind === "oildrum" ? 1036 : 1080}
        height={kind === "turn" ? 664 : metal ? 635 : kind === "bubble" ? 650 : kind === "orbit" ? 620 : kind === "oildrum" ? 648 : 885}
        onLoadedMetadata={(e) => {
          if (pending.current !== null) seek(e.currentTarget, pending.current);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (!("requestVideoFrameCallback" in HTMLVideoElement.prototype))
            set(Math.max(0, Math.min(count - 1, Math.floor(el.currentTime * rate))));
        }}
        onError={() => fail(true)}
      />
      <div className={s.deck}>
        <div className={s.play}>
          <button disabled={frame <= 0} onClick={() => jump(frame - 1)}>
            ← 이전
          </button>
          <span>
            {kind==="turn" ? "장면 " + (frame+1) + " / " + count : metal
              ? "단계 " + (frame + 1) + " / " + count
              : (frame / rate).toFixed(2) + " s / " + ((count - 1) / rate).toFixed(1) + " s"}
          </span>
          <button disabled={frame === count - 1} onClick={() => jump(frame + 1)}>
            다음 →
          </button>
        </div>
        <input
          aria-label={metal ? "합류 단계" : "유동 시각"}
          type="range"
          min={0}
          max={count - 1}
          value={frame}
          onChange={(e) => jump(+e.target.value)}
        />
        {error && <p className={s.warn}>영상을 재생하지 못했습니다. 아래의 원본 파일로 확인하세요.</p>}
        {children(frame)}
        <p className={s.quiet}>
          {metal
            ? "단계 사이의 계산 간격이 다릅니다. 재생 속도는 물리적 경과 시간을 뜻하지 않습니다."
            : "슬라이더를 움직이면 해당 시점의 수치와 광선 추적 장면을 함께 볼 수 있습니다."}{" "}
          <a href={path + "-flow.mp4"} download>
            MP4 내려받기
          </a>
        </p>
      </div>
    </figure>
  );
}
export function saveText(name: string, body: string, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob(["\uFEFF", body], { type: mime + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
