"use client";
import Link from "next/link";
import { useState } from "react";
import { base, Icon } from "./ui";

const slides = [
  {
    name: "저전압 닉시관",
    title: "NIXIE TUBE",
    url: "/nixie",
    copy: "열 개의 숫자 전극을 감싸는 오렌지빛. 전극 사이 거리와 배선을 다시 설계해, 가장 켜기 어려운 숫자의 점화 전압을 낮추는 실험입니다.",
    labels: ["벌집형 양극", "숫자 음극"],
    notes: [
      "가느다란 육각형 금속망이 전자를 받아들입니다. 망의 굵기와 보는 각도에 따라 숫자가 가려집니다.",
      "음극 근처에서 들뜬 네온 원자가 빛을 냅니다. 숫자를 바꾸면 빛나는 전극의 깊이도 바뀝니다.",
    ],
  },
  {
    name: "무수은 조명",
    title: "BAROMETRIC LIGHT",
    url: "/barometric",
    copy: "기압계 속에서 우연히 발견된 작은 섬광. 수은 없이 구리 입자와 유리의 접촉만으로 빛을 되살릴 수 있을지 연구합니다.",
    labels: ["유리 외피", "구리 입자"],
    notes: [
      "유리벽에 남은 전하와 움직이는 입자 사이에 전기장이 생깁니다. 이 벽은 전하를 저장하는 유전체이기도 합니다.",
      "구리와 유리가 떨어질 때 남은 전하가 기체를 이온화할 수 있습니다. 입자의 움직임과 섬광이 겹치는 시간을 영상으로 측정합니다.",
    ],
  },
];
export default function Hero() {
  const [track, setTrack] = useState(0),
    [digit, setDigit] = useState(8),
    [on, setOn] = useState(true),
    [side, setSide] = useState(false),
    [note, setNote] = useState(-1);
  const current = slides[track];
  const change = (i: number) => {
    setTrack(i);
    setOn(true);
    setSide(false);
    setNote(-1);
    setDigit(8);
  };
  const src =
    base +
    "/optics/" +
    (track ? "baro" : "nixie") +
    "-" +
    (on ? digit : -1) +
    "-" +
    (side ? 62 : 8) +
    ".webp";
  return (
    <section className={"hero" + (track ? " violet" : "")} aria-label="연구 주제">
      <div className="limit stage">
        <div className="intro">
          <div className="code">
            <i />
            PROJECT &nbsp;0{track + 1}
            <span>/</span>
            {current.title}
          </div>
          <h1>{current.name}</h1>
          <p>{current.copy}</p>
          <div className="actions">
            <Link className="btn primary" href={current.url}>
              연구 살펴보기 <Icon name="arrow" size={19} />
            </Link>
            <Link className="btn" href={"/viewer?model=" + (track ? "baro" : "nixie") + "&digit=" + digit}>
              <Icon name="cube" />
              3D 관찰실
            </Link>
          </div>
        </div>
        <div className="specimen">
          <div className="plot">
            <i />
            <i />
            <i />
            <i />
            <div className="ticks" />
            <img
              className="bulb"
              fetchPriority="high"
              src={src}
              alt={current.name + (on ? (track ? " 입자 발광" : " 숫자 " + digit) : " 소등")}
            />
            {!side &&
              current.labels.map((label, i) => (
                <button
                  key={label}
                  className={"pin p" + i}
                  onClick={() => setNote(note === i ? -1 : i)}
                  aria-expanded={note === i}
                >
                  <span>{label}</span>
                  <b />
                </button>
              ))}
            {note >= 0 && (
              <button className="annotation" onClick={() => setNote(-1)}>
                {current.notes[note]} <Icon name="close" />
              </button>
            )}
          </div>
          <div className="controls" aria-label="광학 모델 조작">
            <button
              title="점등 전환"
              aria-label="점등 전환"
              aria-pressed={on}
              onClick={() => {
                setOn(!on);
                setSide(false);
                setNote(-1);
              }}
            >
              <Icon name="power" size={16} />
            </button>
            {track === 0 ? (
              Array.from({ length: 10 }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={digit === i && on && !side}
                  onClick={() => {
                    setDigit(i);
                    setOn(true);
                    setSide(false);
                  }}
                >
                  {i}
                </button>
              ))
            ) : (
              <button
                className="phase"
                onClick={() => {
                  setOn(!on);
                  setSide(false);
                }}
              >
                {on ? "발광 전 보기" : "섬광 보기"}
              </button>
            )}
            <button
              title="측면 보기"
              aria-label="측면 보기"
              aria-pressed={side}
              onClick={() => {
                setSide(!side);
                setOn(true);
                setDigit(8);
                setNote(-1);
              }}
            >
              <Icon name="cube" size={17} />
            </button>
          </div>
        </div>
        <div className="selector">
          {slides.map((s, i) => (
            <button key={s.name} onClick={() => change(i)} aria-pressed={track === i}>
              <small aria-hidden>0{i + 1}</small>
              {s.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
