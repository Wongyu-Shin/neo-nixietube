"use client";
import Link from "next/link";
import { useState } from "react";
import { base, Icon } from "./ui";

const slides = [
  {
    name:"평면 닉시관",
    title:"PLANAR NIXIE",
    url:"/planar",
    copy:"한 장의 금속판에서 0부터 9까지의 전극을 꺼냅니다. 숫자를 포개는 수고를 덜고, 한자리씩 이동하는 네온빛을 새로운 표시 방식으로 씁니다.",
    labels:["기울인 양극","숫자 음극"],
    notes:[
      "전자를 받아들이는 앞쪽 금속망입니다. 세로획과 망이 계속 겹치지 않도록 가느다란 살을 17도 기울였습니다.",
      "숫자 열 개가 한 평면에 있습니다. 아래에서 숫자를 바꾸면 발광하는 것으로 가정한 전극의 위치를 확인할 수 있습니다."
    ]
  },
  {
    name:"무수은 조명",
    title:"LIQUID METAL",
    url:"/gallium",
    copy:"갈륨 합금 방울이 구르며 만드는 은빛 흐름을 연구합니다. 금속이 유리에 남긴 전하가 네온을 켤 수 있을지, 방울이 떠난 자국에서 단서를 찾습니다.",
    labels:["관찰창","합금 방울"],
    notes:[
     "위쪽 창은 방울을 비추고 보는 곳입니다. 아래쪽은 합금과 직접 닿는 시험 바닥이라 재질을 따로 고를 수 있습니다.",
     "0.5 g 방울의 표면은 중력과 표면장력으로 계산했습니다. 보이는 빛은 외부 조명의 반사입니다. 아래 구리판은 유도를 측정합니다."
    ]
  }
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
  const kind=track?"gallium":"p10";
  const src=base+"/optics/"+kind+"-"+(side?"side":on?(track?"1":digit):"off")+".webp";
  return (
    <section className={"hero" + (track ? " silver" : " planar")} aria-label="연구 주제">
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
            <Link className="btn" href={"/viewer?model=" + kind + "&digit=" + digit}>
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
              alt={current.name + (on ? (track ? " 갈륨계 방울과 반사광" : " 숫자 " + digit) : " 장치 광원 끔")}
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
                  setNote(-1);
                }}
              >
                {on ? "보조광 끄기" : "보조광 켜기"}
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
